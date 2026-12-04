import { GraphError, graphFetch, graphFetchAll } from "./graph";
import { SITES, SP_QUOTE_ASSEMBLIES_LIST_ID, USE_MOCK } from "./config";
import { mockDelay } from "./mockLatency";
import type { GraphListItem } from "@/types/task";
import type { QuoteAssembly } from "@/types/quote";
import {
  QUOTE_ASSEMBLY_EUR_COLUMNS,
  QUOTE_ASSEMBLY_ISSUE82_COLUMNS,
  QUOTE_ASSEMBLY_SELECT,
  applyQuoteAssemblyPatch,
  normalizeLineTable,
  buildQuoteAssemblyCreateFields,
  buildQuoteAssemblyUpdateFields,
  compareLines,
  toQuoteAssembly,
  type QuoteAssemblyInput,
  type QuoteAssemblyPatch,
} from "@/lib/quoteMapper";
import { nextMockId, quoteMockClone, quoteMockDb } from "@/data/quoteMockData";
import { isNotFound } from "./quotes";

// =============================================================================
// Quote Assemblies — the LINES on a quote (PMO site), each carrying its final
// material, labor and overhead. No comment thread and no attachments (the
// quote's own Discussion and data package cover them). `QuoteRef` is a SINGLE
// lookup: both halves selected on read, a bare integer on write.
//
// Fetched WHOLE and scoped to a quote in the browser — a few rows per quote,
// and a `$filter` on a lookup needs an index past 5,000 items anyway.
//
// Lines CAN be deleted (section 13): they are the composition of a draft, and
// a new rev preserves what was sent.
// =============================================================================

const ENV_VAR = "VITE_SP_QUOTE_ASSEMBLIES_LIST_ID";

function requireListId(action: string): string {
  if (!SP_QUOTE_ASSEMBLIES_LIST_ID) {
    throw new Error(`Cannot ${action}: the Quote Assemblies list isn't configured (${ENV_VAR} is not set).`);
  }
  return SP_QUOTE_ASSEMBLIES_LIST_ID;
}

function listPath(listId: string): string {
  return `/sites/${SITES.pmo}/lists/${listId}/items`;
}

// Columns added after the list was live — the euro target (TargetPriceEur,
// EurUsdRate, Ray 2026-11-24), then MOQ and LineNotes (BusinessIT#82,
// 2026-12-03), all by scripts/create-quote-lists.ps1. Selecting a column a
// list hasn't got 400s the WHOLE read, which would blank every quote's lines —
// so a read STEPS DOWN through these tiers on a 400 only, and remembers the
// tier that worked for the session. A write naming a column the list was
// found without is refused, naming the script.
const SELECT_TIERS: readonly (readonly string[])[] = [
  [...QUOTE_ASSEMBLY_EUR_COLUMNS, ...QUOTE_ASSEMBLY_ISSUE82_COLUMNS],
  [...QUOTE_ASSEMBLY_EUR_COLUMNS],
  [],
];
let selectTier: number | null = null;

/** Test hook — forget what was learned about the optional columns. */
export function __resetQuoteAssemblyEurColumns(): void {
  selectTier = null;
}

/** Can a line's euro target be stored? False only once a read proved the columns missing. */
export function quoteAssemblyEurColumnsAvailable(): boolean {
  return selectTier === null || selectTier <= 1;
}

/** Can a line's MOQ and notes be stored? False only once a read proved the columns missing. */
export function quoteAssemblyIssue82ColumnsAvailable(): boolean {
  return selectTier === null || selectTier === 0;
}

function selectFor(tier: number): string {
  return [QUOTE_ASSEMBLY_SELECT, ...SELECT_TIERS[tier]].join(",");
}

async function readWithColumnFallback<T>(read: (select: string) => Promise<T>): Promise<T> {
  if (selectTier !== null) return read(selectFor(selectTier));
  for (let tier = 0; ; tier++) {
    try {
      const result = await read(selectFor(tier));
      selectTier = tier;
      return result;
    } catch (err) {
      // Only a 400 can mean a missing column; a throttle or a refusal must
      // never read as "the columns aren't there".
      const missing = err instanceof GraphError && err.status === 400;
      if (!missing || tier === SELECT_TIERS.length - 1) throw err;
    }
  }
}

function refuseMissingColumns(fields: Record<string, unknown>): void {
  if (!quoteAssemblyEurColumnsAvailable() && QUOTE_ASSEMBLY_EUR_COLUMNS.some((c) => c in fields)) {
    throw new Error(
      "The euro target can't be saved yet: the Quote Assemblies list has no TargetPriceEur / EurUsdRate " +
        "columns. Run scripts/create-quote-lists.ps1 to add them, or clear the euro target and enter dollars.",
    );
  }
  if (!quoteAssemblyIssue82ColumnsAvailable() && QUOTE_ASSEMBLY_ISSUE82_COLUMNS.some((c) => c in fields)) {
    throw new Error(
      "The MOQ / Mult, line notes and notes table can't be saved yet: the Quote Assemblies list has no MOQ / LineNotes / LineNotesTable " +
        "columns. Run scripts/create-quote-lists.ps1 to add them, or clear them and save again.",
    );
  }
}

async function readAssembly(listId: string, id: number): Promise<QuoteAssembly> {
  return readWithColumnFallback(async (select) =>
    toQuoteAssembly(
      await graphFetch<GraphListItem>(`${listPath(listId)}/${id}?$expand=fields($select=${select})`),
    ),
  );
}

/** Every assembly on every quote, in line order. `[]` when the list isn't configured. */
export async function listQuoteAssemblies(): Promise<QuoteAssembly[]> {
  if (USE_MOCK) return mockDelay([...quoteMockDb.assemblies].sort(compareLines).map(quoteMockClone.assembly));
  if (!SP_QUOTE_ASSEMBLIES_LIST_ID) return [];
  const listId = SP_QUOTE_ASSEMBLIES_LIST_ID;
  const items = await readWithColumnFallback((select) =>
    graphFetchAll<GraphListItem>(`${listPath(listId)}?$expand=fields($select=${select})&$top=999`),
  );
  return items.map(toQuoteAssembly).sort(compareLines);
}

export async function createQuoteAssembly(input: QuoteAssemblyInput): Promise<QuoteAssembly> {
  if (USE_MOCK) {
    const row: QuoteAssembly = {
      id: nextMockId(quoteMockDb.assemblies),
      quoteId: input.quoteId,
      lineNo: input.lineNo,
      quotedQty: input.quotedQty,
      materialCost: input.materialCost,
      laborCost: input.laborCost,
      materialOverheadPct: input.materialOverheadPct,
      altronicPartNumber: input.altronicPartNumber.trim(),
      sapPartNumber: input.sapPartNumber.trim(),
      customerPartNumber: input.customerPartNumber.trim(),
      description: input.description,
      priceBreaks: input.priceBreaks.map((b) => ({ ...b })),
      targetGM: input.targetGM,
      manualPrice: input.manualPrice,
      targetPrice: input.targetPrice,
      targetPriceEur: input.targetPriceEur ?? null,
      eurUsdRate: input.targetPriceEur != null ? (input.eurUsdRate ?? null) : null,
      estimatedEau: input.estimatedEau,
      moq: (input.moq ?? "").trim(),
      lineNotes: input.lineNotes ?? "",
      lineTable: normalizeLineTable(input.lineTable),
      lineTableCorrupt: false,
      customerPrice: input.customerPrice,
    };
    quoteMockDb.assemblies.push(row);
    return mockDelay(quoteMockClone.assembly(row));
  }
  const listId = requireListId("add an assembly");
  const createFields = buildQuoteAssemblyCreateFields(input);
  refuseMissingColumns(createFields);
  const created = await graphFetch<GraphListItem>(listPath(listId), {
    method: "POST",
    body: JSON.stringify({ fields: createFields }),
  });
  return readAssembly(listId, parseInt(created.id, 10));
}

/** Thrown when a line's stored notes table couldn't be read, so it won't be overwritten. */
export class LineTableUnreadableError extends Error {
  constructor() {
    super(
      "This line's notes table couldn't be read, so ARC won't save over it. " +
        "Check the LineNotesTable column on the Quote Assemblies list in SharePoint.",
    );
    this.name = "LineTableUnreadableError";
  }
}

/** DIFFED against `previous` — nothing is sent when nothing changed. */
export async function updateQuoteAssemblyFields(
  id: number,
  changes: QuoteAssemblyPatch,
  previous: QuoteAssembly,
): Promise<QuoteAssembly> {
  if (changes.lineTable !== undefined && previous.lineTableCorrupt) throw new LineTableUnreadableError();
  if (USE_MOCK) {
    const idx = quoteMockDb.assemblies.findIndex((a) => a.id === id);
    if (idx < 0) throw new Error(`Quote assembly ${id} not found`);
    const next = applyQuoteAssemblyPatch(quoteMockDb.assemblies[idx], changes);
    quoteMockDb.assemblies[idx] = next;
    return mockDelay(quoteMockClone.assembly(next));
  }
  const listId = requireListId("update an assembly");
  const fields = buildQuoteAssemblyUpdateFields(changes, previous);
  if (Object.keys(fields).length === 0) return previous;
  refuseMissingColumns(fields);
  await graphFetch(`${listPath(listId)}/${id}/fields`, { method: "PATCH", body: JSON.stringify(fields) });
  return readAssembly(listId, id);
}

/** Delete a line. A 404 resolves — it's already gone, which is what was asked for. */
export async function deleteQuoteAssembly(id: number): Promise<void> {
  if (USE_MOCK) {
    quoteMockDb.assemblies = quoteMockDb.assemblies.filter((a) => a.id !== id);
    await mockDelay(null);
    return;
  }
  const listId = requireListId("delete an assembly");
  await graphFetch(`${listPath(listId)}/${id}`, { method: "DELETE" }).catch((err: unknown) => {
    if (!isNotFound(err)) throw err;
  });
}

import { GraphError, graphFetch, graphFetchAll } from "./graph";
import { SITES, SP_PMO_SITE_URL, SP_QUOTES_LIST_ID, USE_MOCK } from "./config";
import { listSiteUserDirectory, resolvePeopleLookupIds, resolvePersonLookupId } from "./siteUsers";
import { readColumnChoices } from "./columnChoices";
import { mockDelay } from "./mockLatency";
import type { GraphListItem, Person } from "@/types/task";
import {
  QUOTE_CUSTOMER_TYPES,
  QUOTE_STATUSES,
  type Quote,
  type QuoteCustomerType,
  type QuoteStatus,
} from "@/types/quote";
import {
  QUOTE_ISSUE82_COLUMNS,
  QUOTE_ITEM_LEVEL_SELECT,
  QUOTE_SELECT,
  attachQuotePeople,
  applyQuotePatch,
  buildQuoteCreateFields,
  buildQuoteUpdateFields,
  compareQuotes,
  isUniqueValueRejection,
  mockUniqueRejection,
  toQuote,
  type QuoteCreateFieldsInput,
  type QuotePatch,
} from "@/lib/quoteMapper";
import { formatQuoteBase, formatQuoteNumber, nextQuoteSequence } from "@/lib/quoteNumber";
import { appendComment, parseCommunication, replaceComment } from "@/lib/communicationParser";
import { isEditConflict } from "@/lib/listWriteErrors";
import { multiPersonField } from "@/lib/graphFields";
import { nextMockId, quoteMockClone, quoteMockDb } from "@/data/quoteMockData";

// =============================================================================
// Quotes — the header list, one row per quote REVISION (PMO site).
//
// **No delete**, in the UI or here: a quote records what was offered. A
// withdrawn one is Lost or Expired.
//
// NUMBERING. `createQuote` computes the number itself from a FRESH read of
// every Title (`IQ-<code>-<global seq>-R1`, lib/quoteNumber.ts). `Title` has
// Enforce Unique Values, so two people creating in the same second get one
// refusal; that refusal — and ONLY that refusal — re-reads, recomputes, and
// retries ONCE, and only when the fresh read yields a different number. Any
// other failure surfaces unchanged (the Operations task numbering rule).
//
// PEOPLE. Watchers is MULTI-person, expanded by Graph on read. Every write
// resolves people against THIS site (SITES.pmo / SP_PMO_SITE_URL) — a lookupId
// is valid on one site collection only, and `useCurrentUser()` carries the
// Engineering one.
//
// LINKS. The Engineering and Operations task a quote is linked to are NUMBER
// columns holding the task's item id (EngineeringTaskId / OperationsTaskId),
// and the projects are text titles — ordinary header fields, written through
// `updateQuoteFields`. The old Hyperlink columns are left unread: Graph can't
// write a Hyperlink column at all.
//
// ALTERNATES. A quote whose `Alternates` value couldn't be parsed refuses any
// write to it (`AlternatesUnreadableError`) — replacing data we failed to read
// is worse than an error.
// =============================================================================

const ENV_VAR = "VITE_SP_QUOTES_LIST_ID";

function requireListId(action: string): string {
  if (!SP_QUOTES_LIST_ID) {
    throw new Error(`Cannot ${action}: the Quotes list isn't configured (${ENV_VAR} is not set).`);
  }
  return SP_QUOTES_LIST_ID;
}

function listPath(listId: string): string {
  return `/sites/${SITES.pmo}/lists/${listId}/items`;
}

/** Whether a Graph failure means "no such item" rather than "something broke". */
export function isNotFound(err: unknown): boolean {
  const status = (err as { status?: number } | null)?.status;
  if (status === 404) return true;
  return /\b404\b|itemNotFound/i.test(err instanceof Error ? err.message : String(err));
}

/** Resolve people against the PMO site collection — see the header. */
export function resolveQuotePeople(people: Person[]): Promise<Person[]> {
  return resolvePeopleLookupIds(SITES.pmo, SP_PMO_SITE_URL, people);
}

/** Pauses between attempts on a `409 resourceModified` (the api/tasks.ts arrangement). */
export const QUOTE_CONFLICT_RETRY_DELAYS_MS = [400, 1200] as const;

/**
 * Run a write, trying again when SharePoint refuses it because the item
 * changed mid-flight. Safe ONLY because each caller rebuilds anything it
 * derived from a read INSIDE `write` — the comment writes re-read
 * Communication on every attempt.
 */
export async function withQuoteConflictRetry<T>(write: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await write();
    } catch (err) {
      const delay = QUOTE_CONFLICT_RETRY_DELAYS_MS[attempt];
      if (delay === undefined || !isEditConflict(err)) throw err;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

/** Refuse a Watchers write that resolved nobody, rather than silently clearing the column. */
export function requireSomeResolved(people: Person[], resolved: Person[], column: string): void {
  if (people.length > 0 && !resolved.some((p) => p.lookupId)) {
    throw new Error(
      `Cannot update ${column}: couldn't resolve a SharePoint user for any of the selected people.`,
    );
  }
}

// -----------------------------------------------------------------------------
// Reads
// -----------------------------------------------------------------------------

/**
 * The Status column's LIVE choices, in SharePoint's order — so a status added
 * or removed there shows up with no deploy. `QUOTE_STATUSES` when the column
 * can't be read (and in the demo).
 */
export async function listQuoteStatusChoices(): Promise<string[]> {
  if (USE_MOCK) return mockDelay([...QUOTE_STATUSES]);
  return readColumnChoices(SITES.pmo, SP_QUOTES_LIST_ID, "Status", QUOTE_STATUSES);
}

/**
 * The Customer Type column's LIVE choices, in SharePoint's order (Ray,
 * 2026-12-03: pickers match SharePoint at all times). `QUOTE_CUSTOMER_TYPES`
 * when the column can't be read (and in the demo).
 */
export async function listQuoteCustomerTypeChoices(): Promise<string[]> {
  if (USE_MOCK) return mockDelay([...QUOTE_CUSTOMER_TYPES]);
  return readColumnChoices(SITES.pmo, SP_QUOTES_LIST_ID, "CustomerType", QUOTE_CUSTOMER_TYPES);
}

// Columns added after the list was live — `ProjectFolder` (Ray, 2026-11-24),
// then LeadTime / CustomerDataRev / AssignedTo (BusinessIT#82, 2026-12-03).
// Selecting a column a list hasn't got 400s the WHOLE read — every quote would
// vanish — so a read STEPS DOWN through these tiers on a 400 only, and
// remembers the tier that worked for the session (the Plant Map symbol
// arrangement). A write naming a column the list was found without is
// refused, naming the script.
const SELECT_TIERS: readonly (readonly string[])[] = [
  ["ProjectFolder", ...QUOTE_ISSUE82_COLUMNS],
  ["ProjectFolder"],
  [],
];
/** The tier the list answered to; null until the first read. */
let selectTier: number | null = null;

/** Test hook — forget what was learned about the optional columns. */
export function __resetQuoteFolderColumn(): void {
  selectTier = null;
}

/** Can a quote's project folder be stored? False only once a read proved the column missing. */
export function quoteFolderColumnAvailable(): boolean {
  return selectTier === null || selectTier <= 1;
}

/** Can lead time, customer data rev and Assigned be stored? False once a read proved them missing. */
export function quoteIssue82ColumnsAvailable(): boolean {
  return selectTier === null || selectTier === 0;
}

const fieldsSelect = (tier: number) => [QUOTE_SELECT, ...SELECT_TIERS[tier]].join(",");

async function readWithColumnFallback<T>(read: (select: string) => Promise<T>): Promise<T> {
  if (selectTier !== null) return read(fieldsSelect(selectTier));
  for (let tier = 0; ; tier++) {
    try {
      const result = await read(fieldsSelect(tier));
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

const ISSUE82_WRITE_COLUMNS = ["LeadTime", "CustomerDataRev", "StatusNote", "AssignedToLookupId"];

function refuseMissingColumns(fields: Record<string, unknown>): void {
  if (!quoteFolderColumnAvailable() && "ProjectFolder" in fields) {
    throw new Error(
      "The project folder can't be linked yet: the Quotes list has no ProjectFolder column. " +
        "Run scripts/create-quote-lists.ps1 to add it.",
    );
  }
  if (!quoteIssue82ColumnsAvailable() && ISSUE82_WRITE_COLUMNS.some((c) => c in fields)) {
    throw new Error(
      "Lead time, customer data revision, the status note and Assigned can't be saved yet: the Quotes list hasn't " +
        "got those columns. Run scripts/create-quote-lists.ps1 to add them.",
    );
  }
}

/** Leave out of a create whatever the list was found without — it would refuse the whole POST. */
function dropMissingColumns(fields: Record<string, unknown>): void {
  if (!quoteFolderColumnAvailable()) delete fields.ProjectFolder;
  if (!quoteIssue82ColumnsAvailable()) for (const c of ISSUE82_WRITE_COLUMNS) delete fields[c];
}

/** The PMO directory, best-effort: a refused read degrades a person to "User #n", never loses the list. */
function pmoDirectory(): Promise<Map<number, Person>> {
  return listSiteUserDirectory(SITES.pmo).catch(() => new Map<number, Person>());
}

/** Every quote revision, newest first. `[]` when the list isn't configured. */
export async function listQuotes(): Promise<Quote[]> {
  if (USE_MOCK) return mockDelay([...quoteMockDb.quotes].sort(compareQuotes).map(quoteMockClone.quote));
  if (!SP_QUOTES_LIST_ID) return [];
  const listId = SP_QUOTES_LIST_ID;
  const [items, siteUsers] = await Promise.all([
    readWithColumnFallback((select) =>
      graphFetchAll<GraphListItem>(
        `${listPath(listId)}?$select=${QUOTE_ITEM_LEVEL_SELECT}&$expand=fields($select=${select})&$top=999`,
      ),
    ),
    pmoDirectory(),
  ]);
  const quotes = items.map(toQuote);
  attachQuotePeople(quotes, siteUsers);
  return quotes.sort(compareQuotes);
}

/**
 * One quote. A 404 is a real answer and reads as null; anything else — a
 * throttle, a refused read, a dead session — propagates (the FAIT lesson:
 * swallowing every failure reports a successful write as "it disappeared").
 */
export async function getQuote(id: number): Promise<Quote | null> {
  if (USE_MOCK) {
    const found = quoteMockDb.quotes.find((q) => q.id === id);
    return mockDelay(found ? quoteMockClone.quote(found) : null);
  }
  if (!SP_QUOTES_LIST_ID) return null;
  const listId = SP_QUOTES_LIST_ID;
  const item = await readWithColumnFallback((select) =>
    graphFetch<GraphListItem>(
      `${listPath(listId)}/${id}?$select=${QUOTE_ITEM_LEVEL_SELECT}&$expand=fields($select=${select})`,
    ),
  ).catch((err: unknown) => {
    if (isNotFound(err)) return null;
    throw err;
  });
  if (!item) return null;
  const quote = toQuote(item);
  if (quote.assignedTo && !quote.assignedTo.displayName) attachQuotePeople([quote], await pmoDirectory());
  return quote;
}

/** Every Title on the list — the numbering input. A FRESH read, never the cache. */
async function listQuoteTitles(): Promise<string[]> {
  if (USE_MOCK) return quoteMockDb.quotes.map((q) => q.quoteNumber);
  const items = await graphFetchAll<GraphListItem>(
    `${listPath(requireListId("number a quote"))}?$expand=fields($select=Title)&$top=999`,
  );
  return items.map((item) => String(item.fields?.Title ?? ""));
}

// -----------------------------------------------------------------------------
// Create
// -----------------------------------------------------------------------------

export interface QuoteCreateInput {
  customerId: number;
  /** The customer's frozen code — goes into the number. */
  customerCode: string;
  contactName: string;
  contactEmail: string;
  validityDays: number;
  budgetary: boolean;
  budgetaryText: string;
  quoteNotes: string;
  customerReference?: string;
  customerDataRev?: string;
  leadTime?: string;
  customerType?: QuoteCustomerType | null;
  /** The caller adds the creator; resolved against PMO here. */
  watchers: Person[];
  status?: QuoteStatus;
}

/** Number, base and rev for a new row, computed from the list's current Titles. */
export interface QuoteNumbering {
  quoteNumber: string;
  quoteBase: string;
  rev: number;
}

/** The header columns a create writes, minus the number (computed per attempt). */
export type QuoteRowBody = Omit<QuoteCreateFieldsInput, "quoteNumber" | "quoteBase" | "rev">;

async function postQuote(numbering: QuoteNumbering, body: QuoteRowBody): Promise<Quote> {
  if (USE_MOCK) {
    if (quoteMockDb.quotes.some((q) => q.quoteNumber.toUpperCase() === numbering.quoteNumber.toUpperCase())) {
      await mockDelay();
      throw mockUniqueRejection("Title", numbering.quoteNumber);
    }
    const now = new Date().toISOString();
    const row: Quote = {
      id: nextMockId(quoteMockDb.quotes),
      ...numbering,
      customerId: body.customerId,
      status: body.status,
      statusNote: "",
      validityDays: body.validityDays,
      contactName: body.contactName.trim(),
      contactEmail: body.contactEmail.trim(),
      budgetary: body.budgetary,
      budgetaryText: body.budgetaryText,
      quoteNotes: body.quoteNotes,
      customerReference: (body.customerReference ?? "").trim(),
      customerDataRev: (body.customerDataRev ?? "").trim(),
      leadTime: (body.leadTime ?? "").trim(),
      assignedTo: body.assignedTo ? { ...body.assignedTo } : null,
      customerType: body.customerType ?? null,
      projectContext: body.projectContext ?? "",
      projectFolder: (body.projectFolder ?? "").trim(),
      alternates: (body.alternates ?? []).map((r) => ({ designator: r.designator, sources: r.sources.map((x) => ({ ...x })), reason: r.reason })),
      alternatesCorrupt: false,
      comments: parseCommunication(body.communication ?? ""),
      watchers: body.watchers.map((p) => ({ ...p })),
      engineeringTaskId: body.engineeringTaskId ?? null,
      operationsTaskId: body.operationsTaskId ?? null,
      engineeringProjectRef: (body.engineeringProjectRef ?? "").trim(),
      operationsProjectRef: (body.operationsProjectRef ?? "").trim(),
      hasAttachments: false,
      createdBy: body.watchers[0] ? { ...body.watchers[0] } : null,
      createdAt: now,
      modifiedAt: now,
    };
    quoteMockDb.quotes.push(row);
    return mockDelay(quoteMockClone.quote(row));
  }

  const listId = requireListId("create a quote");
  const [watchers, assignedTo] = await Promise.all([
    resolveQuotePeople(body.watchers),
    body.assignedTo ? resolvePersonLookupId(SITES.pmo, SP_PMO_SITE_URL, body.assignedTo) : null,
  ]);
  const fields = buildQuoteCreateFields({ ...body, ...numbering, watchers, assignedTo });
  // A new rev carries these forward — unless the list is known to lack the
  // column, when sending it would refuse the whole create.
  dropMissingColumns(fields);
  const created = await graphFetch<GraphListItem>(listPath(listId), {
    method: "POST",
    body: JSON.stringify({ fields }),
  });
  return (await getQuote(parseInt(created.id, 10))) ?? toQuote(created);
}

/**
 * Create a header row numbered by `numberer` from a fresh read of every
 * Title. On a unique-value refusal ONLY: re-read, renumber, retry ONCE — and
 * only when the fresh number differs. Exported for api/quoteRevisions.ts,
 * which numbers by rev rather than by sequence.
 */
export async function createQuoteWithNumbering(
  numberer: (titles: string[]) => QuoteNumbering,
  body: QuoteRowBody,
): Promise<Quote> {
  const first = numberer(await listQuoteTitles());
  try {
    return await postQuote(first, body);
  } catch (err) {
    if (!isUniqueValueRejection(err)) throw err;
    const second = numberer(await listQuoteTitles());
    if (second.quoteNumber === first.quoteNumber) throw err;
    return postQuote(second, body);
  }
}

/** Raise a new quote at R1 with the next GLOBAL sequence for the customer's code. */
export async function createQuote(input: QuoteCreateInput): Promise<Quote> {
  if (!USE_MOCK) requireListId("create a quote");
  return createQuoteWithNumbering(
    (titles) => {
      const quoteBase = formatQuoteBase(input.customerCode, nextQuoteSequence(titles));
      return { quoteBase, rev: 1, quoteNumber: formatQuoteNumber(quoteBase, 1) };
    },
    {
      customerId: input.customerId,
      status: input.status ?? "",
      validityDays: input.validityDays,
      contactName: input.contactName,
      contactEmail: input.contactEmail,
      budgetary: input.budgetary,
      budgetaryText: input.budgetaryText,
      quoteNotes: input.quoteNotes,
      customerReference: input.customerReference,
      customerDataRev: input.customerDataRev,
      leadTime: input.leadTime,
      customerType: input.customerType ?? null,
      watchers: input.watchers,
    },
  );
}

// -----------------------------------------------------------------------------
// Updates
// -----------------------------------------------------------------------------

function mockReplace(id: number, update: (q: Quote) => Quote): Promise<Quote> {
  const idx = quoteMockDb.quotes.findIndex((q) => q.id === id);
  if (idx < 0) throw new Error(`Quote ${id} not found`);
  const next = { ...update(quoteMockClone.quote(quoteMockDb.quotes[idx])), modifiedAt: new Date().toISOString() };
  quoteMockDb.quotes[idx] = next;
  return mockDelay(quoteMockClone.quote(next));
}

/** PATCH raw columns, then hand back the row as SharePoint now holds it. */
async function patchQuoteColumns(id: number, fields: Record<string, unknown>): Promise<Quote> {
  const listId = requireListId("update a quote");
  await graphFetch(`${listPath(listId)}/${id}/fields`, { method: "PATCH", body: JSON.stringify(fields) });
  const updated = await getQuote(id);
  if (!updated) throw new Error(`Quote ${id} disappeared after update`);
  return updated;
}

/** Thrown when a quote's stored alternates table couldn't be read, so it won't be overwritten. */
export class AlternatesUnreadableError extends Error {
  constructor() {
    super(
      "This quote's alternates table couldn't be read, so ARC won't save over it. " +
        "Check the Alternates column on the Quotes list in SharePoint.",
    );
    this.name = "AlternatesUnreadableError";
  }
}

/**
 * Edit header fields, DIFFED against the row the edit started from: only
 * changed columns travel, and nothing is sent when nothing changed (the
 * previous row comes back). Number, base and rev are never edited.
 */
export async function updateQuoteFields(id: number, changes: QuotePatch, previous: Quote): Promise<Quote> {
  if (changes.alternates !== undefined && previous.alternatesCorrupt) throw new AlternatesUnreadableError();
  if (USE_MOCK) return mockReplace(id, (q) => applyQuotePatch(q, changes));
  const fields = buildQuoteUpdateFields(changes, previous);
  if (Object.keys(fields).length === 0) return previous;
  refuseMissingColumns(fields);
  return patchQuoteColumns(id, fields);
}

/**
 * Set or clear who the quote is Assigned to (BusinessIT#82). A single person:
 * a BARE integer, resolved against the PMO site, and REFUSED — never written
 * as null — when the person can't be resolved. A newly assigned person is
 * folded into Watchers in the SAME PATCH (the house assign-path rule), from a
 * fresh read so a watcher added elsewhere isn't clobbered; clearing removes
 * nobody.
 */
export async function setQuoteAssignedTo(id: number, person: Person | null): Promise<Quote> {
  if (USE_MOCK) {
    return mockReplace(id, (q) => ({
      ...q,
      assignedTo: person ? { ...person } : null,
      watchers: person ? withWatcher(q.watchers, person) : q.watchers,
    }));
  }
  const fields: Record<string, unknown> = { AssignedToLookupId: null };
  refuseMissingColumns(fields);
  if (person) {
    const resolved = await resolvePersonLookupId(SITES.pmo, SP_PMO_SITE_URL, person);
    if (!resolved?.lookupId) {
      throw new Error(
        `Couldn't assign the quote to ${person.displayName || person.email || "that person"}: ` +
          "SharePoint has no user record for them on the PMO site, and one couldn't be created.",
      );
    }
    fields.AssignedToLookupId = resolved.lookupId;
    const current = await getQuote(id);
    if (!current) throw new Error(`Quote ${id} not found`);
    const watchers = await resolveQuotePeople(withWatcher(current.watchers, resolved));
    if (watchers.some((p) => p.lookupId)) Object.assign(fields, multiPersonField("Watchers", watchers));
  }
  return patchQuoteColumns(id, fields);
}

/** Watchers plus one person, once — matched on email, else lookupId. */
export function withWatcher(watchers: Person[], person: Person): Person[] {
  const email = person.email?.toLowerCase();
  const already = watchers.some(
    (w) =>
      (email && w.email?.toLowerCase() === email) ||
      (!email && person.lookupId !== undefined && w.lookupId === person.lookupId),
  );
  return already ? watchers : [...watchers, person];
}


/** Replace the Watchers list (resolved against PMO; refused if nobody resolves). */
export async function setQuoteWatchers(id: number, people: Person[]): Promise<Quote> {
  if (USE_MOCK) return mockReplace(id, (q) => ({ ...q, watchers: people.map((p) => ({ ...p })) }));
  const resolved = await resolveQuotePeople(people);
  requireSomeResolved(people, resolved, "Watchers");
  return patchQuoteColumns(id, multiPersonField("Watchers", resolved));
}

// -----------------------------------------------------------------------------
// Comments — the standard pipe-delimited Communication thread.
// -----------------------------------------------------------------------------

export interface QuoteCommentInput {
  authorName: string;
  authorEmail: string;
  bodyHtml: string;
}

/**
 * Read Communication, rebuild it with `change`, write it back — re-reading on
 * every attempt, so a retry after a conflict never re-sends a stale thread.
 */
async function rewriteQuoteCommunication(id: number, change: (raw: string) => string): Promise<Quote> {
  const listId = requireListId("comment on a quote");
  await withQuoteConflictRetry(async () => {
    const existing = await graphFetch<GraphListItem>(
      `${listPath(listId)}/${id}?$expand=fields($select=Communication)`,
    );
    const raw = (existing.fields?.Communication as string | undefined) ?? "";
    await graphFetch(`${listPath(listId)}/${id}/fields`, {
      method: "PATCH",
      body: JSON.stringify({ Communication: change(raw) }),
    });
  });
  const updated = await getQuote(id);
  if (!updated) throw new Error(`Quote ${id} disappeared after update`);
  return updated;
}

export async function addQuoteComment(id: number, comment: QuoteCommentInput): Promise<Quote> {
  // Fixed once, outside any retry, so a retried append keeps the moment it was posted.
  const timestamp = new Date();
  if (USE_MOCK) {
    return mockReplace(id, (q) => ({
      ...q,
      comments: [{ ...comment, timestamp, attachments: [] }, ...q.comments],
    }));
  }
  return rewriteQuoteCommunication(id, (raw) => appendComment(raw, { ...comment, timestamp }));
}

export async function editQuoteComment(
  id: number,
  target: { timestamp: Date; authorEmail: string },
  newBodyHtml: string,
): Promise<Quote> {
  if (USE_MOCK) {
    return mockReplace(id, (q) => ({
      ...q,
      comments: q.comments.map((c) =>
        c.timestamp.getTime() === target.timestamp.getTime() &&
        c.authorEmail.toLowerCase() === target.authorEmail.toLowerCase()
          ? { ...c, bodyHtml: newBodyHtml }
          : c,
      ),
    }));
  }
  return rewriteQuoteCommunication(id, (raw) => replaceComment(raw, target, newBodyHtml));
}

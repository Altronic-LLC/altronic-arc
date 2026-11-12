import { SITES, SP_SFB_CLAIMS_LIST_ID, USE_MOCK } from "./config";
import { graphFetch, graphFetchAll, GraphError } from "./graph";
import { mockDelay } from "./mockLatency";
import { encodeFilter, odataString } from "@/lib/odata";

// =============================================================================
// SFB Claims (Altronic_PMO) — the Shop Floor kiosk's operator claims.
//
// One row per job started at a kiosk. THE LOCK is SharePoint's own: two
// "Enforce unique values" columns, OPEN_JOB_KEY (= ORDER_OP_KEY while the job
// runs) and OPEN_BADGE_KEY (= the badge while that operator has a job). A
// second create with a value already held is refused by SharePoint, however
// close together the two requests arrive — PROVEN 2026-11-12 (50/50 rounds,
// both keys, through ARC; see CLAUDE.md). Finish frees the job by rewriting
// the keys to `<key>#<item id>`. Created by scripts/create-shop-floor-lists.ps1.
//
// CLAIM_STATE ("open" / "closed", indexed) is how the open claims are read:
// Graph filters reliably on an indexed text match, and the closed history
// grows by thousands a year.
// =============================================================================

export const SFB_CLAIMS_CONFIGURED = !!SP_SFB_CLAIMS_LIST_ID;

/** Start / Finish work: always in the demo, in real mode once the list id is set. */
export const SFB_CLAIMS_AVAILABLE = USE_MOCK || SFB_CLAIMS_CONFIGURED;

/** The list's columns — also the names the Fabric pipeline will copy. Keep stable. */
export interface SfbClaimFields {
  Title?: string;
  ORDER_OP_KEY?: string;
  ORDER_NO?: string;
  OPERATION?: string;
  WORK_CENTER?: string;
  BADGE_ID?: string;
  EMPLOYEE_NAME?: string;
  DEVICE_ID?: string;
  FINISHED_UTC?: string | null;
  FINISH_REASON?: SfbFinishReason | null;
  CLOSED_BY?: string;
  OPEN_JOB_KEY?: string;
  OPEN_BADGE_KEY?: string;
  CLAIM_STATE?: "open" | "closed";
}

export type SfbFinishReason = "finished" | "switched" | "stale" | "released";

export interface SfbClaim {
  id: number;
  orderOpKey: string;
  orderNo: string;
  operation: string;
  workCenter: string;
  badgeId: string;
  employeeName: string;
  deviceId: string;
  /** The item's own Created — SharePoint's clock, not the kiosk's. */
  startedAt: Date | null;
  finishedAt: Date | null;
  finishReason: SfbFinishReason | null;
  closedBy: string;
  open: boolean;
}

const CLAIM_FIELDS = [
  "ORDER_OP_KEY",
  "ORDER_NO",
  "OPERATION",
  "WORK_CENTER",
  "BADGE_ID",
  "EMPLOYEE_NAME",
  "DEVICE_ID",
  "FINISHED_UTC",
  "FINISH_REASON",
  "CLOSED_BY",
  "CLAIM_STATE",
].join(",");

interface ClaimItem {
  id: string;
  createdDateTime?: string;
  fields?: Record<string, unknown>;
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const date = (v: unknown) => {
  if (!v) return null;
  const d = new Date(str(v));
  return Number.isNaN(d.getTime()) ? null : d;
};

export function toSfbClaim(item: ClaimItem): SfbClaim {
  const f = item.fields ?? {};
  const reason = str(f.FINISH_REASON);
  return {
    id: Number(item.id),
    orderOpKey: str(f.ORDER_OP_KEY),
    orderNo: str(f.ORDER_NO),
    operation: str(f.OPERATION),
    workCenter: str(f.WORK_CENTER),
    badgeId: str(f.BADGE_ID),
    employeeName: str(f.EMPLOYEE_NAME),
    deviceId: str(f.DEVICE_ID),
    startedAt: date(item.createdDateTime),
    finishedAt: date(f.FINISHED_UTC),
    finishReason: (["finished", "switched", "stale", "released"] as const).find((r) => r === reason) ?? null,
    closedBy: str(f.CLOSED_BY),
    open: str(f.CLAIM_STATE) === "open",
  };
}

function itemsPath(): string {
  if (USE_MOCK) throw new Error("SFB Claims' raw item calls need VITE_USE_MOCK=false.");
  if (!SFB_CLAIMS_CONFIGURED) throw new Error("VITE_SP_SFB_CLAIMS_LIST_ID isn't set.");
  return `/sites/${SITES.pmo}/lists/${SP_SFB_CLAIMS_LIST_ID}/items`;
}

const claimQuery = (filter: string, top = 999) =>
  `${itemsPath()}?$select=id,createdDateTime&$expand=fields($select=${CLAIM_FIELDS})&$filter=${filter}&$top=${top}`;

// ---------------------------------------------------------------------------
// Demo store — enforces the same two unique keys, refusing with the SAME
// 400 SharePoint sends, so the kiosk's refusal handling runs in the demo too.
// ---------------------------------------------------------------------------

const LOCK_REFUSAL_BODY =
  '{"error":{"code":"invalidRequest","message":"One or more fields with unique constraints already has the provided value."}}';

interface MockRow {
  id: number;
  created: string;
  fields: SfbClaimFields;
}
let mockRows: MockRow[] | null = null;
let mockNextId = 1;

/** An open demo claim — invented people and badges (data/shopFloorMockData's orders). */
function seedClaim(order: string, op: string, wc: string, badge: string, name: string, minutesAgo: number): MockRow {
  const key = `00${order}-0000${op}`;
  return {
    id: mockNextId++,
    created: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
    fields: {
      Title: `${order} · ${op} · ${badge}`,
      ORDER_OP_KEY: key,
      ORDER_NO: order,
      OPERATION: op,
      WORK_CENTER: wc,
      BADGE_ID: badge,
      EMPLOYEE_NAME: name,
      DEVICE_ID: "demo",
      OPEN_JOB_KEY: key,
      OPEN_BADGE_KEY: badge,
      CLAIM_STATE: "open",
    },
  };
}

function mockStore(): MockRow[] {
  if (!mockRows) {
    mockRows = [
      // SMT LINE 1: one operator on a job.
      seedClaim("1009100106", "0020", "90100001", "900102", "M. Lopez", 38),
      // HAND ASSEMBLY: three — more than the kiosk's two running cards.
      seedClaim("1009100501", "0010", "90500001", "900104", "A. Brown", 170),
      seedClaim("1009100502", "0010", "90500001", "900105", "K. Nguyen", 95),
      seedClaim("1009100503", "0010", "90500001", "900106", "T. Ward", 20),
      // COIL WINDING: open 44 h, past its 40 h limit — its close is off in the demo
      // settings, so it shows amber and stays until released.
      seedClaim("1009100601", "0010", "90400001", "900107", "S. Chen", 44 * 60),
    ];
  }
  return mockRows;
}

/** Tests: back to the seeded claims. */
export function __resetSfbClaimsMock(): void {
  mockRows = null;
  mockNextId = 1;
}

const mockClaim = (r: MockRow) => toSfbClaim({ id: String(r.id), createdDateTime: r.created, fields: { ...r.fields } });

function mockCreate(fields: SfbClaimFields): MockRow {
  const rows = mockStore();
  const clash = rows.some(
    (r) =>
      (fields.OPEN_JOB_KEY && r.fields.OPEN_JOB_KEY === fields.OPEN_JOB_KEY) ||
      (fields.OPEN_BADGE_KEY && r.fields.OPEN_BADGE_KEY === fields.OPEN_BADGE_KEY),
  );
  if (clash) throw new GraphError(400, "Bad Request", LOCK_REFUSAL_BODY, "mock");
  const row = { id: mockNextId++, created: new Date().toISOString(), fields: { ...fields } };
  rows.push(row);
  return row;
}

// ---------------------------------------------------------------------------
// Raw item calls (the lock test uses these directly)
// ---------------------------------------------------------------------------

/** Create one claim row. A held OPEN_JOB_KEY / OPEN_BADGE_KEY is refused by SharePoint. */
export async function createSfbClaimItem(fields: SfbClaimFields): Promise<{ id: number }> {
  const created = await graphFetch<{ id: string }>(itemsPath(), {
    method: "POST",
    body: JSON.stringify({ fields }),
  });
  return { id: Number(created.id) };
}

export async function updateSfbClaimItem(id: number, fields: SfbClaimFields): Promise<void> {
  await graphFetch(`${itemsPath()}/${id}/fields`, { method: "PATCH", body: JSON.stringify(fields) });
}

/**
 * Delete a row. ONLY the lock test's cleanup uses this — a real claim is the
 * record of who worked a job, and is closed, never deleted.
 */
export async function deleteSfbClaimItem(id: number): Promise<void> {
  await graphFetch(`${itemsPath()}/${id}`, { method: "DELETE" });
}

export interface SfbClaimRow {
  id: number;
  openJobKey: string;
  openBadgeKey: string;
}

/**
 * Every row tagged with a WORK_CENTER value — the lock test tags its rows
 * that way because WORK_CENTER is INDEXED, and Graph refuses a filter on an
 * unindexed column.
 */
export async function listSfbClaimRowsForWorkCenter(workCenter: string): Promise<SfbClaimRow[]> {
  // odataString quotes AND percent-encodes the literal; only the spaces are left.
  const filter = `fields/WORK_CENTER%20eq%20${odataString(workCenter)}`;
  const rows = await graphFetchAll<{ id: string; fields?: Record<string, unknown> }>(
    `${itemsPath()}?$expand=fields($select=OPEN_JOB_KEY,OPEN_BADGE_KEY)&$filter=${filter}&$top=999`,
  );
  return rows.map((r) => ({
    id: Number(r.id),
    openJobKey: String(r.fields?.OPEN_JOB_KEY ?? ""),
    openBadgeKey: String(r.fields?.OPEN_BADGE_KEY ?? ""),
  }));
}

// ---------------------------------------------------------------------------
// Reads the board needs
// ---------------------------------------------------------------------------

/** Every OPEN claim, plant-wide (one per operator working — small). */
export async function listOpenSfbClaims(): Promise<SfbClaim[]> {
  if (USE_MOCK) return mockDelay(mockStore().filter((r) => r.fields.CLAIM_STATE === "open").map(mockClaim));
  if (!SFB_CLAIMS_CONFIGURED) return [];
  const rows = await graphFetchAll<ClaimItem>(claimQuery(`fields/CLAIM_STATE%20eq%20${odataString("open")}`));
  return rows.map(toSfbClaim);
}

/**
 * Claims closed since `since`, plant-wide. The board hides an op FINISHED in
 * the last day: SAP hasn't confirmed it yet, so it's still in the schedule.
 * FINISHED_UTC is indexed; the datetime literal goes in BARE (OData v4 — the
 * Teradyne lesson), with a quoted retry in case this list wants it quoted.
 */
export async function listSfbClaimsFinishedSince(since: Date): Promise<SfbClaim[]> {
  if (USE_MOCK) {
    return mockDelay(
      mockStore()
        .map(mockClaim)
        .filter((c) => c.finishedAt && c.finishedAt >= since),
    );
  }
  if (!SFB_CLAIMS_CONFIGURED) return [];
  const iso = since.toISOString().replace(/\.\d{3}Z$/, "Z");
  try {
    return (await graphFetchAll<ClaimItem>(claimQuery(encodeFilter(`fields/FINISHED_UTC ge ${iso}`)))).map(toSfbClaim);
  } catch (err) {
    if (!(err instanceof GraphError) || err.status !== 400) throw err;
    return (await graphFetchAll<ClaimItem>(claimQuery(encodeFilter(`fields/FINISHED_UTC ge '${iso}'`)))).map(toSfbClaim);
  }
}

/** Who holds a lock value right now (OPEN_JOB_KEY or OPEN_BADGE_KEY), or null. */
async function findOpenBy(column: "OPEN_JOB_KEY" | "OPEN_BADGE_KEY", value: string): Promise<SfbClaim | null> {
  if (USE_MOCK) {
    const row = mockStore().find((r) => r.fields[column] === value);
    return mockDelay(row ? mockClaim(row) : null);
  }
  const rows = await graphFetch<{ value: ClaimItem[] }>(claimQuery(`fields/${column}%20eq%20${odataString(value)}`, 1));
  return rows.value[0] ? toSfbClaim(rows.value[0]) : null;
}

/**
 * One claim, read FRESH by id — the release and the stale sweep check a claim
 * is still open just before closing it. null = it's gone (404).
 */
export async function getSfbClaim(id: number): Promise<SfbClaim | null> {
  if (USE_MOCK) {
    const row = mockStore().find((r) => r.id === id);
    return mockDelay(row ? mockClaim(row) : null);
  }
  try {
    const item = await graphFetch<ClaimItem>(
      `${itemsPath()}/${id}?$select=id,createdDateTime&$expand=fields($select=${CLAIM_FIELDS})`,
    );
    return toSfbClaim(item);
  } catch (err) {
    if (err instanceof GraphError && err.status === 404) return null;
    throw err;
  }
}

export const findOpenSfbClaimForJob = (orderOpKey: string) => findOpenBy("OPEN_JOB_KEY", orderOpKey);
export const findOpenSfbClaimForBadge = (badge: string) => findOpenBy("OPEN_BADGE_KEY", badge);

// ---------------------------------------------------------------------------
// Start / Finish
// ---------------------------------------------------------------------------

export interface StartSfbClaimInput {
  orderOpKey: string;
  orderNo: string;
  operation: string;
  workCenter: string;
  badge: string;
  employeeName: string;
  deviceId: string;
}

/** SharePoint refused the Start because a lock value is held — and who holds it, if we could tell. */
export class SfbClaimTakenError extends Error {
  constructor(
    public readonly held: "job" | "badge" | "unknown",
    public readonly holder: SfbClaim | null,
  ) {
    super(
      held === "job"
        ? `Already started by ${holder?.employeeName || "someone else"}`
        : held === "badge"
          ? `You already have Order ${holder?.orderNo ?? "?"} · Op ${holder?.operation ?? "?"} running. Finish it first`
          : "Somebody started this job a moment ago",
    );
    this.name = "SfbClaimTakenError";
  }
}

/**
 * Start a job: create the claim with both locks. A refusal is turned into
 * WHO has it — SharePoint's message doesn't say which key clashed, so the
 * job's lock is read first, then the badge's.
 */
export async function startSfbClaim(input: StartSfbClaimInput): Promise<SfbClaim> {
  const fields: SfbClaimFields = {
    Title: `${input.orderNo} · ${input.operation} · ${input.badge}`,
    ORDER_OP_KEY: input.orderOpKey,
    ORDER_NO: input.orderNo,
    OPERATION: input.operation,
    WORK_CENTER: input.workCenter,
    BADGE_ID: input.badge,
    EMPLOYEE_NAME: input.employeeName,
    DEVICE_ID: input.deviceId,
    OPEN_JOB_KEY: input.orderOpKey,
    OPEN_BADGE_KEY: input.badge,
    CLAIM_STATE: "open",
  };
  try {
    if (USE_MOCK) return mockDelay(mockClaim(mockCreate(fields)));
    const created = await graphFetch<ClaimItem>(itemsPath(), { method: "POST", body: JSON.stringify({ fields }) });
    return toSfbClaim({ ...created, fields: created.fields ?? { ...fields } });
  } catch (err) {
    if (!isClaimLockRefusal(err)) throw err;
    const byJob = await findOpenSfbClaimForJob(input.orderOpKey).catch(() => null);
    if (byJob) throw new SfbClaimTakenError("job", byJob);
    const byBadge = await findOpenSfbClaimForBadge(input.badge).catch(() => null);
    if (byBadge) throw new SfbClaimTakenError("badge", byBadge);
    throw new SfbClaimTakenError("unknown", null);
  }
}

/**
 * Close a claim — Finish, a switch to another job, a supervisor release, or
 * the stale clean-up. Frees both locks (`<key>#<id>`), so the job and the
 * operator can start again; the row stays as the record.
 */
export async function finishSfbClaim(
  claim: SfbClaim,
  reason: SfbFinishReason,
  closedBy?: string,
): Promise<void> {
  const fields: SfbClaimFields = {
    FINISHED_UTC: new Date().toISOString(),
    FINISH_REASON: reason,
    OPEN_JOB_KEY: `${claim.orderOpKey}#${claim.id}`,
    OPEN_BADGE_KEY: `${claim.badgeId}#${claim.id}`,
    CLAIM_STATE: "closed",
    ...(closedBy ? { CLOSED_BY: closedBy } : {}),
  };
  if (USE_MOCK) {
    const row = mockStore().find((r) => r.id === claim.id);
    if (row) Object.assign(row.fields, fields);
    return mockDelay(undefined);
  }
  await updateSfbClaimItem(claim.id, fields);
}

// ---------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------

/**
 * True when SharePoint refused a write because a lock value is already held.
 *
 * Seen live 2026-11-12 (scripts/create-shop-floor-lists.ps1 and the lock
 * test): a **400** `invalidRequest` — NOT a 409 — reading "One or more fields
 * with unique constraints already has the provided value." The code is
 * generic (any bad field is invalidRequest), so it's recognised by the
 * message. It doesn't say WHICH key clashed.
 */
export function isClaimLockRefusal(err: unknown): boolean {
  return err instanceof GraphError && err.status === 400 && /unique constraints/i.test(err.body);
}

/**
 * A refused write as one comparable line — "400 invalidRequest: …" — so the
 * lock test can say whether the loser ALWAYS gets the same answer.
 */
export function claimRefusalSignature(err: unknown): string {
  if (err instanceof GraphError) {
    let code = "";
    let message = err.body;
    try {
      const parsed = JSON.parse(err.body) as { error?: { code?: string; message?: string } };
      code = parsed.error?.code ?? "";
      message = parsed.error?.message ?? err.body;
    } catch {
      // not JSON — keep the raw body
    }
    return `${err.status}${code ? ` ${code}` : ""}: ${message.replace(/\s+/g, " ").slice(0, 160)}`;
  }
  return err instanceof Error ? `${err.name}: ${err.message.slice(0, 160)}` : String(err);
}

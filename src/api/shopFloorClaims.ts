import { SITES, SP_SFB_CLAIMS_LIST_ID, USE_MOCK } from "./config";
import { graphFetch, graphFetchAll, GraphError } from "./graph";
import { odataString } from "@/lib/odata";

// =============================================================================
// SFB Claims (Altronic_PMO) — the Shop Floor kiosk's operator claims.
//
// One row per job started at a kiosk. THE LOCK is SharePoint's own: two
// "Enforce unique values" columns, OPEN_JOB_KEY (= ORDER_OP_KEY while the job
// runs) and OPEN_BADGE_KEY (= the badge while that operator has a job). A
// second create with a value already held is refused by SharePoint, however
// close together the two requests arrive. Finish frees the job by rewriting
// the key to `<key>#<item id>`. Created by scripts/create-shop-floor-lists.ps1.
//
// What's here today is what the LOCK TEST (DevShopFloorLockTestView) needs.
// Start / Finish build on it once that test has passed.
// =============================================================================

export const SFB_CLAIMS_CONFIGURED = !!SP_SFB_CLAIMS_LIST_ID;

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
  FINISH_REASON?: "finished" | "switched" | "stale" | "released" | null;
  CLOSED_BY?: string;
  OPEN_JOB_KEY?: string;
  OPEN_BADGE_KEY?: string;
}

function itemsPath(): string {
  if (USE_MOCK) throw new Error("SFB Claims has no demo data yet — this needs VITE_USE_MOCK=false.");
  if (!SFB_CLAIMS_CONFIGURED) throw new Error("VITE_SP_SFB_CLAIMS_LIST_ID isn't set.");
  return `/sites/${SITES.pmo}/lists/${SP_SFB_CLAIMS_LIST_ID}/items`;
}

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

/**
 * True when SharePoint refused a write because a lock value is already held.
 *
 * Seen live 2026-11-12 (scripts/create-shop-floor-lists.ps1): a **400**
 * `invalidRequest` — NOT a 409 — reading "One or more fields with unique
 * constraints already has the provided value." The code is generic (any bad
 * field is invalidRequest), so it's recognised by the message. It doesn't say
 * WHICH key clashed: the caller reads the open claims to tell "somebody has
 * this job" from "you already have a job".
 */
export function isClaimLockRefusal(err: unknown): boolean {
  return err instanceof GraphError && err.status === 400 && /unique constraints/i.test(err.body);
}

/**
 * A refused write as one comparable line — "409 nameAlreadyExists: …" — so
 * the lock test can say whether the loser ALWAYS gets the same answer, which
 * is what the kiosk will recognise as "already started by somebody".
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

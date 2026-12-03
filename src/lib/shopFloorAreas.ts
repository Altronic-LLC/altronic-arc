import type { Person } from "@/types/task";
import { matchesAnyEmail } from "./emailIdentity";
import type { AtRiskContext } from "./shopFloorRisk";
import {
  addCounts,
  isBoardOp,
  jobTiming,
  type JobTiming,
  type ShopFloorCounts,
  type ShopFloorOp,
  type WorkCenterSummary,
} from "./shopFloor";

// =============================================================================
// Shop floor AREAS — groups of work centers a supervisor looks after (Tim,
// 2026-11-13). Pure: the rules the overview, the settings screen and the
// release write all ask.
//
//   - An area is a name, its work centers and its supervisors. A work center
//     MAY be in several areas (a shared test cell two supervisors both watch),
//     so area totals can overlap — the plant total is never the sum of the
//     areas, it is computed from the work centers once.
//   - A supervisor opens the overview on THEIR areas, with a switch to see
//     every area or the whole plant. Navigation, not security: the SAP
//     schedule is the same data for everyone who can read it.
//   - A supervisor may RELEASE a job left running on a work center in one of
//     their areas (canReleaseClaim). ARC admins may release any.
//   - A work center in no area shows under "Unassigned", so nothing is lost.
// =============================================================================

export interface ShopFloorArea {
  id: number;
  name: string;
  /** Work center codes, as SAP spells them. */
  workCenters: string[];
  supervisors: Person[];
  /** Order on the picker; blank sorts after the numbered ones, by name. */
  sortOrder: number | null;
  /**
   * A build-request area (Tim, 2026-12-02): its supervisors — the
   * Manufacturing Engineer — open the build-request page, as do ARC admins,
   * and nobody else. It may have no work centers at all.
   */
  buildRequests: boolean;
}

/**
 * Work center codes typed or stored one per line — commas, semicolons and
 * spaces are accepted too, since a pasted list arrives in any of them.
 * De-duplicated, first spelling kept.
 */
export function parseWorkCenterLines(raw: unknown): string[] {
  if (typeof raw !== "string") return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[\s,;]+/)) {
    const code = part.trim();
    if (!code) continue;
    const key = code.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(code);
  }
  return out;
}

const byCode = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/** Stored one per line, in code order, so SharePoint's own view reads cleanly. */
export function serializeWorkCenterLines(codes: string[]): string {
  return parseWorkCenterLines(codes.join("\n")).sort(byCode).join("\n");
}

export function sortAreas(areas: ShopFloorArea[]): ShopFloorArea[] {
  return [...areas].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) {
      if (a.sortOrder === null) return 1;
      if (b.sortOrder === null) return -1;
      return a.sortOrder - b.sortOrder;
    }
    return a.name.localeCompare(b.name);
  });
}

/** The areas this person supervises — every address they answer to is tried. */
/**
 * The areas the BOARD screens use: ones with work centers. A build-request
 * area with none is only a key to the build-request page — left out, so the
 * engineer's overview doesn't open on an empty area.
 */
export function boardAreas(areas: ShopFloorArea[]): ShopFloorArea[] {
  return areas.filter((a) => a.workCenters.length > 0);
}

/** Who opens the build-request page: an ARC admin, or a supervisor of a build-request area. */
export function canSeeBuildRequests(who: { isAdmin: boolean; supervised: ShopFloorArea[] }): boolean {
  return who.isAdmin || who.supervised.some((a) => a.buildRequests);
}

export function areasSupervisedBy(areas: ShopFloorArea[], myEmails: string[]): ShopFloorArea[] {
  if (myEmails.length === 0) return [];
  return areas.filter((a) => a.supervisors.some((p) => matchesAnyEmail(myEmails, p.email)));
}

/** Every work center named by any of these areas. */
export function workCentersOf(areas: ShopFloorArea[]): Set<string> {
  const out = new Set<string>();
  for (const a of areas) for (const wc of a.workCenters) out.add(wc);
  return out;
}

/** The names of the areas a work center is in (sorted as the areas are). */
export function areaNamesFor(workCenter: string, areas: ShopFloorArea[]): string[] {
  return sortAreas(areas)
    .filter((a) => a.workCenters.includes(workCenter))
    .map((a) => a.name);
}

/** Work centers (from the list given) that no area names. */
export function unassignedWorkCenters(codes: string[], areas: ShopFloorArea[]): string[] {
  const assigned = workCentersOf(areas);
  return codes.filter((c) => !assigned.has(c));
}

// ---------------------------------------------------------------------------
// What the overview is showing — `?area=` in the URL
// ---------------------------------------------------------------------------

export type AreaSelection =
  | { kind: "all" }
  | { kind: "mine" }
  | { kind: "unassigned" }
  | { kind: "area"; id: number };

/**
 * Read `?area=`. Absent — or naming an area that no longer exists, or "mine"
 * for somebody who supervises nothing — falls back to the DEFAULT: their own
 * area(s) when they supervise any, else the whole plant. An old link must
 * never open an empty screen.
 */
export function parseAreaSelection(
  param: string | null,
  areas: ShopFloorArea[],
  mine: ShopFloorArea[],
): AreaSelection {
  // One area of your own IS that area — so the picker shows it selected.
  const fallback: AreaSelection =
    mine.length === 1 ? { kind: "area", id: mine[0].id } : mine.length > 1 ? { kind: "mine" } : { kind: "all" };
  const v = (param ?? "").trim().toLowerCase();
  if (v === "all") return { kind: "all" };
  if (v === "unassigned") return { kind: "unassigned" };
  if (v === "mine") return fallback;
  if (/^\d+$/.test(v)) {
    const id = Number(v);
    if (areas.some((a) => a.id === id)) return { kind: "area", id };
  }
  return fallback;
}

export function areaSelectionParam(sel: AreaSelection): string {
  return sel.kind === "area" ? String(sel.id) : sel.kind;
}

/** Same selection? */
export function sameAreaSelection(a: AreaSelection, b: AreaSelection): boolean {
  return areaSelectionParam(a) === areaSelectionParam(b);
}

/**
 * The work centers a selection shows, or null for "every work center". The
 * unassigned set needs the full list of codes, since it is everything no
 * area names.
 */
export function workCentersForSelection(
  sel: AreaSelection,
  areas: ShopFloorArea[],
  mine: ShopFloorArea[],
  allCodes: string[],
): Set<string> | null {
  switch (sel.kind) {
    case "all":
      return null;
    case "mine":
      return workCentersOf(mine);
    case "unassigned":
      return new Set(unassignedWorkCenters(allCodes, areas));
    case "area":
      return workCentersOf(areas.filter((a) => a.id === sel.id));
  }
}

export function areaSelectionLabel(sel: AreaSelection, areas: ShopFloorArea[], mine: ShopFloorArea[]): string {
  switch (sel.kind) {
    case "all":
      return "All work centers";
    case "unassigned":
      return "Work centers in no area";
    case "mine":
      return mine.length === 1 ? mine[0].name : "My areas";
    case "area":
      return areas.find((a) => a.id === sel.id)?.name ?? "Area";
  }
}

// ---------------------------------------------------------------------------
// Area totals
// ---------------------------------------------------------------------------

export interface AreaSummary extends ShopFloorCounts {
  area: ShopFloorArea;
  /** How many of its work centers SAP lists. */
  workCenterCount: number;
  /** Codes the area names that SAP doesn't list — a typo, or a work center since removed. */
  unknownCodes: string[];
}

/** Each area's counts, added from its work centers' summaries. */
export function summarizeAreas(areas: ShopFloorArea[], summaries: WorkCenterSummary[]): AreaSummary[] {
  const byWc = new Map(summaries.map((s) => [s.code, s]));
  return sortAreas(areas).map((area) => {
    const found = area.workCenters.map((c) => byWc.get(c)).filter((s): s is WorkCenterSummary => !!s);
    return {
      area,
      ...addCounts(found),
      workCenterCount: found.length,
      unknownCodes: area.workCenters.filter((c) => !byWc.has(c)),
    };
  });
}

// ---------------------------------------------------------------------------
// The jobs a supervisor chases — late and behind, across their work centers
// ---------------------------------------------------------------------------

export interface AttentionJob {
  op: ShopFloorOp;
  timing: JobTiming;
}

/**
 * Every queued job that is late (order past due), at risk (more work than
 * time before due — only with `risk`) or behind (past its op start) on the
 * work centers given — `scope` null means all of them. The same rules as the
 * counts (lib/shopFloor.ts): old orders and non-work steps are left out. Late
 * first, most days first; then at risk; then behind, most days first; then
 * the queue's own order (scheduled start).
 */
export function jobsNeedingAttention(
  ops: ShopFloorOp[],
  scope: Set<string> | null,
  now: Date,
  claimed?: ReadonlySet<string>,
  risk?: AtRiskContext | null,
): AttentionJob[] {
  const out: AttentionJob[] = [];
  for (const op of ops) {
    if (scope && !scope.has(op.workCenter)) continue;
    if (!isBoardOp(op) || op.stale) continue;
    const timing = jobTiming(op, now, claimed, risk);
    if (timing) out.push({ op, timing });
  }
  const rank = (j: AttentionJob) => (j.timing.kind === "late" ? 0 : j.timing.kind === "atRisk" ? 1 : 2);
  return out.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      b.timing.days - a.timing.days ||
      (a.op.schedStart?.getTime() ?? Infinity) - (b.op.schedStart?.getTime() ?? Infinity) ||
      a.op.id - b.op.id,
  );
}

// ---------------------------------------------------------------------------
// Release — who may close somebody else's job
// ---------------------------------------------------------------------------

/**
 * An ARC admin may release any job; a supervisor only one on a work center in
 * an area they supervise.
 */
export function canReleaseClaim(
  claim: { workCenter: string },
  { isAdmin, supervised }: { isAdmin: boolean; supervised: ShopFloorArea[] },
): boolean {
  if (isAdmin) return true;
  return supervised.some((a) => a.workCenters.includes(claim.workCenter));
}

// ---------------------------------------------------------------------------
// Editing an area
// ---------------------------------------------------------------------------

export interface AreaDraft {
  name: string;
  workCenters: string[];
  supervisors: Person[];
  sortOrder: string;
  buildRequests?: boolean;
}

/** What's wrong with a draft, or null. Names are unique, ignoring case. */
export function areaDraftProblem(draft: AreaDraft, others: ShopFloorArea[]): string | null {
  const name = draft.name.trim();
  if (!name) return "Give the area a name.";
  if (others.some((a) => a.name.trim().toLowerCase() === name.toLowerCase())) {
    return `There's already an area called ${name}.`;
  }
  // A build-request area is a key to the build-request page; work centers are optional there.
  if (draft.workCenters.length === 0 && !draft.buildRequests) {
    return "Pick at least one work center, or tick Build requests.";
  }
  const order = draft.sortOrder.trim();
  if (order && !/^\d{1,4}$/.test(order)) return "Order is a whole number (or leave it blank).";
  return null;
}

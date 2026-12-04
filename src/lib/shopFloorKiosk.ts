import {
  countOps,
  isBoardOp,
  jobTiming,
  kioskOps,
  nextUp,
  shopFloorStatus,
  withoutRecentlyFinished,
  type BoardClaim,
  type JobTiming,
  type ShopFloorCounts,
  type ShopFloorOp,
  type ShopFloorStatus,
  AT_RISK_LABEL,
} from "./shopFloor";
import type { AtRiskContext } from "./shopFloorRisk";

// =============================================================================
// The work center kiosk board (the handoff mockup's Schedule view) — what
// goes where, and what Start / Finish say. Pure; the status rules themselves
// are lib/shopFloor.ts, shared with the overview.
// =============================================================================

/**
 * A running job on the board: an op SAP still lists (with or without a board
 * claim), or a claim whose op SAP has already dropped — an operator still
 * working it must still be able to press Finish.
 */
export interface RunningEntry {
  key: string;
  orderNo: string;
  operation: string;
  material: string;
  materialDesc: string;
  op: ShopFloorOp | null;
  /** Null = running only because SAP has a partial confirmation. */
  claim: BoardClaim | null;
}

export interface KioskBoard {
  counts: ShopFloorCounts;
  nextUp: ShopFloorOp | null;
  /** The queue after Next up, in SAP's order (rank 2, 3, …). */
  queue: ShopFloorOp[];
  /**
   * Partly confirmed in SAP, nobody on it at a board — listed AFTER the queue
   * (Tim, 2026-11-12) so dozens of stalled jobs can't bury Next up. Scanning
   * one in with Start makes it Running. Active ones (or not yet looked up)
   * only; the idle ones are `sapIdle`.
   */
  sapStarted: ShopFloorOp[];
  /** Started in SAP but no confirmation in three working days — listed LAST. */
  sapIdle: ShopFloorOp[];
  /** Behind an earlier milestone step — "coming next", can't be started. */
  waiting: ShopFloorOp[];
  /** Can't be started: the order is missing parts. */
  missingParts: ShopFloorOp[];
  /** No queue position and no other status — usually no scheduled start. */
  other: ShopFloorOp[];
  running: RunningEntry[];
}

const byStart = (a: ShopFloorOp, b: ShopFloorOp) =>
  (a.schedStart?.getTime() ?? Infinity) - (b.schedStart?.getTime() ?? Infinity);

const entryTime = (e: RunningEntry) =>
  e.claim?.startedAt?.getTime() ?? e.op?.schedStart?.getTime() ?? Infinity;

/**
 * The board for ONE work center. `claims` = that work center's OPEN claims;
 * `finishedKeys` = ops finished on a board in the last day (hidden until SAP
 * confirms them). Old (stale) ops never reach the kiosk, and nor do M
 * orders nobody is on (kioskOps) — taken out BEFORE anything is counted or
 * Next up is picked.
 */
export function buildKioskBoard(
  ops: ShopFloorOp[],
  now: Date,
  claims: BoardClaim[] = [],
  finishedKeys: ReadonlySet<string> = new Set(),
  risk: AtRiskContext | null = null,
): KioskBoard {
  const claimed = new Set(claims.map((c) => c.orderOpKey));
  const live = kioskOps(
    withoutRecentlyFinished(
      ops.filter((o) => isBoardOp(o) && !o.stale),
      finishedKeys,
      claimed,
    ),
    claimed,
  );
  const next = nextUp(live, claimed);
  const of = (s: ShopFloorStatus) => live.filter((o) => shopFloorStatus(o, claimed) === s);
  const claimByKey = new Map(claims.map((c) => [c.orderOpKey, c]));
  const onSchedule = new Set(live.map((o) => o.key));

  const running: RunningEntry[] = [
    ...of("running").map((op) => ({
      key: op.key,
      orderNo: op.orderNo,
      operation: op.operation,
      material: op.material,
      materialDesc: op.materialDesc,
      op,
      claim: claimByKey.get(op.key) ?? null,
    })),
    ...claims
      .filter((c) => !onSchedule.has(c.orderOpKey))
      .map((claim) => ({
        key: claim.orderOpKey,
        orderNo: claim.orderNo,
        operation: claim.operation,
        material: "",
        materialDesc: "",
        op: null,
        claim,
      })),
  ].sort((a, b) => entryTime(a) - entryTime(b));

  const counts = countOps(live, now, claimed, risk);
  counts.running += running.filter((e) => e.op === null).length;

  return {
    counts,
    nextUp: next,
    queue: of("queued")
      .filter((o) => o.key !== next?.key)
      .sort((a, b) => (a.queueSeq as number) - (b.queueSeq as number)),
    sapStarted: of("sap-started")
      .filter((o) => o.sapActivity !== "idle")
      .sort(byStart),
    // Longest idle last: they're the least likely to be picked up.
    sapIdle: of("sap-started")
      .filter((o) => o.sapActivity === "idle")
      .sort((a, b) => (b.lastConfirmedAt?.getTime() ?? 0) - (a.lastConfirmedAt?.getTime() ?? 0)),
    waiting: of("waiting").sort(byStart),
    missingParts: of("missing-parts").sort(byStart),
    other: of("other").sort(byStart),
    running,
  };
}

/** A queue row's pill: "3 d late" (order past due, red), "At risk" (red outline) or "Behind 2 d" (amber). */
export function timingPill(
  op: ShopFloorOp,
  now: Date,
  claimed?: ReadonlySet<string>,
  risk?: AtRiskContext | null,
): (JobTiming & { text: string }) | null {
  const t = jobTiming(op, now, claimed, risk);
  if (!t) return null;
  if (t.kind === "late") return { ...t, text: `${t.days} d late` };
  if (t.kind === "atRisk") return { ...t, text: AT_RISK_LABEL };
  return { ...t, text: t.days <= 0 ? "Behind" : `Behind ${t.days} d` };
}

/** "1 h 42 m", "38 m" — how long a claim has been running. */
export function elapsedText(since: Date | null, now: Date): string {
  if (!since) return "";
  const m = Math.max(0, Math.floor((now.getTime() - since.getTime()) / 60_000));
  const h = Math.floor(m / 60);
  return h > 0 ? `${h} h ${m % 60} m` : `${m} m`;
}

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------

/** Employee numbers are six digits (checked live: 210 of 210). */
export const BADGE_DIGITS = 6;

/**
 * What the scanner sent → the employee number to look up, or null when it
 * isn't one. Whitespace is dropped (scanners add a CR); a shorter run of
 * digits is padded back to six, since a reader can drop a leading zero.
 */
export function normalizeBadge(raw: string): string | null {
  const s = raw.replace(/\s+/g, "");
  if (!/^\d{1,6}$/.test(s)) return null;
  return s.padStart(BADGE_DIGITS, "0");
}

export type BadgeState =
  | { kind: "none" }
  | { kind: "checking"; number: string }
  | { kind: "known"; number: string; name: string }
  | { kind: "unknown"; number: string }
  | { kind: "failed"; number: string };

// ---------------------------------------------------------------------------
// Start / Finish
// ---------------------------------------------------------------------------

export type BoardAction = "start" | "finish";

/** What's selected: a scheduled op, a running entry, or both. */
export interface BoardTarget {
  op: ShopFloorOp | null;
  claim: BoardClaim | null;
}

/**
 * Why Start or Finish can't go ahead, in the board's words — or null when it
 * can. The handoff's messages (design sheet §5), plus: waiting on an earlier
 * step, unscheduled, a job "running" only because SAP has a partial
 * confirmation (no board claim to finish), and Finish by someone other than
 * the operator who started it ("Finish only by the badge holding the claim").
 */
export function boardActionProblem(
  action: BoardAction,
  target: BoardTarget | null,
  badge: BadgeState,
  claimed?: ReadonlySet<string>,
): string | null {
  if (!target || (!target.op && !target.claim)) return "Tap a job first";
  const verb = action === "start" ? "Start" : "Finish";
  if (badge.kind === "none") return `Scan your badge, then press ${verb}`;
  if (badge.kind === "checking") return "Checking your badge…";
  if (badge.kind === "unknown") return `Badge ${badge.number} isn't recognised. Check with your supervisor`;
  if (badge.kind === "failed") return "Couldn't check your badge. Scan it again";
  const { op, claim } = target;
  if (action === "start") {
    if (claim) return `Already started by ${claim.employeeName || "someone else"}`;
    if (!op) return "Tap a job first";
    const status = shopFloorStatus(op, claimed);
    if (status === "running") return "This job is already running";
    if (status === "missing-parts") return "This job is missing parts";
    if (status === "waiting") return `This job is waiting on op ${op.waitingOnOp ?? "an earlier step"}`;
    if (status === "other") return "This job isn't in SAP's queue yet";
    // Queued, or Started in SAP — scanning in takes it over.
    return null;
  }
  if (!claim) {
    if (op && op.partiallyConfirmed) {
      return "This job was started in SAP, not on the board. Press Start to take it over, or confirm it in SAP";
    }
    return "Only a running job can be finished";
  }
  if (claim.badgeId !== badge.number) return `Only ${claim.employeeName || "the operator who started it"} can finish this job`;
  return null;
}

/**
 * The running cards the board has room for: always `max` of them when there
 * are that many (Tim, 2026-11-12: a minimum of two). The rest sit behind a
 * "+ N more" button. A selected job from that list takes the last visible
 * slot, so the job about to be finished is the one outlined on the board.
 */
export function visibleRunning<T extends { key: string }>(
  running: T[],
  selectedKey: string | null,
  max = 2,
): { shown: T[]; more: number } {
  if (running.length <= max) return { shown: running, more: 0 };
  const shown = running.slice(0, max);
  const selected = running.find((o) => o.key === selectedKey);
  if (selected && !shown.includes(selected)) shown[max - 1] = selected;
  return { shown, more: running.length - max };
}

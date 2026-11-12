import {
  countOps,
  isBoardOp,
  lateDays,
  nextUp,
  shopFloorStatus,
  type ShopFloorCounts,
  type ShopFloorOp,
  type ShopFloorStatus,
} from "./shopFloor";

// =============================================================================
// The work center kiosk board (the handoff mockup's Schedule view) — what
// goes where, and what Start / Finish would say. Pure; the status rules
// themselves are lib/shopFloor.ts, shared with the overview.
// =============================================================================

export interface KioskBoard {
  counts: ShopFloorCounts;
  nextUp: ShopFloorOp | null;
  /** The queue after Next up, in SAP's order (rank 2, 3, …). */
  queue: ShopFloorOp[];
  /** Behind an earlier milestone step — "coming next", can't be started. */
  waiting: ShopFloorOp[];
  /** Can't be started: the order is missing parts. */
  missingParts: ShopFloorOp[];
  /** No queue position and no other status — usually no scheduled start. */
  other: ShopFloorOp[];
  running: ShopFloorOp[];
}

const byStart = (a: ShopFloorOp, b: ShopFloorOp) =>
  (a.schedStart?.getTime() ?? Infinity) - (b.schedStart?.getTime() ?? Infinity);

/** Old (stale) ops never reach the kiosk — they're for the desk view's cleanup list. */
export function buildKioskBoard(ops: ShopFloorOp[], now: Date, claimed?: ReadonlySet<string>): KioskBoard {
  const live = ops.filter((o) => isBoardOp(o) && !o.stale);
  const next = nextUp(live, claimed);
  const of = (s: ShopFloorStatus) => live.filter((o) => shopFloorStatus(o, claimed) === s);
  return {
    counts: countOps(live, now, claimed),
    nextUp: next,
    queue: of("queued")
      .filter((o) => o.key !== next?.key)
      .sort((a, b) => (a.queueSeq as number) - (b.queueSeq as number)),
    waiting: of("waiting").sort(byStart),
    missingParts: of("missing-parts").sort(byStart),
    other: of("other").sort(byStart),
    running: of("running").sort(byStart),
  };
}

/** A late pill's words: "Late" today, else "3 d late". */
export function latePillText(op: ShopFloorOp, now: Date, claimed?: ReadonlySet<string>): string | null {
  const days = lateDays(op, now, claimed);
  if (days === null) return null;
  return days <= 0 ? "Late" : `${days} d late`;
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

/**
 * Why Start or Finish can't go ahead, in the board's words — or null when it
 * can. The handoff's messages (design sheet §5), plus the cases it didn't
 * have: waiting on an earlier step, unscheduled, and a job that's only
 * "running" because SAP has a partial confirmation (there's no board claim
 * to finish).
 */
export function boardActionProblem(
  action: BoardAction,
  op: ShopFloorOp | null,
  badge: BadgeState,
  claimed?: ReadonlySet<string>,
): string | null {
  if (!op) return "Tap a job first";
  const verb = action === "start" ? "Start" : "Finish";
  if (badge.kind === "none") return `Scan your badge, then press ${verb}`;
  if (badge.kind === "checking") return "Checking your badge…";
  if (badge.kind === "unknown") return `Badge ${badge.number} isn't recognised. Check with your supervisor`;
  if (badge.kind === "failed") return "Couldn't check your badge. Scan it again";
  const status = shopFloorStatus(op, claimed);
  if (action === "start") {
    if (status === "running") return "This job is already running";
    if (status === "missing-parts") return "This job is missing parts";
    if (status === "waiting") return `This job is waiting on op ${op.waitingOnOp ?? "an earlier step"}`;
    if (status === "other") return "This job isn't in SAP's queue yet";
    return null;
  }
  if (status !== "running") return "Only a running job can be finished";
  if (!claimed?.has(op.key)) return "This job was started in SAP, not on the board. Confirm it in SAP";
  return null;
}

/**
 * The running cards the board has room for: always `max` of them when there
 * are that many (Tim, 2026-11-12: a minimum of two). The rest sit behind a
 * "+ N more" button. A selected job from that list takes the last visible
 * slot, so the job about to be finished is the one outlined on the board.
 */
export function visibleRunning(
  running: ShopFloorOp[],
  selectedKey: string | null,
  max = 2,
): { shown: ShopFloorOp[]; more: number } {
  if (running.length <= max) return { shown: running, more: 0 };
  const shown = running.slice(0, max);
  const selected = running.find((o) => o.key === selectedKey);
  if (selected && !shown.includes(selected)) shown[max - 1] = selected;
  return { shown, more: running.length - max };
}

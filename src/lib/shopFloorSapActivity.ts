import { plantDayKey, plantDaysBetween } from "./plantTime";
import { isBoardOp, type ShopFloorOp } from "./shopFloor";
import { recentWorkdays } from "./shopFloorPerformance";

// =============================================================================
// Started in SAP — active or idle (Tim, 2026-12-01).
//
// "Started in SAP" (PCNF, nobody on it at a board) only says somebody
// confirmed SOME quantity at some point. When the LAST confirmation was says
// whether the job is moving: Fabric shopfloor.confirmation (GraphQL
// `confirmations`), the latest ENTERED_AT per ORDER_OP_KEY.
//
// Live, 2026-12-01: 457 Started-in-SAP jobs on the boards, every one with a
// confirmation — 78 last confirmed within two days, 33 in 3–7 days, 88 in 1–2
// weeks, 255 from two weeks to three months, 3 older.
//
// ACTIVE = last confirmed today or on the previous TWO working days (SAP's
// factory calendar, else Monday to Friday). Three working days, not one,
// because some work centers confirm 1–3 days late (handoff APP_CONTRACT §3a).
// Anything older — or no confirmation at all — is IDLE.
//
// The reading is attached to the op (withSapActivity), so counts, the board
// order and the chips read it without every function taking another argument.
// An op whose confirmations weren't looked up has sapActivity null and shows
// as plain "Started in SAP".
// =============================================================================

export type SapActivity = "active" | "idle";

/** Today plus this many previous working days count as active. */
export const ACTIVE_IN_SAP_PREVIOUS_WORKDAYS = 2;

/** The earliest plant day a confirmation keeps a job active. */
export function activeInSapSince(today: string, calendar?: ReadonlyMap<string, boolean> | null): string {
  return recentWorkdays(today, ACTIVE_IN_SAP_PREVIOUS_WORKDAYS, calendar)[0] ?? today;
}

/** Which ops need their last confirmation looked up: Started in SAP, on the board. */
export function needsSapActivity(op: ShopFloorOp): boolean {
  return op.partiallyConfirmed && isBoardOp(op) && !op.stale;
}

/** Active or idle, from the last confirmation (undefined = none found). */
export function sapActivityFor(lastConfirmedAt: Date | undefined, activeSince: string): SapActivity {
  return lastConfirmedAt && plantDayKey(lastConfirmedAt) >= activeSince ? "active" : "idle";
}

/**
 * The ops with `lastConfirmedAt` and `sapActivity` filled in for the ones
 * Started in SAP. Others are returned as they are (same objects).
 */
export function withSapActivity(
  ops: ShopFloorOp[],
  lastConfirmed: ReadonlyMap<string, Date>,
  activeSince: string,
): ShopFloorOp[] {
  return ops.map((op) => {
    if (!needsSapActivity(op)) return op;
    const last = lastConfirmed.get(op.key);
    return { ...op, lastConfirmedAt: last ?? null, sapActivity: sapActivityFor(last, activeSince) };
  });
}

/** "Idle in SAP · 12 d" — plant days since the last confirmation; "Idle in SAP" with none on record. */
export function idleInSapText(op: ShopFloorOp, now: Date): string {
  if (!op.lastConfirmedAt) return "Idle in SAP";
  return `Idle in SAP · ${Math.max(0, plantDaysBetween(op.lastConfirmedAt, now))} d`;
}

export const ACTIVE_IN_SAP_LABEL = "Active in SAP";
export const IDLE_IN_SAP_LABEL = "Idle in SAP";

/** A Started-in-SAP job's label: active, idle, or plain "Started in SAP" before the lookup. */
export function startedInSapLabel(op: ShopFloorOp): string {
  return op.sapActivity === "active" ? ACTIVE_IN_SAP_LABEL : op.sapActivity === "idle" ? IDLE_IN_SAP_LABEL : "Started in SAP";
}

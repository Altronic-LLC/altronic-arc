import { defaultSettingRow, settingForWorkCenter, type WorkCenterCleanupSetting } from "./shopFloorCleanup";

// =============================================================================
// How many shifts a day each work center runs (Tim, 2026-11-18).
//
// "At risk" compares an order's work left with the WORKING time left before
// it's due. Which days the plant works comes from SAP's factory calendar
// (Fabric shopfloor.workday_calendar); how many hours a working day gives a
// work center depends on its shifts — 1, 2 or 3. That lives on SFB Work
// Center Settings beside the automatic close: the DEFAULT row, and a work
// center's own row where it differs. SAP's work center capacity tables
// (CRCA / KAKO / KAPA) would carry this too, and can replace the list if they
// turn out to be maintained.
//
// Pure: the settings screen and (next) the at-risk rule both ask these.
// =============================================================================

export const SHIFTS_PER_DAY_OPTIONS = [1, 2, 3] as const;
export type ShiftsPerDay = (typeof SHIFTS_PER_DAY_OPTIONS)[number];

/**
 * When neither the work center nor the DEFAULT row says. One shift is the
 * cautious guess: the fewest working hours, so at risk errs towards flagging
 * a job, never towards hiding one.
 */
export const BUILT_IN_SHIFTS_PER_DAY: ShiftsPerDay = 1;

export function isShiftsPerDay(n: unknown): n is ShiftsPerDay {
  return n === 1 || n === 2 || n === 3;
}

export interface ShiftsRule {
  shiftsPerDay: ShiftsPerDay;
  /** "workCenter" = its own row says; "default" = the DEFAULT row; "builtIn" = nobody has said. */
  source: "workCenter" | "default" | "builtIn";
}

/**
 * The shifts one work center runs: its own row's, else the DEFAULT row's,
 * else one. A work center row with no shifts (or a value outside 1–3)
 * follows the default, the same as a blank close limit does.
 */
export function shiftsRuleFor(settings: WorkCenterCleanupSetting[], workCenter: string): ShiftsRule {
  const own = settingForWorkCenter(settings, workCenter);
  if (own && isShiftsPerDay(own.shiftsPerDay)) return { shiftsPerDay: own.shiftsPerDay, source: "workCenter" };
  const def = defaultSettingRow(settings);
  if (def && isShiftsPerDay(def.shiftsPerDay)) return { shiftsPerDay: def.shiftsPerDay, source: "default" };
  return { shiftsPerDay: BUILT_IN_SHIFTS_PER_DAY, source: "builtIn" };
}

/** "1 shift a day", "3 shifts a day". */
export function shiftsText(n: number): string {
  return n === 1 ? "1 shift a day" : `${n} shifts a day`;
}

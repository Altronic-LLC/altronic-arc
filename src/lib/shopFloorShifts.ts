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

// =============================================================================
// Shift times (Tim, 2026-11-19) — plant-wide, on the DEFAULT row's ShiftTimes
// column, one line per shift: "06:00-15:00". ARC admins change them on the
// settings screen. A work center running 2 shifts works shifts 1 and 2.
//
// The starting times are Tim's: day 6 AM–3 PM, 2nd 2 PM–11 PM, overnight
// 10 PM–9 AM. They OVERLAP, and the at-risk rule counts the time covered
// (one job at a time), never the same hour twice. A shift that ends at or
// before its start runs past midnight and belongs to the day it STARTS.
// No breaks yet: a shift counts as fully worked.
// =============================================================================

/** One shift, in minutes after plant midnight. `end <= start` = it runs past midnight. */
export interface ShiftTime {
  start: number;
  end: number;
}

export const BUILT_IN_SHIFT_TIMES: readonly ShiftTime[] = [
  { start: 6 * 60, end: 15 * 60 },
  { start: 14 * 60, end: 23 * 60 },
  { start: 22 * 60, end: 9 * 60 },
];

const MINUTES_A_DAY = 24 * 60;

/** "06:00" / "6:00" → minutes after midnight, or null. 24-hour clock. */
export function parseClock(raw: string): number | null {
  const m = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(raw);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Minutes → "06:00", the stored form and what a time box takes. */
export function clockValue(minutes: number): string {
  const m = ((minutes % MINUTES_A_DAY) + MINUTES_A_DAY) % MINUTES_A_DAY;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Minutes → "6:00 AM", as people read it. */
export function formatClock(minutes: number): string {
  const m = ((minutes % MINUTES_A_DAY) + MINUTES_A_DAY) % MINUTES_A_DAY;
  const h = Math.floor(m / 60);
  const suffix = h < 12 ? "AM" : "PM";
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m % 60).padStart(2, "0")} ${suffix}`;
}

export function crossesMidnight(t: ShiftTime): boolean {
  return t.end <= t.start;
}

export function shiftLengthMinutes(t: ShiftTime): number {
  return crossesMidnight(t) ? t.end + MINUTES_A_DAY - t.start : t.end - t.start;
}

/** "6:00 AM – 3:00 PM", "10:00 PM – 9:00 AM next day". */
export function shiftTimeText(t: ShiftTime): string {
  return `${formatClock(t.start)} – ${formatClock(t.end)}${crossesMidnight(t) ? " next day" : ""}`;
}

/** Why a start/end pair (time-box values) can't be saved, or null. */
export function shiftTimeProblem(start: string, end: string): string | null {
  const s = parseClock(start);
  const e = parseClock(end);
  if (s === null || e === null) return "Enter a start and an end time.";
  if (s === e) return "A shift can't start and end at the same time.";
  return null;
}

/**
 * The ShiftTimes column → one entry per line, null where a line is blank or
 * unreadable (that shift then uses its built-in time). Lines are "HH:MM-HH:MM".
 */
export function parseShiftTimes(raw: string | null | undefined): (ShiftTime | null)[] {
  if (!raw || !raw.trim()) return [];
  return raw.split(/\r?\n|;/).map((line) => {
    const m = /^\s*(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})\s*$/.exec(line);
    if (!m) return null;
    const start = parseClock(m[1]);
    const end = parseClock(m[2]);
    return start === null || end === null || start === end ? null : { start, end };
  });
}

/** Shift times → the stored column: "06:00-15:00\n14:00-23:00\n22:00-09:00". */
export function serializeShiftTimes(times: readonly ShiftTime[]): string {
  return times.map((t) => `${clockValue(t.start)}-${clockValue(t.end)}`).join("\n");
}

export interface PlantShiftTimes {
  /** Shift 1, 2 and 3, always three. */
  times: ShiftTime[];
  /** Per shift: "list" = from the DEFAULT row; "builtIn" = not set (or unreadable) there. */
  source: ("list" | "builtIn")[];
}

/** The plant's shift times: the DEFAULT row's, line by line, else the built-in ones. */
export function plantShiftTimes(settings: WorkCenterCleanupSetting[]): PlantShiftTimes {
  const parsed = parseShiftTimes(defaultSettingRow(settings)?.shiftTimes);
  const times: ShiftTime[] = [];
  const source: ("list" | "builtIn")[] = [];
  BUILT_IN_SHIFT_TIMES.forEach((builtIn, i) => {
    const own = parsed[i] ?? null;
    times.push(own ?? builtIn);
    source.push(own ? "list" : "builtIn");
  });
  return { times, source };
}

// =============================================================================
// Jobs at once (Tim, 2026-11-19). A machine shop work center is one machine,
// one job at a time; Digital QC is one work center with 8–10 benches and 5–6
// technicians, each on their own job. A whole order is always one person —
// a job is never split — so this doesn't make one job faster. It decides how
// fast the QUEUE in front of a job clears (lib/shopFloorRisk). Own row →
// DEFAULT row → one, the cautious guess: the slowest queue.
// =============================================================================

export const BUILT_IN_JOBS_AT_ONCE = 1;
export const MAX_JOBS_AT_ONCE = 50;

export function isJobsAtOnce(n: unknown): n is number {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= MAX_JOBS_AT_ONCE;
}

export interface JobsAtOnceRule {
  jobsAtOnce: number;
  source: "workCenter" | "default" | "builtIn";
}

/** A work center's own row, else the DEFAULT row, else one. Out of range = not said. */
export function jobsAtOnceRuleFor(settings: WorkCenterCleanupSetting[], workCenter: string): JobsAtOnceRule {
  const own = settingForWorkCenter(settings, workCenter);
  if (own && isJobsAtOnce(own.jobsAtOnce)) return { jobsAtOnce: own.jobsAtOnce, source: "workCenter" };
  const def = defaultSettingRow(settings);
  if (def && isJobsAtOnce(def.jobsAtOnce)) return { jobsAtOnce: def.jobsAtOnce, source: "default" };
  return { jobsAtOnce: BUILT_IN_JOBS_AT_ONCE, source: "builtIn" };
}

/** "1 job at a time", "5 jobs at once". */
export function jobsAtOnceText(n: number): string {
  return n === 1 ? "1 job at a time" : `${n} jobs at once`;
}

/** Why a typed value can't be saved, or null. Blank is fine where `allowBlank` (follow the default). */
export function jobsAtOnceProblem(raw: string, { allowBlank }: { allowBlank: boolean }): string | null {
  const t = raw.trim();
  const msg = `Jobs at once is a whole number from 1 to ${MAX_JOBS_AT_ONCE}.`;
  if (!t) return allowBlank ? null : msg;
  return /^\d+$/.test(t) && isJobsAtOnce(Number(t)) ? null : msg;
}

import { defaultSettingRow, settingForWorkCenter, type WorkCenterCleanupSetting } from "./shopFloorCleanup";

// =============================================================================
// How many shifts a day each work center runs (Tim, 2026-11-18).
//
// "At risk" compares an order's work left with the WORKING time left before
// it's due. Which days the plant works comes from SAP's factory calendar
// (Fabric shopfloor.workday_calendar); how many hours a working day gives a
// work center depends on its shifts — 1, 2 or 3. That lives on SFB Work
// Center Settings beside the automatic close: the DEFAULT row, and a work
// center's own row where it differs. Since 2026-12-01 SAP's own shift per
// work center (Fabric wc_capacity, below) sits between the two: a work
// center's own row wins, then SAP's shift, then the DEFAULT row.
//
// Pure: the settings screen and the at-risk rule both ask these.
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
// SAP's own shift per work center (Fabric shopfloor.wc_capacity, 2026-12-01).
//
// SAP's work center capacity (CR02 > Capacities, header values) has, for each
// work center's LABOR capacity, one shift window, its breaks and how many
// people work there. Checked live 2026-12-01: 59 labor rows, 46 with times —
// mostly 06:00 to 14:30–16:30 with 50 min breaks; one overnight (07:00–03:30),
// two 24 h; 13 without (ALTGIR, COILS, PCB, QCDIG …). Only one shift is
// mirrored: SAP's 2- and 3-shift sequences aren't.
//
// The order for a work center's hours (workCenterHoursFor):
//   1. its own row's shifts a day (an ARC admin said so) — plant shift times
//   2. SAP's labor shift, when it's usable
//   3. the DEFAULT row's shifts a day — plant shift times
//   4. one shift, built in
// Breaks come off pro rata: the window counts at (working ÷ window) minutes.
// =============================================================================

/** What ARC reads of a wc_capacities row. */
export interface SapCapacityRow {
  WORK_CENTER?: string | null;
  IS_LABOR_CAPACITY?: number | null;
  SHIFT_START_MIN?: number | null;
  SHIFT_END_MIN?: number | null;
  IS_24H?: number | null;
  BREAK_MIN?: number | null;
  WORK_MIN_PER_DAY?: number | null;
  NUM_CAPACITIES?: number | null;
  HAS_SHIFT_TIMES?: number | null;
}

export const SAP_CAPACITY_FIELDS = [
  "WORK_CENTER",
  "IS_LABOR_CAPACITY",
  "SHIFT_START_MIN",
  "SHIFT_END_MIN",
  "IS_24H",
  "BREAK_MIN",
  "WORK_MIN_PER_DAY",
  "NUM_CAPACITIES",
  "HAS_SHIFT_TIMES",
] as const;

/** A shift giving less than an hour's work a day isn't a shift (one is 06:00–07:00, 10 min). */
export const MIN_SAP_WORK_MINUTES = 60;

export interface SapShift {
  window: ShiftTime;
  /** Working minutes ÷ window minutes — breaks, pro rata. 1 = no breaks. */
  workRatio: number;
  breakMinutes: number;
  workMinutesPerDay: number;
}

export interface SapWorkCenterCapacity {
  workCenter: string;
  /** null = SAP has no usable shift times for it. */
  shift: SapShift | null;
  /** SAP HAS times, but they aren't usable (under an hour's work, or nonsense) — said, not silently dropped. */
  unusableShift: boolean;
  /** People working in parallel (NUM_CAPACITIES), null when out of range. */
  people: number | null;
}

/** Work center → its SAP labor capacity. */
export type SapCapacity = ReadonlyMap<string, SapWorkCenterCapacity>;

function finite(n: unknown): number | null {
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

/** One labor row → its shift, or null when SAP's times are missing or odd. */
export function sapShiftFromRow(row: SapCapacityRow): SapShift | null {
  if (row.HAS_SHIFT_TIMES !== 1) return null;
  const start = finite(row.SHIFT_START_MIN);
  const end = finite(row.SHIFT_END_MIN);
  const work = finite(row.WORK_MIN_PER_DAY);
  if (start === null || end === null || work === null) return null;
  if (start < 0 || start >= MINUTES_A_DAY || end <= start || end > start + MINUTES_A_DAY) return null;
  if (work < MIN_SAP_WORK_MINUTES) return null;
  const length = end - start;
  // SHIFT_END_MIN runs past 1440 for an overnight shift; ShiftTime wraps it.
  const window: ShiftTime = row.IS_24H === 1 ? { start: 0, end: MINUTES_A_DAY } : { start, end: end > MINUTES_A_DAY ? end - MINUTES_A_DAY : end };
  return {
    window,
    workRatio: Math.min(1, Math.max(0, work / length)),
    breakMinutes: Math.max(0, finite(row.BREAK_MIN) ?? 0),
    workMinutesPerDay: work,
  };
}

/** The LABOR rows, by work center. A work center with two labor rows keeps the first usable one. */
export function sapCapacityByWorkCenter(rows: readonly SapCapacityRow[]): Map<string, SapWorkCenterCapacity> {
  const out = new Map<string, SapWorkCenterCapacity>();
  for (const row of rows) {
    const workCenter = (row.WORK_CENTER ?? "").trim();
    if (!workCenter || row.IS_LABOR_CAPACITY !== 1) continue;
    const shift = sapShiftFromRow(row);
    const n = finite(row.NUM_CAPACITIES);
    const people = n !== null && isJobsAtOnce(n) ? n : null;
    const seen = out.get(workCenter);
    if (seen && (seen.shift || !shift)) continue;
    out.set(workCenter, {
      workCenter,
      shift,
      unusableShift: !shift && (row.HAS_SHIFT_TIMES === 1 || (seen?.unusableShift ?? false)),
      people: people ?? seen?.people ?? null,
    });
  }
  return out;
}

export interface WorkCenterHours {
  /** The shift windows, plant wall clock. */
  windows: ShiftTime[];
  /** Working minutes per window minute (breaks). */
  workRatio: number;
  source: "workCenter" | "sap" | "default" | "builtIn";
  /** Plant shifts a day where the hours are the plant's; null for SAP's shift. */
  shiftsPerDay: number | null;
  /** SAP's shift where that's what's used. */
  sap: SapShift | null;
  /** Same key = same hours, for memoising. */
  key: string;
}

/** A work center's working hours, in the order above. */
export function workCenterHoursFor(
  settings: WorkCenterCleanupSetting[],
  capacity: SapCapacity | null | undefined,
  workCenter: string,
): WorkCenterHours {
  const plant = plantShiftTimes(settings).times;
  const fromPlant = (rule: ShiftsRule): WorkCenterHours => ({
    windows: plant.slice(0, rule.shiftsPerDay),
    workRatio: 1,
    source: rule.source,
    shiftsPerDay: rule.shiftsPerDay,
    sap: null,
    key: `plant:${rule.shiftsPerDay}`,
  });
  const rule = shiftsRuleFor(settings, workCenter);
  if (rule.source === "workCenter") return fromPlant(rule);
  const sap = capacity?.get(workCenter)?.shift ?? null;
  if (sap) {
    return {
      windows: [sap.window],
      workRatio: sap.workRatio,
      source: "sap",
      shiftsPerDay: null,
      sap,
      key: `sap:${sap.window.start}-${sap.window.end}:${sap.workRatio}`,
    };
  }
  return fromPlant(rule);
}

/** "SAP shift 6:00 AM – 3:30 PM, 50 min breaks" / "2 shifts a day". */
export function workCenterHoursText(h: WorkCenterHours): string {
  if (h.sap) {
    const breaks = h.sap.breakMinutes > 0 ? `, ${Math.round(h.sap.breakMinutes)} min breaks` : "";
    return `SAP shift ${shiftTimeText(h.sap.window)}${breaks}`;
  }
  return shiftsText(h.shiftsPerDay ?? BUILT_IN_SHIFTS_PER_DAY);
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
  source: "workCenter" | "sap" | "default" | "builtIn";
}

/**
 * A work center's own row, else SAP's people on its labor capacity, else the
 * DEFAULT row, else one. Out of range = not said.
 */
export function jobsAtOnceRuleFor(
  settings: WorkCenterCleanupSetting[],
  workCenter: string,
  capacity?: SapCapacity | null,
): JobsAtOnceRule {
  const own = settingForWorkCenter(settings, workCenter);
  if (own && isJobsAtOnce(own.jobsAtOnce)) return { jobsAtOnce: own.jobsAtOnce, source: "workCenter" };
  const people = capacity?.get(workCenter)?.people ?? null;
  if (people !== null) return { jobsAtOnce: people, source: "sap" };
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

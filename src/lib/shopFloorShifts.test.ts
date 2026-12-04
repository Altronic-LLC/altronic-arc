import { describe, expect, it } from "vitest";
import type { WorkCenterCleanupSetting } from "./shopFloorCleanup";
import {
  BUILT_IN_SHIFT_TIMES,
  BUILT_IN_SHIFTS_PER_DAY,
  formatClock,
  isShiftsPerDay,
  jobsAtOnceProblem,
  jobsAtOnceRuleFor,
  jobsAtOnceText,
  parseClock,
  parseShiftTimes,
  plantShiftTimes,
  serializeShiftTimes,
  shiftLengthMinutes,
  shiftsRuleFor,
  shiftsText,
  shiftTimeProblem,
  shiftTimeText,
  sapCapacityByWorkCenter,
  sapShiftFromRow,
  workCenterHoursFor,
  workCenterHoursText,
  type SapCapacityRow,
} from "./shopFloorShifts";

// Shifts a day per work center (Tim, 2026-11-18) — on SFB Work Center
// Settings beside the automatic close. Values invented.

let id = 1;
const row = (workCenter: string, shiftsPerDay: number | null): WorkCenterCleanupSetting => ({
  id: id++,
  workCenter,
  cleanupOn: true,
  closeAfterHours: null,
  shiftsPerDay,
  shiftTimes: "",
  jobsAtOnce: null,
  note: "",
});

describe("shiftsRuleFor", () => {
  const SETTINGS = [row("DEFAULT", 2), row("90400001", 3), row("90300001", null), row("90500001", 7)];

  it("a work center's own row wins", () => {
    expect(shiftsRuleFor(SETTINGS, "90400001")).toEqual({ shiftsPerDay: 3, source: "workCenter" });
  });

  it("no row, a blank, or a value outside 1–3 follows the DEFAULT row", () => {
    expect(shiftsRuleFor(SETTINGS, "44120001")).toEqual({ shiftsPerDay: 2, source: "default" });
    expect(shiftsRuleFor(SETTINGS, "90300001")).toEqual({ shiftsPerDay: 2, source: "default" });
    expect(shiftsRuleFor(SETTINGS, "90500001")).toEqual({ shiftsPerDay: 2, source: "default" });
  });

  it("matches the work center on its trimmed number", () => {
    expect(shiftsRuleFor(SETTINGS, " 90400001 ").shiftsPerDay).toBe(3);
  });

  it("with no default saying, it is one shift — the fewest hours, so at risk errs towards flagging", () => {
    expect(BUILT_IN_SHIFTS_PER_DAY).toBe(1);
    expect(shiftsRuleFor([], "90400001")).toEqual({ shiftsPerDay: 1, source: "builtIn" });
    expect(shiftsRuleFor([row("DEFAULT", null)], "90400001")).toEqual({ shiftsPerDay: 1, source: "builtIn" });
    // A work center that does say still wins with no default.
    expect(shiftsRuleFor([row("90400001", 3)], "90400001").source).toBe("workCenter");
  });
});

describe("isShiftsPerDay / shiftsText", () => {
  it("accepts 1, 2 and 3 only", () => {
    expect([0, 1, 2, 3, 4, 1.5, null, "2"].map(isShiftsPerDay)).toEqual([false, true, true, true, false, false, false, false]);
  });

  it("reads as a sentence fragment", () => {
    expect(shiftsText(1)).toBe("1 shift a day");
    expect(shiftsText(3)).toBe("3 shifts a day");
  });
});

describe("shift times", () => {
  const H = 60;

  it("start with Tim's three shifts: 6–3, 2–11, 10 PM–9 AM", () => {
    expect(BUILT_IN_SHIFT_TIMES.map(shiftTimeText)).toEqual([
      "6:00 AM – 3:00 PM",
      "2:00 PM – 11:00 PM",
      "10:00 PM – 9:00 AM next day",
    ]);
    expect(BUILT_IN_SHIFT_TIMES.map(shiftLengthMinutes)).toEqual([9 * H, 9 * H, 11 * H]);
  });

  it("read and write the column one line per shift, and round-trip", () => {
    const text = serializeShiftTimes(BUILT_IN_SHIFT_TIMES);
    expect(text).toBe("06:00-15:00\n14:00-23:00\n22:00-09:00");
    expect(parseShiftTimes(text)).toEqual([...BUILT_IN_SHIFT_TIMES]);
    expect(parseShiftTimes("6:30 - 15:00\r\nrubbish\n10:00-10:00")).toEqual([{ start: 6.5 * H, end: 15 * H }, null, null]);
    expect(parseShiftTimes("")).toEqual([]);
  });

  it("a shift blank or unreadable on the DEFAULT row uses its built-in time", () => {
    const def = { ...row("DEFAULT", 1), shiftTimes: "05:00-13:30\nnope" };
    const plant = plantShiftTimes([def]);
    expect(plant.times).toEqual([{ start: 5 * H, end: 13.5 * H }, BUILT_IN_SHIFT_TIMES[1], BUILT_IN_SHIFT_TIMES[2]]);
    expect(plant.source).toEqual(["list", "builtIn", "builtIn"]);
    expect(plantShiftTimes([]).source).toEqual(["builtIn", "builtIn", "builtIn"]);
  });

  it("times are a 24-hour clock; a shift must start and end at different times", () => {
    expect([parseClock("06:00"), parseClock("6:05"), parseClock("24:00"), parseClock("7"), parseClock("09:60")]).toEqual([
      360, 365, null, null, null,
    ]);
    expect(formatClock(0)).toBe("12:00 AM");
    expect(formatClock(12 * H + 30)).toBe("12:30 PM");
    expect(shiftTimeProblem("06:00", "")).toMatch(/start and an end/);
    expect(shiftTimeProblem("06:00", "06:00")).toMatch(/same time/);
    expect(shiftTimeProblem("22:00", "06:00")).toBeNull();
  });
});

describe("jobs at once", () => {
  it("own row, else the DEFAULT row, else one", () => {
    const def = { ...row("DEFAULT", 1), jobsAtOnce: 2 };
    const wc = { ...row("90300001", null), jobsAtOnce: 6 };
    expect(jobsAtOnceRuleFor([def, wc], "90300001")).toEqual({ jobsAtOnce: 6, source: "workCenter" });
    expect(jobsAtOnceRuleFor([def, wc], "90100001")).toEqual({ jobsAtOnce: 2, source: "default" });
    expect(jobsAtOnceRuleFor([row("DEFAULT", 1)], "90100001")).toEqual({ jobsAtOnce: 1, source: "builtIn" });
    // Out of range on the row = not said.
    expect(jobsAtOnceRuleFor([def, { ...wc, jobsAtOnce: 0 }], "90300001").source).toBe("default");
    expect(jobsAtOnceRuleFor([def, { ...wc, jobsAtOnce: 2.5 }], "90300001").source).toBe("default");
  });

  it("reads as people say it, and checks what's typed", () => {
    expect(jobsAtOnceText(1)).toBe("1 job at a time");
    expect(jobsAtOnceText(5)).toBe("5 jobs at once");
    expect(jobsAtOnceProblem("", { allowBlank: true })).toBeNull();
    expect(jobsAtOnceProblem("", { allowBlank: false })).toMatch(/1 to 50/);
    expect(jobsAtOnceProblem(" 6 ", { allowBlank: false })).toBeNull();
    for (const bad of ["0", "51", "2.5", "five", "-1"]) expect(jobsAtOnceProblem(bad, { allowBlank: true })).toMatch(/1 to 50/);
  });
});

// ---------------------------------------------------------------------------
// SAP's shift per work center (wc_capacity) — rows shaped like the live table.

describe("SAP's work center shift", () => {
  const labor = (over: Partial<SapCapacityRow>): SapCapacityRow => ({
    WORK_CENTER: "WC1",
    IS_LABOR_CAPACITY: 1,
    HAS_SHIFT_TIMES: 1,
    SHIFT_START_MIN: 360,
    SHIFT_END_MIN: 930,
    IS_24H: 0,
    BREAK_MIN: 50,
    WORK_MIN_PER_DAY: 520,
    NUM_CAPACITIES: 4,
    ...over,
  });

  it("reads a day shift, with its breaks as a ratio", () => {
    expect(sapShiftFromRow(labor({}))).toEqual({
      window: { start: 360, end: 930 },
      workRatio: 520 / 570,
      breakMinutes: 50,
      workMinutesPerDay: 520,
    });
  });

  it("wraps an overnight shift (end past 1440) and keeps a 24 h one whole", () => {
    const night = sapShiftFromRow(labor({ SHIFT_START_MIN: 420, SHIFT_END_MIN: 1650, WORK_MIN_PER_DAY: 1180 }))!;
    expect(night.window).toEqual({ start: 420, end: 210 });
    expect(shiftLengthMinutes(night.window)).toBe(1230);
    const allDay = sapShiftFromRow(labor({ SHIFT_START_MIN: 0, SHIFT_END_MIN: 1440, IS_24H: 1, BREAK_MIN: 0, WORK_MIN_PER_DAY: 1440 }))!;
    expect(shiftLengthMinutes(allDay.window)).toBe(1440);
    expect(allDay.workRatio).toBe(1);
    // Ending at midnight is a same-day shift.
    expect(shiftLengthMinutes(sapShiftFromRow(labor({ SHIFT_START_MIN: 240, SHIFT_END_MIN: 1440, WORK_MIN_PER_DAY: 1150 }))!.window)).toBe(1200);
  });

  it("no times, or an odd shift under an hour's work, is no shift", () => {
    expect(sapShiftFromRow(labor({ HAS_SHIFT_TIMES: 0, SHIFT_START_MIN: null, SHIFT_END_MIN: null }))).toBeNull();
    expect(sapShiftFromRow(labor({ SHIFT_START_MIN: 360, SHIFT_END_MIN: 420, WORK_MIN_PER_DAY: 10 }))).toBeNull();
    expect(sapShiftFromRow(labor({ SHIFT_END_MIN: 300 }))).toBeNull(); // ends before it starts
  });

  it("keeps labor rows only; people out of range are not said", () => {
    const m = sapCapacityByWorkCenter([
      labor({ WORK_CENTER: "M", IS_LABOR_CAPACITY: 0 }),
      labor({ WORK_CENTER: "A" }),
      labor({ WORK_CENTER: "B", HAS_SHIFT_TIMES: 0, SHIFT_START_MIN: null, NUM_CAPACITIES: 94 }),
    ]);
    expect([...m.keys()]).toEqual(["A", "B"]);
    expect(m.get("A")?.people).toBe(4);
    expect(m.get("B")).toEqual({ workCenter: "B", shift: null, unusableShift: false, people: null });
    // SAP has times, but under an hour's work: no shift, and said so.
    expect(sapCapacityByWorkCenter([labor({ SHIFT_END_MIN: 420, WORK_MIN_PER_DAY: 10 })]).get("WC1")).toMatchObject({ shift: null, unusableShift: true });
  });

  const def = (over: Partial<WorkCenterCleanupSetting> = {}): WorkCenterCleanupSetting => ({
    id: 1,
    workCenter: "DEFAULT",
    cleanupOn: true,
    closeAfterHours: 16,
    shiftsPerDay: 2,
    shiftTimes: "",
    jobsAtOnce: 1,
    note: "",
    ...over,
  });
  const own = (over: Partial<WorkCenterCleanupSetting>): WorkCenterCleanupSetting => ({ ...def(), id: 2, workCenter: "A", shiftsPerDay: null, jobsAtOnce: null, ...over });
  const cap = sapCapacityByWorkCenter([labor({ WORK_CENTER: "A" }), labor({ WORK_CENTER: "NOTIMES", HAS_SHIFT_TIMES: 0, NUM_CAPACITIES: 3 })]);

  it("a work center's hours: its own row, then SAP's shift, then the default, then one", () => {
    expect(workCenterHoursFor([def(), own({ shiftsPerDay: 3 })], cap, "A")).toMatchObject({ source: "workCenter", shiftsPerDay: 3, workRatio: 1 });
    const sap = workCenterHoursFor([def(), own({})], cap, "A");
    expect(sap).toMatchObject({ source: "sap", windows: [{ start: 360, end: 930 }] });
    expect(workCenterHoursText(sap)).toBe("SAP shift 6:00 AM – 3:30 PM, 50 min breaks");
    expect(workCenterHoursFor([def()], cap, "NOTIMES")).toMatchObject({ source: "default", shiftsPerDay: 2 });
    expect(workCenterHoursFor([def()], null, "A")).toMatchObject({ source: "default" }); // capacity not read
    expect(workCenterHoursFor([], null, "A")).toMatchObject({ source: "builtIn", shiftsPerDay: 1 });
    expect(workCenterHoursText(workCenterHoursFor([def()], cap, "NOTIMES"))).toBe("2 shifts a day");
  });

  it("jobs at once: its own row, then SAP's people, then the default", () => {
    expect(jobsAtOnceRuleFor([def(), own({ jobsAtOnce: 5 })], "A", cap)).toEqual({ jobsAtOnce: 5, source: "workCenter" });
    expect(jobsAtOnceRuleFor([def()], "A", cap)).toEqual({ jobsAtOnce: 4, source: "sap" });
    expect(jobsAtOnceRuleFor([def()], "NOTIMES", cap)).toEqual({ jobsAtOnce: 3, source: "sap" });
    expect(jobsAtOnceRuleFor([def()], "ELSE", cap)).toEqual({ jobsAtOnce: 1, source: "default" });
  });
});
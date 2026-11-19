import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { orderWorkLeft, toShopFloorOp, jobTiming, countOps, type ShopFloorScheduleRow } from "./shopFloor";
import { BUILT_IN_SHIFT_TIMES, serializeShiftTimes } from "./shopFloorShifts";
import type { WorkCenterCleanupSetting } from "./shopFloorCleanup";
import { buildAtRiskContext, plantMinuteIndex, workingMinutesBetween, type WorkdayCalendar } from "./shopFloorRisk";

// At risk (Tim, 2026-11-19). Every value invented. The plant is Girard, Ohio
// (America/New_York); the browser is put in Chicago so a test can't pass by
// reading the viewer's local time.

// No @types/node here — reach process.env the way plantTime.test.ts does.
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const savedTz = env.TZ;
beforeEach(() => {
  env.TZ = "America/Chicago";
});
afterEach(() => {
  env.TZ = savedTz;
});

const H = 60;
const DAY = 24 * H;
const SHIFTS = [...BUILT_IN_SHIFT_TIMES]; // 6–15, 14–23, 22–09

/** Mon 16 – Sun 29 Nov 2026, weekdays working; Thursday 26 is Thanksgiving. */
function calendar(): Map<string, boolean> {
  const out = new Map<string, boolean>();
  for (let d = 15; d <= 30; d++) {
    const key = `2026-11-${String(d).padStart(2, "0")}`;
    const weekday = new Date(Date.UTC(2026, 10, d)).getUTCDay();
    out.set(key, weekday !== 0 && weekday !== 6 && d !== 26);
  }
  return out;
}

/** A wall-clock minute index for a plant time. */
const at = (day: number, hour: number, minute = 0) =>
  plantMinuteIndex(new Date(`2026-11-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-05:00`));

describe("workingMinutesBetween", () => {
  const cal = calendar();
  const byIndex = new Map([...cal].map(([k, v]) => [Math.round(Date.parse(`${k}T00:00:00Z`) / 86_400_000), v]));
  const isWorkday = (d: number) => byIndex.get(d);

  it("one shift: the rest of today's day shift, then whole shifts", () => {
    // Wed 18 Nov, 10:00 → end of Thu 19: 5 h today + 9 h Thursday.
    expect(workingMinutesBetween(at(18, 10), at(20, 0), isWorkday, SHIFTS.slice(0, 1))).toBe(14 * H);
  });

  it("overlapping shifts count once — 2 shifts cover 6 AM to 11 PM", () => {
    expect(workingMinutesBetween(at(18, 0), at(19, 0), isWorkday, SHIFTS.slice(0, 2))).toBe(17 * H);
  });

  it("an overnight shift belongs to the day it starts, and runs into the next", () => {
    // Three shifts cover the whole day; Tuesday night's shift runs to 9 AM Wednesday.
    expect(workingMinutesBetween(at(18, 0), at(19, 0), isWorkday, SHIFTS)).toBe(DAY);
    // Friday 20's overnight shift runs into Saturday 21 even though Saturday isn't a workday…
    expect(workingMinutesBetween(at(21, 0), at(22, 0), isWorkday, SHIFTS)).toBe(9 * H);
    // …and nothing starts on Saturday.
    expect(workingMinutesBetween(at(21, 9), at(22, 0), isWorkday, SHIFTS)).toBe(0);
  });

  it("a non-working day in SAP's calendar gives nothing", () => {
    // Thanksgiving, one shift: only Wednesday's and Friday's day shifts.
    expect(workingMinutesBetween(at(25, 0), at(28, 0), isWorkday, SHIFTS.slice(0, 1))).toBe(18 * H);
  });

  it("can't tell when a day it needs isn't in the calendar", () => {
    expect(workingMinutesBetween(at(29, 0), at(31, 12), isWorkday, SHIFTS)).toBeNull();
  });
});

// ---------------------------------------------------------------------------

let id = 1;
function row(over: Partial<ShopFloorScheduleRow>): ShopFloorScheduleRow {
  const n = id++;
  return {
    ORDER_OP_KEY: `K${n}`,
    ORDER_NO: "1000",
    OPERATION: "0010",
    WORK_CENTER: "WC1",
    SAP_QUEUE_SEQ: 1,
    IS_NO_STD_TIME: 0,
    ORDER_DUE_DATE: "2026-11-20T00:00:00Z",
    SCHED_START: "2026-11-30T06:00:00Z", // not behind
    ...over,
  };
}

const settings = (shiftsPerDay: number | null): WorkCenterCleanupSetting[] => [
  {
    id: 1,
    workCenter: "DEFAULT",
    cleanupOn: true,
    closeAfterHours: 16,
    shiftsPerDay,
    shiftTimes: serializeShiftTimes(BUILT_IN_SHIFT_TIMES),
    note: "",
  },
];

function ctxFor(rows: ShopFloorScheduleRow[], now: Date, shiftsPerDay: number | null = 1) {
  const ops = rows.map(toShopFloorOp);
  const ctx = buildAtRiskContext({ calendar: calendar() as WorkdayCalendar, settings: settings(shiftsPerDay), workLeft: orderWorkLeft(ops), now });
  return { ops, ctx };
}

// Wed 18 Nov 2026, 10:00 AM plant time. Due Fri 20: one shift leaves
// 5 h today + 9 h Thu + 9 h Fri = 23 h.
const NOW = new Date("2026-11-18T10:00:00-05:00");

describe("at risk", () => {
  it("the order's work from this op on is more than the time left: at risk, with the figures", () => {
    const { ops, ctx } = ctxFor(
      [
        row({ ORDER_NO: "1", OPERATION: "0010", STD_MIN_REMAINING: 20 * H }),
        row({ ORDER_NO: "1", OPERATION: "0020", WORK_CENTER: "WC2", STD_MIN_REMAINING: 4 * H }),
      ],
      NOW,
    );
    const t = jobTiming(ops[0], NOW, undefined, ctx);
    expect(t).toMatchObject({ kind: "atRisk", days: 0 });
    expect(t?.risk).toEqual({ needMinutes: 24 * H, haveMinutes: 23 * H, dueDate: "2026-11-20", shiftsPerDay: 1 });
    // The later op alone fits in its own time: not at risk.
    expect(jobTiming(ops[1], NOW, undefined, ctx)).toBeNull();
  });

  it("exactly enough time is not at risk", () => {
    const { ops, ctx } = ctxFor([row({ STD_MIN_REMAINING: 23 * H })], NOW);
    expect(jobTiming(ops[0], NOW, undefined, ctx)).toBeNull();
  });

  it("more shifts a day, more time — the work center's own setting, else the DEFAULT row's", () => {
    const rows = [row({ STD_MIN_REMAINING: 30 * H })];
    expect(jobTiming(ctxFor(rows, NOW, 1).ops[0], NOW, undefined, ctxFor(rows, NOW, 1).ctx)?.kind).toBe("atRisk");
    const two = ctxFor(rows, NOW, 2);
    expect(jobTiming(two.ops[0], NOW, undefined, two.ctx)).toBeNull(); // 13 h + 17 + 17
  });

  it("due today is judged against the rest of today; past due is late, never at risk", () => {
    const today = ctxFor([row({ ORDER_DUE_DATE: "2026-11-18T00:00:00Z", STD_MIN_REMAINING: 6 * H })], NOW);
    expect(jobTiming(today.ops[0], NOW, undefined, today.ctx)?.kind).toBe("atRisk"); // 5 h left today
    const past = ctxFor([row({ ORDER_DUE_DATE: "2026-11-17T00:00:00Z", STD_MIN_REMAINING: 99 * H })], NOW);
    expect(jobTiming(past.ops[0], NOW, undefined, past.ctx)?.kind).toBe("late");
  });

  it("outranks behind — it predicts late", () => {
    const { ops, ctx } = ctxFor([row({ SCHED_START: "2026-11-17T06:00:00Z", STD_MIN_REMAINING: 40 * H })], NOW);
    expect(jobTiming(ops[0], NOW, undefined, ctx)?.kind).toBe("atRisk");
    expect(jobTiming(ops[0], NOW)?.kind).toBe("behind"); // no context: as before
  });

  it("is never flagged when it can't be judged", () => {
    const { ops, ctx } = ctxFor(
      [
        row({ ORDER_NO: "A", IS_NO_STD_TIME: 1, STD_MIN_REMAINING: null }), // no std time
        row({ ORDER_NO: "B", ORDER_DUE_DATE: null, STD_MIN_REMAINING: 99 * H }), // no due date
        row({ ORDER_NO: "C", ORDER_DUE_DATE: "2027-06-01T00:00:00Z", STD_MIN_REMAINING: 99_999 * H }), // past the calendar
        row({ ORDER_NO: "D", STD_MIN_REMAINING: 99 * H, SAP_QUEUE_SEQ: null }), // not queued
      ],
      NOW,
    );
    for (const op of ops) expect(jobTiming(op, NOW, undefined, ctx)?.kind).not.toBe("atRisk");
  });

  it("counts on its own, apart from late and behind", () => {
    const { ops, ctx } = ctxFor(
      [
        row({ ORDER_NO: "1", STD_MIN_REMAINING: 40 * H }),
        row({ ORDER_NO: "2", STD_MIN_REMAINING: H }),
        row({ ORDER_NO: "3", ORDER_DUE_DATE: "2026-11-01T00:00:00Z", STD_MIN_REMAINING: H }),
      ],
      NOW,
    );
    expect(countOps(ops, NOW, undefined, ctx)).toMatchObject({ queued: 3, late: 1, atRisk: 1, behind: 0 });
    expect(countOps(ops, NOW).atRisk).toBe(0);
  });
});

import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  atRiskDetail,
  countOps,
  jobTiming,
  orderWorkLeft,
  toShopFloorOp,
  type BoardClaim,
  type ShopFloorScheduleRow,
} from "./shopFloor";
import { BUILT_IN_SHIFT_TIMES, sapCapacityByWorkCenter, serializeShiftTimes } from "./shopFloorShifts";
import type { WorkCenterCleanupSetting } from "./shopFloorCleanup";
import { buildAtRiskContext, plantMinuteIndex, queueWaits, workingMinutesBetween, type WorkdayCalendar } from "./shopFloorRisk";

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

const settings = (shiftsPerDay: number | null, jobsAtOnce: number | null = null): WorkCenterCleanupSetting[] => [
  {
    id: 1,
    workCenter: "DEFAULT",
    cleanupOn: true,
    closeAfterHours: 16,
    shiftsPerDay,
    shiftTimes: serializeShiftTimes(BUILT_IN_SHIFT_TIMES),
    jobsAtOnce,
    note: "",
  },
];

function ctxFor(
  rows: ShopFloorScheduleRow[],
  now: Date,
  shiftsPerDay: number | null = 1,
  queue?: { jobsAtOnce?: number | null; claims?: BoardClaim[] },
) {
  const ops = rows.map(toShopFloorOp);
  const ctx = buildAtRiskContext({
    calendar: calendar() as WorkdayCalendar,
    settings: settings(shiftsPerDay, queue?.jobsAtOnce ?? null),
    workLeft: orderWorkLeft(ops),
    now,
    queue: queue ? { ops, claims: queue.claims ?? [] } : null,
  });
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
    expect(t?.risk).toEqual({
      needMinutes: 24 * H,
      waitMinutes: 0,
      jobsAhead: 0,
      jobsAtOnce: 1,
      haveMinutes: 23 * H,
      dueDate: "2026-11-20",
      hoursText: "1 shift a day",
    });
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

// ---------------------------------------------------------------------------
// The queue in front of a job (Tim, 2026-11-19): a whole order is one person,
// so jobs at once doesn't make a job faster — it decides how fast the jobs
// ahead of it clear.

const claim = (key: string, startedAt: Date): BoardClaim => ({
  orderOpKey: key,
  orderNo: "",
  operation: "",
  workCenter: "WC1",
  badgeId: "900101",
  employeeName: "M. Example",
  startedAt,
});

describe("queueWaits", () => {
  const none = () => 0;

  it("one at a time: each job waits for every job ahead of it", () => {
    const ops = [
      row({ ORDER_OP_KEY: "A", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 60 }),
      row({ ORDER_OP_KEY: "B", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 30 }),
      row({ ORDER_OP_KEY: "C", SAP_QUEUE_SEQ: 3, STD_MIN_REMAINING: 90 }),
    ].map(toShopFloorOp);
    const w = queueWaits(ops, [], settings(1), none);
    expect(w.get("A")).toEqual({ minutes: 0, ahead: 0, jobsAtOnce: 1 });
    expect(w.get("B")).toEqual({ minutes: 60, ahead: 1, jobsAtOnce: 1 });
    expect(w.get("C")).toEqual({ minutes: 90, ahead: 2, jobsAtOnce: 1 });
  });

  it("several at once: a job takes the first place free; fewer jobs than places means no wait", () => {
    const ops = [
      row({ ORDER_OP_KEY: "A", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 60 }),
      row({ ORDER_OP_KEY: "B", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 30 }),
      row({ ORDER_OP_KEY: "C", SAP_QUEUE_SEQ: 3, STD_MIN_REMAINING: 90 }),
      row({ ORDER_OP_KEY: "D", SAP_QUEUE_SEQ: 4, STD_MIN_REMAINING: 10 }),
    ].map(toShopFloorOp);
    const w = queueWaits(ops, [], settings(1, 2), none);
    expect([...w].map(([k, v]) => [k, v.minutes])).toEqual([
      ["A", 0],
      ["B", 0],
      ["C", 30], // B's place frees first
      ["D", 60], // then A's
    ]);
    expect(queueWaits(ops, [], settings(1, 5), none).get("D")?.minutes).toBe(0);
  });

  it("follows SAP's queue order, not the order the rows came in", () => {
    const ops = [
      row({ ORDER_OP_KEY: "LATER", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 30 }),
      row({ ORDER_OP_KEY: "FIRST", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 45 }),
    ].map(toShopFloorOp);
    expect(queueWaits(ops, [], settings(1), none).get("LATER")?.minutes).toBe(45);
  });

  it("a running job takes a place for the standard time it has left, less the time worked since it started", () => {
    const ops = [
      row({ ORDER_OP_KEY: "RUN", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 120 }),
      row({ ORDER_OP_KEY: "Q", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 30 }),
    ].map(toShopFloorOp);
    const started = new Date("2026-11-18T09:00:00-05:00");
    const w = queueWaits(ops, [claim("RUN", started)], settings(1), (s) => (s === started ? 50 : 0));
    expect(w.has("RUN")).toBe(false);
    expect(w.get("Q")).toEqual({ minutes: 70, ahead: 1, jobsAtOnce: 1 });
    // Over its standard time: it holds the place, but adds nothing.
    expect(queueWaits(ops, [claim("RUN", started)], settings(1), () => 500).get("Q")?.minutes).toBe(0);
  });

  it("only running and queued jobs count — not Started in SAP, waiting, missing parts, old or other work centers", () => {
    const ops = [
      row({ ORDER_OP_KEY: "SAP", SAP_QUEUE_SEQ: 1, IS_PARTIALLY_CONFIRMED: 1, STD_MIN_REMAINING: 600 }),
      row({ ORDER_OP_KEY: "WAIT", SAP_QUEUE_SEQ: 2, IS_WAITING_ON_PREV_OP: 1, STD_MIN_REMAINING: 600 }),
      row({ ORDER_OP_KEY: "PARTS", SAP_QUEUE_SEQ: 3, IS_MISSING_PARTS: 1, STD_MIN_REMAINING: 600 }),
      row({ ORDER_OP_KEY: "OLD", SAP_QUEUE_SEQ: 4, IS_STALE: 1, STD_MIN_REMAINING: 600 }),
      row({ ORDER_OP_KEY: "ELSE", SAP_QUEUE_SEQ: 5, WORK_CENTER: "WC2", STD_MIN_REMAINING: 600 }),
      row({ ORDER_OP_KEY: "NOSTD", SAP_QUEUE_SEQ: 6, IS_NO_STD_TIME: 1, STD_MIN_REMAINING: null }),
      row({ ORDER_OP_KEY: "ME", SAP_QUEUE_SEQ: 7, STD_MIN_REMAINING: 10 }),
    ].map(toShopFloorOp);
    // NOSTD is ahead but takes no time — the least it waits.
    expect(queueWaits(ops, [], settings(1), none).get("ME")).toEqual({ minutes: 0, ahead: 1, jobsAtOnce: 1 });
  });

  it("each work center's own jobs at once, else the DEFAULT row's", () => {
    const own: WorkCenterCleanupSetting = { ...settings(1)[0], id: 2, workCenter: "WC2", jobsAtOnce: 3 };
    const ops = [
      row({ ORDER_OP_KEY: "X", WORK_CENTER: "WC2", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 60 }),
      row({ ORDER_OP_KEY: "Y", WORK_CENTER: "WC1", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 60 }),
    ].map(toShopFloorOp);
    const w = queueWaits(ops, [], [...settings(1, 2), own], none);
    expect(w.get("X")?.jobsAtOnce).toBe(3);
    expect(w.get("Y")?.jobsAtOnce).toBe(2);
  });
});

describe("at risk, with the queue ahead", () => {
  // Due Fri 20, one shift: 23 h left. This job needs 10 h; 15 h is queued ahead.
  const rows = () => [
    row({ ORDER_NO: "AHEAD1", ORDER_OP_KEY: "AHEAD1", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 8 * H }),
    row({ ORDER_NO: "AHEAD2", ORDER_OP_KEY: "AHEAD2", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 7 * H }),
    row({ ORDER_NO: "ME", ORDER_OP_KEY: "ME", SAP_QUEUE_SEQ: 3, STD_MIN_REMAINING: 10 * H }),
  ];
  const me = (ops: ReturnType<typeof ctxFor>["ops"]) => ops.find((o) => o.key === "ME")!;

  it("fits on its own, but not behind the jobs ahead of it one at a time", () => {
    const alone = ctxFor(rows(), NOW);
    expect(jobTiming(me(alone.ops), NOW, undefined, alone.ctx)).toBeNull();

    const queued = ctxFor(rows(), NOW, 1, {});
    const t = jobTiming(me(queued.ops), NOW, undefined, queued.ctx);
    expect(t?.kind).toBe("atRisk");
    expect(t?.risk).toMatchObject({ needMinutes: 10 * H, waitMinutes: 15 * H, jobsAhead: 2, jobsAtOnce: 1, haveMinutes: 23 * H });
    expect(atRiskDetail(t!.risk!)).toBe(
      "Order needs 10 h of work · about 15 h of work ahead of it here (2 jobs, one at a time) · 23 h of working time left before it's due Fri, Nov 20 (1 shift a day)",
    );
  });

  it("two at once clears the queue in time", () => {
    const two = ctxFor(rows(), NOW, 1, { jobsAtOnce: 2 });
    expect(jobTiming(me(two.ops), NOW, undefined, two.ctx)).toBeNull(); // starts after 7 h, needs 10: 17 ≤ 23
  });

  it("a job running here counts against the queue", () => {
    const started = new Date("2026-11-18T09:00:00-05:00"); // an hour of today's shift worked
    const ops = [row({ ORDER_NO: "RUN", ORDER_OP_KEY: "RUN", SAP_QUEUE_SEQ: 0, STD_MIN_REMAINING: 15 * H }), ...rows().slice(2)];
    const { ops: built, ctx } = ctxFor(ops, NOW, 1, { claims: [claim("RUN", started)] });
    const t = jobTiming(me(built), NOW, new Set(["RUN"]), ctx);
    expect(t?.risk).toMatchObject({ waitMinutes: 14 * H, jobsAhead: 1 }); // 14 + 10 > 23
  });
});

// ---------------------------------------------------------------------------
// SAP's shift per work center (wc_capacity, 2026-12-01)

describe("at risk on SAP's shift for the work center", () => {
  // SAP: WC1 works 06:00–15:30 with 50 min of breaks (520 of 570 min), 2 people.
  const capacity = sapCapacityByWorkCenter([
    { WORK_CENTER: "WC1", IS_LABOR_CAPACITY: 1, HAS_SHIFT_TIMES: 1, SHIFT_START_MIN: 360, SHIFT_END_MIN: 930, IS_24H: 0, BREAK_MIN: 50, WORK_MIN_PER_DAY: 520, NUM_CAPACITIES: 2 },
  ]);
  const ratio = 520 / 570;

  function sapCtx(rows: ShopFloorScheduleRow[], own: Partial<WorkCenterCleanupSetting> | null = null, withQueue = false) {
    const ops = rows.map(toShopFloorOp);
    const s = settings(3); // the DEFAULT row says 3 shifts — SAP's shift must win over it
    if (own) s.push({ id: 2, workCenter: "WC1", cleanupOn: true, closeAfterHours: null, shiftsPerDay: null, shiftTimes: "", jobsAtOnce: null, note: "", ...own });
    const ctx = buildAtRiskContext({
      calendar: calendar() as WorkdayCalendar,
      settings: s,
      capacity,
      workLeft: orderWorkLeft(ops),
      now: NOW,
      queue: withQueue ? { ops, claims: [] } : null,
    });
    return { ops, ctx };
  }

  it("breaks come off pro rata", () => {
    const cal = calendar();
    const byIndex = new Map([...cal].map(([k, v]) => [Math.round(Date.parse(`${k}T00:00:00Z`) / 86_400_000), v]));
    const window = capacity.get("WC1")!.shift!.window;
    // Wed 10:00 → end of Thu: 5.5 h + 9.5 h of window.
    expect(workingMinutesBetween(at(18, 10), at(20, 0), (d) => byIndex.get(d), [window], ratio)).toBeCloseTo(15 * H * ratio, 6);
  });

  it("judges on SAP's shift, not the DEFAULT row's three, and says so", () => {
    // Due Fri 20: 5.5 + 9.5 + 9.5 = 24.5 h of window, 22.35 h of work. Three plant shifts would give 62 h.
    const { ops, ctx } = sapCtx([row({ STD_MIN_REMAINING: 23 * H })]);
    const t = jobTiming(ops[0], NOW, undefined, ctx);
    expect(t?.kind).toBe("atRisk");
    expect(t?.risk?.haveMinutes).toBeCloseTo(24.5 * H * ratio, 6);
    expect(t?.risk?.hoursText).toBe("SAP shift 6:00 AM – 3:30 PM, 50 min breaks");
    expect(t?.risk?.jobsAtOnce).toBe(2); // SAP's people
  });

  it("a work center's own shifts a day win over SAP's shift", () => {
    const { ops, ctx } = sapCtx([row({ STD_MIN_REMAINING: 23 * H })], { shiftsPerDay: 3 });
    expect(jobTiming(ops[0], NOW, undefined, ctx)).toBeNull();
  });

  it("SAP's people clear the queue ahead, unless the work center sets its own jobs at once", () => {
    const rows = () => [
      row({ ORDER_NO: "A1", ORDER_OP_KEY: "A1", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 10 * H }),
      row({ ORDER_NO: "A2", ORDER_OP_KEY: "A2", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 10 * H }),
      row({ ORDER_NO: "ME", ORDER_OP_KEY: "ME", SAP_QUEUE_SEQ: 3, STD_MIN_REMAINING: 3 * H }),
    ];
    const two = sapCtx(rows(), null, true);
    const me2 = two.ops.find((o) => o.key === "ME")!;
    expect(jobTiming(me2, NOW, undefined, two.ctx)).toBeNull(); // waits 10 h, needs 3: 13 ≤ 22.35; one at a time it waits 20: 23 > 22.35
    const one = sapCtx(rows(), { jobsAtOnce: 1 }, true);
    const me1 = one.ops.find((o) => o.key === "ME")!;
    expect(jobTiming(me1, NOW, undefined, one.ctx)?.risk).toMatchObject({ waitMinutes: 20 * H, jobsAtOnce: 1 });
  });
});
describe("queueWaits — M orders", () => {
  it("an M order holds a queue number but no place: the jobs behind it don't wait for it", () => {
    const ops = [
      row({ ORDER_OP_KEY: "M", SAP_QUEUE_SEQ: 1, STD_MIN_REMAINING: 600, IS_PRIORITY_M: 1 }),
      row({ ORDER_OP_KEY: "B", SAP_QUEUE_SEQ: 2, STD_MIN_REMAINING: 30 }),
    ].map(toShopFloorOp);
    const w = queueWaits(ops, [], settings(1), () => 0);
    expect(w.has("M")).toBe(false);
    expect(w.get("B")).toEqual({ minutes: 0, ahead: 0, jobsAtOnce: 1 });
  });
});

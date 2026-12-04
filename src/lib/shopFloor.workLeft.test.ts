import { describe, expect, it } from "vitest";
import {
  formatWorkMinutes,
  orderWorkLeft,
  toShopFloorOp,
  type ShopFloorOp,
  type ShopFloorScheduleRow,
} from "./shopFloor";

// Standard time left (Fabric, 2026-11-18): an op with no standard time carries
// NULL minutes and IS_NO_STD_TIME = 1, and must read as "No std time", never
// as no work. An order's work left is this op plus its later open ops (Tim,
// 2026-11-18). All values invented.

let n = 0;
function op(over: Partial<ShopFloorScheduleRow> = {}): ShopFloorOp {
  n++;
  return toShopFloorOp(
    {
      ORDER_OP_KEY: `k${n}`,
      ORDER_NO: "1000001",
      OPERATION: "0010",
      WORK_CENTER: "90100001",
      STD_MIN_REMAINING: 60,
      IS_NO_STD_TIME: 0,
      IS_NON_WORK: 0,
      IS_QTY_COMPLETE: 0,
      IS_STALE: 0,
      ...over,
    },
    n,
  );
}

describe("toShopFloorOp — standard time", () => {
  it("reads the minutes left and whether there's a standard time", () => {
    const o = op({ STD_MIN_REMAINING: 86.4, IS_REPAIR_ORDER: 1 });
    expect(o.stdMinRemaining).toBe(86.4);
    expect(o.noStdTime).toBe(false);
    expect(o.repairOrder).toBe(true);
  });

  it("a NULL is no standard time, never zero minutes", () => {
    const o = op({ STD_MIN_REMAINING: null, IS_NO_STD_TIME: 1 });
    expect(o.stdMinRemaining).toBeNull();
    expect(o.noStdTime).toBe(true);
  });

  it("either signal is enough: the flag, or a NULL before the flag was loaded", () => {
    // Fabric briefly had the column with NULL flags (2026-11-18): the NULL minutes still say it.
    expect(op({ STD_MIN_REMAINING: null, IS_NO_STD_TIME: null }).noStdTime).toBe(true);
    // A flag with minutes left over is still no standard time, and the minutes aren't used.
    const flagged = op({ STD_MIN_REMAINING: 30, IS_NO_STD_TIME: 1 });
    expect(flagged.noStdTime).toBe(true);
    expect(flagged.stdMinRemaining).toBeNull();
  });

  it("a real 0 (nothing left to make) is minutes, not 'no std time'", () => {
    const o = op({ STD_MIN_REMAINING: 0 });
    expect(o.noStdTime).toBe(false);
    expect(o.stdMinRemaining).toBe(0);
  });
});

describe("orderWorkLeft", () => {
  it("adds this op and every LATER op on the order, whatever work center", () => {
    const a = op({ ORDER_NO: "A", OPERATION: "0010", STD_MIN_REMAINING: 60, WORK_CENTER: "1" });
    const b = op({ ORDER_NO: "A", OPERATION: "0020", STD_MIN_REMAINING: 30, WORK_CENTER: "2" });
    const c = op({ ORDER_NO: "A", OPERATION: "0030", STD_MIN_REMAINING: 15, WORK_CENTER: "3" });
    const other = op({ ORDER_NO: "B", OPERATION: "0010", STD_MIN_REMAINING: 999 });
    // Given out of order on purpose: op number decides, not position.
    const left = orderWorkLeft([c, other, a, b]);

    expect(left.get(a.key)).toEqual({ minutes: 105, ops: 3, unknownOps: 0 });
    expect(left.get(b.key)).toEqual({ minutes: 45, ops: 2, unknownOps: 0 });
    expect(left.get(c.key)).toEqual({ minutes: 15, ops: 1, unknownOps: 0 });
    expect(left.get(other.key)).toEqual({ minutes: 999, ops: 1, unknownOps: 0 });
  });

  it("a later op with no standard time adds nothing, and is counted as unknown", () => {
    const a = op({ ORDER_NO: "A", OPERATION: "0010", STD_MIN_REMAINING: 60 });
    const pick = op({ ORDER_NO: "A", OPERATION: "0020", STD_MIN_REMAINING: null, IS_NO_STD_TIME: 1 });
    const c = op({ ORDER_NO: "A", OPERATION: "0030", STD_MIN_REMAINING: 15 });
    const left = orderWorkLeft([a, pick, c]);

    expect(left.get(a.key)).toEqual({ minutes: 75, ops: 3, unknownOps: 1 });
    // THIS op has no standard time: no total for it.
    expect(left.get(pick.key)).toEqual({ minutes: null, ops: 2, unknownOps: 0 });
    expect(left.get(c.key)).toEqual({ minutes: 15, ops: 1, unknownOps: 0 });
  });

  it("leaves out ops that aren't open work: non-work steps, finished quantities and old ops", () => {
    const a = op({ ORDER_NO: "A", OPERATION: "0010", STD_MIN_REMAINING: 60 });
    const consume = op({ ORDER_NO: "A", OPERATION: "0090", STD_MIN_REMAINING: 500, IS_NON_WORK: 1 });
    const done = op({ ORDER_NO: "A", OPERATION: "0040", STD_MIN_REMAINING: 500, IS_QTY_COMPLETE: 1 });
    const old = op({ ORDER_NO: "A", OPERATION: "0050", STD_MIN_REMAINING: 500, IS_STALE: 1 });
    const left = orderWorkLeft([a, consume, done, old]);

    expect(left.get(a.key)).toEqual({ minutes: 60, ops: 1, unknownOps: 0 });
    expect(left.has(consume.key)).toBe(false);
    expect(left.has(done.key)).toBe(false);
    expect(left.has(old.key)).toBe(false);
  });

  it("compares operation numbers as numbers, so op 0100 comes after 0090", () => {
    const early = op({ ORDER_NO: "A", OPERATION: "0090", STD_MIN_REMAINING: 10 });
    const late = op({ ORDER_NO: "A", OPERATION: "0100", STD_MIN_REMAINING: 20 });
    expect(orderWorkLeft([late, early]).get(early.key)?.minutes).toBe(30);
  });
});

describe("formatWorkMinutes", () => {
  it("reads as minutes, then hours and minutes, then whole hours", () => {
    expect(formatWorkMinutes(0)).toBe("0 min");
    expect(formatWorkMinutes(45)).toBe("45 min");
    expect(formatWorkMinutes(60)).toBe("1 h");
    expect(formatWorkMinutes(200)).toBe("3 h 20 min");
    expect(formatWorkMinutes(3_120)).toBe("52 h");
  });

  it("rounds UP, so it never shows less work than there is", () => {
    expect(formatWorkMinutes(86.4)).toBe("1 h 27 min");
    expect(formatWorkMinutes(0.2)).toBe("1 min");
    expect(formatWorkMinutes(601)).toBe("11 h");
  });
});

import { describe, expect, it } from "vitest";
import {
  addDays,
  earnedUnknown,
  firstPassYield,
  formatEarnedHours,
  formatPercent,
  recentWorkdays,
  SHOP_FLOOR_CONFIRMATION_FIELDS,
  summarizeConfirmations,
  toShopFloorConfirmation,
  weekStart,
  workCenterPerformance,
  type ShopFloorConfirmationRow,
} from "./shopFloorPerformance";

// The Performance tab's figures from SAP confirmations. Values invented.

let n = 1;
const row = (over: Partial<ShopFloorConfirmationRow>): ShopFloorConfirmationRow => ({
  CONF_NO: String(n++),
  CONF_COUNTER: "00000001",
  ORDER_OP_KEY: "K1",
  WORK_CENTER: "WC1",
  YIELD_QTY: 10,
  SCRAP_QTY: 0,
  REWORK_QTY: 0,
  IS_FINAL: 1,
  POSTING_DATE: "2026-12-01T00:00:00Z",
  ENTERED_AT: "2026-12-01T07:15:00Z",
  EARNED_MIN: 60,
  IS_NO_STD_TIME: 0,
  ...over,
});
const conf = (over: Partial<ShopFloorConfirmationRow>) => toShopFloorConfirmation(row(over));

describe("reading a confirmation", () => {
  it("never asks for the personnel number", () => {
    expect(SHOP_FLOOR_CONFIRMATION_FIELDS).not.toContain("PERNR");
  });

  it("reads ENTERED_AT as plant time and POSTING_DATE as a plain day", () => {
    const c = conf({});
    expect(c.postingDate).toBe("2026-12-01");
    // 7:15 AM in Girard (EST) is 12:15 UTC, whatever the stray Z says.
    expect(c.enteredAt?.toISOString()).toBe("2026-12-01T12:15:00.000Z");
  });

  it("a blank or negative quantity is none; no standard is null earned time", () => {
    const c = conf({ YIELD_QTY: null, SCRAP_QTY: -2, EARNED_MIN: null, IS_NO_STD_TIME: 1 });
    expect([c.good, c.scrap, c.earnedMinutes, c.noStdTime]).toEqual([0, 0, null, true]);
  });
});

describe("summing confirmations", () => {
  it("good, scrap, first-pass yield, earned minutes and the last entry", () => {
    const s = summarizeConfirmations([
      conf({ YIELD_QTY: 18, SCRAP_QTY: 2, EARNED_MIN: 90, ENTERED_AT: "2026-12-01T09:40:00Z" }),
      conf({ YIELD_QTY: 5, EARNED_MIN: null, IS_NO_STD_TIME: 1, ENTERED_AT: "2026-12-01T08:00:00Z" }),
    ]);
    expect(s).toMatchObject({ confirmations: 2, good: 23, scrap: 2, earnedMinutes: 90, noStdTime: 1 });
    expect(s.fpyPercent).toBeCloseTo((23 / 25) * 100, 9);
    expect(s.lastEnteredAt?.toISOString()).toBe("2026-12-01T14:40:00.000Z");
  });

  it("nothing confirmed has no yield, not 0% or 100%", () => {
    expect(firstPassYield(0, 0, 0)).toBeNull();
    expect(summarizeConfirmations([]).fpyPercent).toBeNull();
  });

  it("earned hours are unknown only when EVERY confirmation lacks a standard", () => {
    expect(earnedUnknown(summarizeConfirmations([conf({ EARNED_MIN: null, IS_NO_STD_TIME: 1 })]))).toBe(true);
    expect(earnedUnknown(summarizeConfirmations([conf({ EARNED_MIN: null, IS_NO_STD_TIME: 1 }), conf({})]))).toBe(false);
    expect(earnedUnknown(summarizeConfirmations([]))).toBe(false);
  });
});

describe("days", () => {
  it("the week starts on Monday", () => {
    expect(weekStart("2026-12-01")).toBe("2026-11-30"); // Tue → Mon
    expect(weekStart("2026-11-30")).toBe("2026-11-30"); // Mon
    expect(weekStart("2026-12-06")).toBe("2026-11-30"); // Sun → the Monday before
    expect(addDays("2026-12-01", -2)).toBe("2026-11-29");
  });

  it("recent working days: SAP's calendar where it says, else Monday to Friday", () => {
    expect(recentWorkdays("2026-12-01", 3)).toEqual(["2026-11-26", "2026-11-27", "2026-11-30"]);
    const cal = new Map([
      ["2026-11-26", false], // Thanksgiving
      ["2026-11-27", true],
      ["2026-11-30", true],
      ["2026-11-25", true],
    ]);
    expect(recentWorkdays("2026-12-01", 3, cal)).toEqual(["2026-11-25", "2026-11-27", "2026-11-30"]);
  });
});

describe("a work center's performance", () => {
  const rows = [
    conf({ POSTING_DATE: "2026-12-01T00:00:00Z", YIELD_QTY: 4, EARNED_MIN: 40 }),
    conf({ POSTING_DATE: "2026-11-30T00:00:00Z", YIELD_QTY: 6, SCRAP_QTY: 1, EARNED_MIN: 120 }),
    conf({ POSTING_DATE: "2026-11-27T00:00:00Z", YIELD_QTY: 9, EARNED_MIN: 300 }), // last week
    conf({ POSTING_DATE: "2026-12-01T00:00:00Z", WORK_CENTER: "OTHER", YIELD_QTY: 99 }),
    conf({ POSTING_DATE: null, YIELD_QTY: 50 }),
  ];

  it("today, Monday to today, and by day — its own rows only", () => {
    const p = workCenterPerformance(rows, "WC1", "2026-12-01", null, 2);
    expect(p.today).toMatchObject({ good: 4, earnedMinutes: 40, confirmations: 1 });
    expect(p.week).toMatchObject({ good: 10, scrap: 1, earnedMinutes: 160, confirmations: 2 });
    expect(p.weekStart).toBe("2026-11-30");
    expect(p.byDay.map((d) => [d.day, d.earnedMinutes, d.isToday])).toEqual([
      ["2026-11-27", 300, false],
      ["2026-11-30", 120, false],
      ["2026-12-01", 40, true],
    ]);
  });
});

describe("formatting", () => {
  it("percent to one decimal, whole numbers bare", () => {
    expect([formatPercent(98.24), formatPercent(100), formatPercent(null)]).toEqual(["98.2%", "100%", "—"]);
  });

  it("earned hours to one decimal", () => {
    expect([formatEarnedHours(0), formatEarnedHours(90), formatEarnedHours(125)]).toEqual(["0 h", "1.5 h", "2.1 h"]);
  });
});

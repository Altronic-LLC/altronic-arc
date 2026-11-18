import { describe, expect, it } from "vitest";
import type { WorkCenterCleanupSetting } from "./shopFloorCleanup";
import { BUILT_IN_SHIFTS_PER_DAY, isShiftsPerDay, shiftsRuleFor, shiftsText } from "./shopFloorShifts";

// Shifts a day per work center (Tim, 2026-11-18) — on SFB Work Center
// Settings beside the automatic close. Values invented.

let id = 1;
const row = (workCenter: string, shiftsPerDay: number | null): WorkCenterCleanupSetting => ({
  id: id++,
  workCenter,
  cleanupOn: true,
  closeAfterHours: null,
  shiftsPerDay,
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

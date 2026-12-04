import { describe, expect, it } from "vitest";
import {
  claimOpenHours,
  claimsToClose,
  cleanupRuleFor,
  cleanupRuleText,
  closeAfterHoursProblem,
  hoursText,
  isClaimOverLimit,
  settingForWorkCenter,
  type WorkCenterCleanupSetting,
} from "./shopFloorCleanup";

const NOW = new Date("2026-11-12T15:00:00Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);

let id = 1;
const row = (workCenter: string, cleanupOn: boolean, closeAfterHours: number | null): WorkCenterCleanupSetting => ({
  id: id++,
  workCenter,
  cleanupOn,
  closeAfterHours,
  shiftsPerDay: null,
  shiftTimes: "",
  jobsAtOnce: null,
  note: "",
});

const SETTINGS = [
  row("DEFAULT", true, 16),
  row("90400001", false, 40), // long cures: never closed, amber after 40 h
  row("90200001", true, 24),
  row("90300001", true, null), // its own row, but the default's hours
];

describe("cleanupRuleFor", () => {
  it("a work center with its own row follows it; everyone else follows DEFAULT", () => {
    expect(cleanupRuleFor(SETTINGS, "90400001")).toEqual({ cleanupOn: false, closeAfterHours: 40, source: "workCenter" });
    expect(cleanupRuleFor(SETTINGS, "90200001")).toEqual({ cleanupOn: true, closeAfterHours: 24, source: "workCenter" });
    expect(cleanupRuleFor(SETTINGS, "44120001")).toEqual({ cleanupOn: true, closeAfterHours: 16, source: "default" });
  });

  it("a blank (or nonsense) limit borrows the default's — never 'close at once'", () => {
    expect(cleanupRuleFor(SETTINGS, "90300001").closeAfterHours).toBe(16);
    const odd = [row("DEFAULT", true, 12), row("1", true, 0), row("2", true, 9999)];
    expect(cleanupRuleFor(odd, "1").closeAfterHours).toBe(12);
    expect(cleanupRuleFor(odd, "2").closeAfterHours).toBe(12);
  });

  it("with no DEFAULT row, the built-in on / 16 h", () => {
    expect(cleanupRuleFor([], "44120001")).toEqual({ cleanupOn: true, closeAfterHours: 16, source: "builtIn" });
    expect(cleanupRuleFor([row("DEFAULT", false, null)], "x")).toEqual({
      cleanupOn: false,
      closeAfterHours: 16,
      source: "default",
    });
  });

  it("matches the trimmed number, and a work center can't be called DEFAULT", () => {
    expect(settingForWorkCenter([row(" 90200001 ", true, 24)], "90200001")?.closeAfterHours).toBe(24);
    expect(settingForWorkCenter(SETTINGS, "default")).toBeNull();
  });
});

describe("claimsToClose", () => {
  const claim = (workCenter: string, h: number | null) => ({ workCenter, startedAt: h === null ? null : hoursAgo(h) });

  it("closes only claims past their limit where the close is on", () => {
    const leftOver = claim("44120001", 17);
    const fresh = claim("44120001", 15.9);
    const longCure = claim("90400001", 100); // close is off
    const finalAssy = claim("90200001", 20); // 24 h limit
    const noStart = claim("44120001", null);
    expect(claimsToClose([leftOver, fresh, longCure, finalAssy, noStart], SETTINGS, NOW)).toEqual([leftOver]);
  });

  it("exactly at the limit counts as over", () => {
    expect(claimsToClose([claim("44120001", 16)], SETTINGS, NOW)).toHaveLength(1);
  });
});

describe("isClaimOverLimit / claimOpenHours", () => {
  it("marks a claim over its limit whether or not the close is on — the amber card", () => {
    const rule = cleanupRuleFor(SETTINGS, "90400001");
    expect(isClaimOverLimit({ workCenter: "90400001", startedAt: hoursAgo(41) }, rule, NOW)).toBe(true);
    expect(isClaimOverLimit({ workCenter: "90400001", startedAt: hoursAgo(39) }, rule, NOW)).toBe(false);
  });

  it("an unknown start is never over, and a start in the future reads as 0", () => {
    expect(claimOpenHours({ workCenter: "x", startedAt: null }, NOW)).toBeNull();
    expect(claimOpenHours({ workCenter: "x", startedAt: new Date(NOW.getTime() + 60_000) }, NOW)).toBe(0);
  });
});

describe("closeAfterHoursProblem", () => {
  it("whole hours from 1 to 720; blank only where the default fills in", () => {
    expect(closeAfterHoursProblem("16", { allowBlank: false })).toBeNull();
    expect(closeAfterHoursProblem(" ", { allowBlank: true })).toBeNull();
    expect(closeAfterHoursProblem("", { allowBlank: false })).toMatch(/Enter/);
    expect(closeAfterHoursProblem("1.5", { allowBlank: false })).toMatch(/Whole hours/);
    expect(closeAfterHoursProblem("0", { allowBlank: false })).toMatch(/Between 1 and 720/);
    expect(closeAfterHoursProblem("721", { allowBlank: false })).toMatch(/turn cleanup off/);
  });
});

describe("text", () => {
  it("hours under two days in hours, then days", () => {
    expect(hoursText(16.9)).toBe("16 h");
    expect(hoursText(47)).toBe("47 h");
    expect(hoursText(48)).toBe("2 d");
    expect(hoursText(52)).toBe("2 d 4 h");
  });

  it("says what a rule does", () => {
    expect(cleanupRuleText(cleanupRuleFor(SETTINGS, "44120001"))).toBe("Closes after 16 h");
    expect(cleanupRuleText(cleanupRuleFor(SETTINGS, "90400001"))).toBe("Not closed automatically (amber after 40 h)");
  });
});

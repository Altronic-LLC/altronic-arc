import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  fabricDateOnly,
  formatPlantTime,
  formatPlantWhen,
  plantDayKey,
  plantDaysBetween,
  plantLocalToInstant,
} from "./plantTime";

// Plant time must not depend on where the VIEWER is — that is the whole bug
// this file exists to prevent. So the suite runs with the browser in a zone
// that is NOT the plant's.
// No @types/node here — reach process.env the way agenda.test.ts does.
const env = (globalThis as unknown as {
  process: { env: Record<string, string | undefined> };
}).process.env;
const savedTz = env.TZ;
beforeEach(() => {
  env.TZ = "America/Chicago";
});
afterEach(() => {
  env.TZ = savedTz;
});

describe("plantLocalToInstant", () => {
  it("ignores the Z Fabric stamps on a plant-local time (EDT, UTC-4)", () => {
    // 14:36 in Girard on Oct 2 is 18:36 UTC — NOT 14:36 UTC.
    expect(plantLocalToInstant("2026-10-02T14:36:10Z")?.toISOString()).toBe("2026-10-02T18:36:10.000Z");
  });

  it("uses the winter offset after the clocks change (EST, UTC-5)", () => {
    expect(plantLocalToInstant("2026-11-12T06:05:00Z")?.toISOString()).toBe("2026-11-12T11:05:00.000Z");
  });

  it("reads a value with no offset or no seconds", () => {
    expect(plantLocalToInstant("2026-11-12 06:05")?.toISOString()).toBe("2026-11-12T11:05:00.000Z");
    expect(plantLocalToInstant("2026-11-12")?.toISOString()).toBe("2026-11-12T05:00:00.000Z");
  });

  it("is null for blank or unreadable", () => {
    expect(plantLocalToInstant(null)).toBeNull();
    expect(plantLocalToInstant("")).toBeNull();
    expect(plantLocalToInstant("soon")).toBeNull();
  });
});

describe("plant days", () => {
  it("names the plant's day, not the viewer's", () => {
    // 01:30 UTC on Nov 13 is still Nov 12 in Girard.
    expect(plantDayKey(new Date("2026-11-13T01:30:00Z"))).toBe("2026-11-12");
  });

  it("counts calendar days, not 24-hour blocks", () => {
    const lateEvening = new Date("2026-11-12T04:00:00Z"); // 11 PM Nov 11, plant
    const nextMorning = new Date("2026-11-12T12:00:00Z"); // 7 AM Nov 12, plant
    expect(plantDaysBetween(lateEvening, nextMorning)).toBe(1);
    expect(plantDaysBetween(nextMorning, nextMorning)).toBe(0);
  });

  it("keeps a date-only column's date (no zone shift)", () => {
    expect(fabricDateOnly("2026-10-21T00:00:00Z")).toBe("2026-10-21");
    expect(fabricDateOnly(null)).toBeNull();
  });
});

describe("formatting", () => {
  const now = new Date("2026-11-10T19:47:00Z"); // Tue 2:47 PM plant

  it("shows plant time", () => {
    expect(formatPlantTime(now)).toBe("2:47 PM");
  });

  it("says just the time today, the weekday this week, else the date", () => {
    expect(formatPlantWhen(new Date("2026-11-10T19:30:00Z"), now)).toBe("2:30 PM");
    expect(formatPlantWhen(new Date("2026-11-11T11:00:00Z"), now)).toBe("Wed 6:00 AM");
    expect(formatPlantWhen(new Date("2026-10-02T18:36:00Z"), now)).toBe("Oct 2, 2:36 PM");
  });
});

// =============================================================================
// Plant time — the Girard, Ohio clock (America/New_York).
//
// The shop floor schedule comes out of SAP as PLANT LOCAL wall-clock times
// with no offset. Fabric's API for GraphQL then stamps a `Z` on every
// datetime it returns (`"SCHED_START": "2026-10-02T14:36:10Z"`, checked live
// 2026-11-12), which makes a local time LOOK like UTC. Read it as UTC and
// every scheduled start is four or five hours out, so late jobs read on time.
//
// So a Fabric datetime marked plant-local goes through `plantLocalToInstant`,
// which ignores whatever offset was stamped on it. A column that really is
// UTC (`LAST_LOAD_UTC`, `LOADED_AT_UTC`) is parsed normally.
//
// Days ("is it late today, or four days late?") are PLANT days, whatever zone
// the viewer is in — a supervisor in Texas must see the same answer as the
// board on the floor.
// =============================================================================

export const PLANT_TIMEZONE = "America/New_York";

const ZONE_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: PLANT_TIMEZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

/** The wall-clock reading at the plant at a given instant. */
export function plantWallClock(instant: Date): WallClock {
  const parts = ZONE_PARTS.formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parseInt(parts.find((p) => p.type === type)?.value ?? "0", 10);
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    // h23 still reports midnight as 24 in some ICU builds.
    hour: read("hour") % 24,
    minute: read("minute"),
    second: read("second"),
  };
}

function offsetMs(instant: Date): number {
  const w = plantWallClock(instant);
  const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * A plant wall-clock reading → the instant it refers to. Applied twice, so a
 * time on a DST changeover day lands on the right side of the switch.
 */
export function plantWallClockToInstant(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
): Date {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute, second);
  const firstGuess = asUtc - offsetMs(new Date(asUtc));
  return new Date(asUtc - offsetMs(new Date(firstGuess)));
}

const LOCAL_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/;

/**
 * A Fabric datetime that is PLANT LOCAL → the real instant. Any offset or `Z`
 * on the string is ignored (see the header). Null for blank or unreadable.
 */
export function plantLocalToInstant(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const m = LOCAL_RE.exec(raw.trim());
  if (!m) return null;
  const [, y, mo, d, h = "0", mi = "0", s = "0"] = m;
  const out = plantWallClockToInstant(+y, +mo, +d, +h, +mi, +s);
  return Number.isNaN(out.getTime()) ? null : out;
}

/** A Fabric date-only value (`2026-10-21T00:00:00Z`) → `yyyy-mm-dd`, no shift. */
export function fabricDateOnly(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  return m ? m[1] : null;
}

/** The plant's calendar day at an instant, as `yyyy-mm-dd`. */
export function plantDayKey(instant: Date): string {
  const w = plantWallClock(instant);
  return `${w.year}-${String(w.month).padStart(2, "0")}-${String(w.day).padStart(2, "0")}`;
}

/** Whole plant days from `from` to `to` (calendar days, not 24-hour blocks). */
export function plantDaysBetween(from: Date, to: Date): number {
  const a = plantDayKey(from).split("-").map(Number);
  const b = plantDayKey(to).split("-").map(Number);
  return Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 86_400_000);
}

const TIME_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: PLANT_TIMEZONE,
  hour: "numeric",
  minute: "2-digit",
});
const WEEKDAY_FMT = new Intl.DateTimeFormat("en-US", { timeZone: PLANT_TIMEZONE, weekday: "short" });
const DATE_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: PLANT_TIMEZONE,
  weekday: "short",
  month: "short",
  day: "numeric",
});
const SHORT_DATE_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: PLANT_TIMEZONE,
  month: "short",
  day: "numeric",
});

/** "2:30 PM", plant time. */
export function formatPlantTime(instant: Date): string {
  return TIME_FMT.format(instant);
}

/** "Tue, Nov 10", plant time. */
export function formatPlantDate(instant: Date): string {
  return DATE_FMT.format(instant);
}

/**
 * A scheduled time relative to now, the way the board says it:
 * "2:30 PM" today, "Wed 6:00 AM" within the week either side, else "Oct 2, 2:36 PM".
 */
export function formatPlantWhen(instant: Date, now: Date): string {
  const days = plantDaysBetween(now, instant);
  const time = formatPlantTime(instant);
  if (days === 0) return time;
  if (Math.abs(days) < 7) return `${WEEKDAY_FMT.format(instant)} ${time}`;
  return `${SHORT_DATE_FMT.format(instant)}, ${time}`;
}

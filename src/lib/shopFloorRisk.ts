import { plantDayKey, plantWallClock } from "./plantTime";
import type { OrderWorkLeft, ShopFloorOp } from "./shopFloor";
import type { WorkCenterCleanupSetting } from "./shopFloorCleanup";
import { plantShiftTimes, shiftLengthMinutes, shiftsRuleFor, type ShiftTime } from "./shopFloorShifts";

// =============================================================================
// At risk (Tim, 2026-11-18/19): a queued job that isn't late yet, but whose
// ORDER has more standard work left than its work center has working time
// before the order is due.
//
//   need = the order's standard minutes from this op on — this op plus every
//          later open op, wherever they're done (orderWorkLeft). Queue time
//          at the other work centers isn't counted, so it is the least the
//          order needs.
//   have = working minutes from now to the END of the due date's plant day
//          (the order's basic finish — the date "late" uses; due today isn't
//          late, so today's shifts count), on THIS op's work center:
//            which days    SAP's factory calendar (shopfloor.workday_calendar)
//            how many      its shifts a day (own row → DEFAULT → 1)
//            which hours   the plant's shift times, shifts 1..N
//          Shifts overlap; time covered counts once — one job at a time.
//          An overnight shift belongs to the day it STARTS.
//
// at risk ⇔ need > have.
//
// It can't be judged — so is never flagged — when this op has no standard
// time, the order has no due date, or a day it needs isn't in the calendar.
//
// Pure, and cheap: everything below runs in plant WALL-CLOCK minutes (a day
// index × 1440 + minutes after midnight), with one time-zone conversion for
// `now`. A DST night is an hour off on an overnight shift, which doesn't move
// a flag. `have` is memoised per due date and shift pattern, because the
// overview asks for thousands of ops and a few hundred due dates.
// =============================================================================

const DAY_MINUTES = 24 * 60;
const MS_A_DAY = 86_400_000;

/** SAP's factory calendar: plant day (`yyyy-mm-dd`) → is it a working day. */
export type WorkdayCalendar = ReadonlyMap<string, boolean>;

export interface AtRisk {
  /** The order's standard minutes from this op on. */
  needMinutes: number;
  /** This work center's working minutes left before the order is due. */
  haveMinutes: number;
  /** The due date judged against, `yyyy-mm-dd`. */
  dueDate: string;
  shiftsPerDay: number;
}

export interface AtRiskContext {
  /** null when this op can't be judged, or isn't at risk. */
  check(op: ShopFloorOp): AtRisk | null;
}

function dayIndex(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MS_A_DAY);
}

/** Plant wall-clock minutes since the epoch's plant midnight. */
export function plantMinuteIndex(instant: Date): number {
  const w = plantWallClock(instant);
  return Math.round(Date.UTC(w.year, w.month - 1, w.day) / MS_A_DAY) * DAY_MINUTES + w.hour * 60 + w.minute;
}

/**
 * Working minutes on the given shifts between two wall-clock minute indexes,
 * or null when a day in between isn't in the calendar. Starts the day BEFORE
 * `from`, so an overnight shift that began yesterday counts its last hours.
 */
export function workingMinutesBetween(
  from: number,
  to: number,
  isWorkday: (dayIndex: number) => boolean | undefined,
  shifts: readonly ShiftTime[],
): number | null {
  if (to <= from) return 0;
  const intervals: [number, number][] = [];
  const lastDay = Math.floor((to - 1) / DAY_MINUTES);
  for (let d = Math.floor(from / DAY_MINUTES) - 1; d <= lastDay; d++) {
    const works = isWorkday(d);
    if (works === undefined) return null;
    if (!works) continue;
    for (const s of shifts) {
      const a = Math.max(d * DAY_MINUTES + s.start, from);
      const b = Math.min(d * DAY_MINUTES + s.start + shiftLengthMinutes(s), to);
      if (b > a) intervals.push([a, b]);
    }
  }
  intervals.sort((x, y) => x[0] - y[0]);
  let total = 0;
  let end = -Infinity;
  for (const [a, b] of intervals) {
    if (a >= end) {
      total += b - a;
      end = b;
    } else if (b > end) {
      total += b - end;
      end = b;
    }
  }
  return total;
}

/**
 * The context the screens pass to jobTiming. `workLeft` must cover whole
 * orders (the overview's schedule, or the kiosk's read of its orders), or
 * `need` is short.
 */
export function buildAtRiskContext({
  calendar,
  settings,
  workLeft,
  now,
}: {
  calendar: WorkdayCalendar;
  settings: WorkCenterCleanupSetting[];
  workLeft: ReadonlyMap<string, OrderWorkLeft>;
  now: Date;
}): AtRiskContext {
  const byIndex = new Map<number, boolean>();
  for (const [key, works] of calendar) byIndex.set(dayIndex(key), works);
  const isWorkday = (d: number) => byIndex.get(d);
  const nowIndex = plantMinuteIndex(now);
  const today = plantDayKey(now);
  const plantTimes = plantShiftTimes(settings).times;
  const haveMemo = new Map<string, number | null>();

  return {
    check(op) {
      const due = op.orderDueDate;
      if (!due || due < today) return null; // late is its own flag
      const need = workLeft.get(op.key)?.minutes ?? null;
      if (need === null || need <= 0) return null;
      const shiftsPerDay = shiftsRuleFor(settings, op.workCenter).shiftsPerDay;
      const memoKey = `${due}|${shiftsPerDay}`;
      let have = haveMemo.get(memoKey);
      if (have === undefined) {
        const deadline = (dayIndex(due) + 1) * DAY_MINUTES; // the end of the due date
        have = workingMinutesBetween(nowIndex, deadline, isWorkday, plantTimes.slice(0, shiftsPerDay));
        haveMemo.set(memoKey, have);
      }
      if (have === null || need <= have) return null;
      return { needMinutes: need, haveMinutes: have, dueDate: due, shiftsPerDay };
    },
  };
}

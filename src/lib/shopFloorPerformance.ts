import { fabricDateOnly, plantLocalToInstant } from "./plantTime";

// =============================================================================
// The kiosk's Performance tab (Tim, 2026-12-01) — what SAP's CONFIRMATIONS say
// a work center turned out. Fabric shopfloor.confirmation (GraphQL
// `confirmations`): one row per SAP confirmation since 2025, plant 4222,
// cancellations and reversals already removed, refreshed every 30 minutes.
//
// Work center level ONLY — no per-operator figures (HR review pending, handoff
// §3.4). PERNR is never read, so it can't leak onto a screen.
//
// What it can show today: good pieces, scrap, first-pass yield, and earned
// hours (good × the routing's labor standard) — today and this week, and by
// day. Efficiency, utilization, job performance and on-time % need time on
// the job (FOB / board claims), which isn't collected yet: those are shown as
// "after FOB data", never estimated.
//
// Three things the live data taught (checked 2026-12-01, a week, 1,924 rows):
//   - Rework is never filled in and scrap rarely (26 rows), so FPY is
//     good ÷ (good + scrap + rework) and usually reads 100%.
//   - POSTING_DATE is the day it counts for. ENTERED_AT is plant-local with a
//     stray Z, like the schedule's times. ACTUAL_START / ACTUAL_FINISH are the
//     entry time on most work centers, and ACTUAL_LABOR_MIN is SAP proposing
//     the standard back — neither is read.
//   - A few work centers confirm 1–3 days late, so "today" is "confirmed so
//     far", and the screen says so.
// =============================================================================

/** What ARC reads of a confirmations row — deliberately not PERNR. */
export interface ShopFloorConfirmationRow {
  CONF_NO?: string | null;
  CONF_COUNTER?: string | null;
  ORDER_OP_KEY?: string | null;
  WORK_CENTER?: string | null;
  YIELD_QTY?: number | null;
  SCRAP_QTY?: number | null;
  REWORK_QTY?: number | null;
  IS_FINAL?: number | null;
  POSTING_DATE?: string | null;
  ENTERED_AT?: string | null;
  EARNED_MIN?: number | null;
  IS_NO_STD_TIME?: number | null;
}

export const SHOP_FLOOR_CONFIRMATION_FIELDS = [
  "CONF_NO",
  "CONF_COUNTER",
  "ORDER_OP_KEY",
  "WORK_CENTER",
  "YIELD_QTY",
  "SCRAP_QTY",
  "REWORK_QTY",
  "IS_FINAL",
  "POSTING_DATE",
  "ENTERED_AT",
  "EARNED_MIN",
  "IS_NO_STD_TIME",
] as const;

export interface ShopFloorConfirmation {
  /** CONF_NO + CONF_COUNTER. */
  key: string;
  orderOpKey: string;
  workCenter: string;
  good: number;
  scrap: number;
  rework: number;
  isFinal: boolean;
  /** The plant day it counts for, `yyyy-mm-dd`; null = no posting date (left out of every figure). */
  postingDate: string | null;
  enteredAt: Date | null;
  /** good × labor standard; null when the op has no standard. */
  earnedMinutes: number | null;
  noStdTime: boolean;
}

function qty(n: unknown): number {
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;
}

export function toShopFloorConfirmation(r: ShopFloorConfirmationRow): ShopFloorConfirmation {
  const earned = typeof r.EARNED_MIN === "number" && Number.isFinite(r.EARNED_MIN) ? Math.max(0, r.EARNED_MIN) : null;
  return {
    key: `${(r.CONF_NO ?? "").trim()}-${(r.CONF_COUNTER ?? "").trim()}`,
    orderOpKey: (r.ORDER_OP_KEY ?? "").trim(),
    workCenter: (r.WORK_CENTER ?? "").trim(),
    good: qty(r.YIELD_QTY),
    scrap: qty(r.SCRAP_QTY),
    rework: qty(r.REWORK_QTY),
    isFinal: r.IS_FINAL === 1,
    postingDate: fabricDateOnly(r.POSTING_DATE),
    enteredAt: plantLocalToInstant(r.ENTERED_AT),
    earnedMinutes: earned,
    noStdTime: r.IS_NO_STD_TIME === 1,
  };
}

export interface ConfirmedFigures {
  confirmations: number;
  good: number;
  scrap: number;
  rework: number;
  /** good ÷ (good + scrap + rework) × 100; null when nothing was confirmed. */
  fpyPercent: number | null;
  earnedMinutes: number;
  /** Confirmations on an op with no labor standard — they add pieces, never earned time. */
  noStdTime: number;
  /** When the latest one was entered in SAP. */
  lastEnteredAt: Date | null;
}

export function firstPassYield(good: number, scrap: number, rework: number): number | null {
  const total = good + scrap + rework;
  return total > 0 ? (good / total) * 100 : null;
}

export function summarizeConfirmations(rows: readonly ShopFloorConfirmation[]): ConfirmedFigures {
  let good = 0;
  let scrap = 0;
  let rework = 0;
  let earned = 0;
  let noStd = 0;
  let last: Date | null = null;
  for (const c of rows) {
    good += c.good;
    scrap += c.scrap;
    rework += c.rework;
    if (c.earnedMinutes !== null && !c.noStdTime) earned += c.earnedMinutes;
    if (c.noStdTime || c.earnedMinutes === null) noStd++;
    if (c.enteredAt && (!last || c.enteredAt > last)) last = c.enteredAt;
  }
  return {
    confirmations: rows.length,
    good,
    scrap,
    rework,
    fpyPercent: firstPassYield(good, scrap, rework),
    earnedMinutes: earned,
    noStdTime: noStd,
    lastEnteredAt: last,
  };
}

const MS_A_DAY = 86_400_000;

function dayNumber(key: string): number {
  const [y, m, d] = key.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / MS_A_DAY);
}

function dayKey(n: number): string {
  return new Date(n * MS_A_DAY).toISOString().slice(0, 10);
}

/** A plant day `n` days from `key` (negative = before). */
export function addDays(key: string, n: number): string {
  return dayKey(dayNumber(key) + n);
}

/** The Monday of the plant week `key` is in. */
export function weekStart(key: string): string {
  const n = dayNumber(key);
  const weekday = new Date(n * MS_A_DAY).getUTCDay(); // 0 Sun … 6 Sat
  return dayKey(n - ((weekday + 6) % 7));
}

/** How many days back the screen reads: this week, and the chart's days before today. */
export const PERFORMANCE_DAYS_BACK = 14;

/**
 * The `count` working days before `today`, oldest first — SAP's factory
 * calendar where it says, else Monday to Friday. Never further back than
 * PERFORMANCE_DAYS_BACK, which is what was read.
 */
export function recentWorkdays(
  today: string,
  count: number,
  calendar?: ReadonlyMap<string, boolean> | null,
): string[] {
  const out: string[] = [];
  for (let back = 1; back <= PERFORMANCE_DAYS_BACK && out.length < count; back++) {
    const day = addDays(today, -back);
    const known = calendar?.get(day);
    const weekday = new Date(dayNumber(day) * MS_A_DAY).getUTCDay();
    if (known ?? (weekday !== 0 && weekday !== 6)) out.push(day);
  }
  return out.reverse();
}

export interface DayOutput {
  day: string;
  isToday: boolean;
  good: number;
  earnedMinutes: number;
  confirmations: number;
}

export interface WorkCenterPerformance {
  today: ConfirmedFigures;
  /** Monday to today. */
  week: ConfirmedFigures;
  weekStart: string;
  /** The recent working days, then today. */
  byDay: DayOutput[];
}

/** One work center's figures from its confirmations (only its own rows are counted). */
export function workCenterPerformance(
  confirmations: readonly ShopFloorConfirmation[],
  workCenter: string,
  today: string,
  calendar?: ReadonlyMap<string, boolean> | null,
  chartDays = 5,
): WorkCenterPerformance {
  const mine = confirmations.filter((c) => c.workCenter === workCenter && c.postingDate !== null);
  const monday = weekStart(today);
  const onDay = new Map<string, ShopFloorConfirmation[]>();
  for (const c of mine) {
    const list = onDay.get(c.postingDate as string);
    if (list) list.push(c);
    else onDay.set(c.postingDate as string, [c]);
  }
  const days = [...recentWorkdays(today, chartDays, calendar), today];
  return {
    today: summarizeConfirmations(onDay.get(today) ?? []),
    week: summarizeConfirmations(mine.filter((c) => (c.postingDate as string) >= monday && (c.postingDate as string) <= today)),
    weekStart: monday,
    byDay: days.map((day) => {
      const s = summarizeConfirmations(onDay.get(day) ?? []);
      return { day, isToday: day === today, good: s.good, earnedMinutes: s.earnedMinutes, confirmations: s.confirmations };
    }),
  };
}

/**
 * Earned hours can't be counted when every confirmation is on an op with no
 * labor standard — "0 h" would read as no work done.
 */
export function earnedUnknown(f: ConfirmedFigures): boolean {
  return f.confirmations > 0 && f.noStdTime === f.confirmations;
}

/** "98.2%", "100%", "—". */
export function formatPercent(p: number | null): string {
  if (p === null) return "—";
  const r = Math.round(p * 10) / 10;
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)}%`;
}

/** Earned hours, one decimal: "12.3 h", "0 h". */
export function formatEarnedHours(minutes: number): string {
  const h = Math.round((minutes / 60) * 10) / 10;
  return `${Number.isInteger(h) ? h.toFixed(0) : h.toFixed(1)} h`;
}

import { fabricDateOnly, plantDayKey, plantDaysBetween, plantLocalToInstant } from "./plantTime";
import type { SapActivity } from "./shopFloorSapActivity";
import type { AtRisk, AtRiskContext } from "./shopFloorRisk";

// =============================================================================
// Shop Floor Management — the board rules (pure).
//
// SAP's open operations come from Fabric (`shopfloor.schedule` in the
// Altronic_Business_IT warehouse, reloaded every 30 minutes). Fabric already
// worked out the SAP side — missing parts, milestones, the queue order
// (SAP_QUEUE_SEQ). What depends on the CLOCK and on who is working what is
// decided here, because it can't be stored: "late" changes every minute, and
// a job somebody starts at a kiosk is running long before SAP hears of it.
//
// The rules are the handoff's APP_CONTRACT §4. One copy, used by the overview,
// the work center page and (next) the kiosk boards, so they can't disagree.
//
// Operator claims don't exist yet (the SFB Claims list is still to be built),
// so every function takes an optional set of claimed ORDER_OP_KEYs. Until then
// "Running" means SAP has a partial confirmation on the operation.
// =============================================================================

/** The warehouse row, as Fabric's API for GraphQL hands it back. */
export interface ShopFloorScheduleRow {
  ORDER_OP_KEY: string;
  ORDER_NO?: string | null;
  OPERATION?: string | null;
  OPERATION_TEXT?: string | null;
  WORK_CENTER?: string | null;
  WORK_CENTER_NAME?: string | null;
  CONTROL_KEY?: string | null;
  MATERIAL_DISPLAY?: string | null;
  MATERIAL_DESC?: string | null;
  UOM?: string | null;
  OP_QTY?: number | null;
  OP_QTY_REMAINING?: number | null;
  SCHED_START?: string | null;
  SCHED_FINISH?: string | null;
  /** AFKO.GLTRS — the order's SCHEDULED finish, calculated by SAP from the routing. */
  ORDER_DUE_DATE?: string | null;
  /**
   * AFKO.GLTRP — the order's BASIC finish, set by planners: the date Ops
   * calls "due". Not in the warehouse yet; read when it is (api/shopFloor.ts
   * asks for it and falls back), and preferred over ORDER_DUE_DATE.
   */
  ORDER_BASIC_FINISH?: string | null;
  PROD_SUPERVISOR?: string | null;
  MRP_CONTROLLER?: string | null;
  /**
   * Standard LABOR minutes left on this op: OP_QTY_REMAINING x minutes per
   * piece (routing slot VGW03, setup excluded). NULL — never 0 — when the op
   * has no standard time (Fabric, 2026-11-18).
   */
  STD_MIN_REMAINING?: number | null;
  /** 1 = the routing gives this op no labor time (key SAP0, or 0 minutes). */
  IS_NO_STD_TIME?: number | null;
  /** 1 = a repair order (order type ZPR2). */
  IS_REPAIR_ORDER?: number | null;
  IS_MISSING_PARTS?: number | null;
  IS_PARTIALLY_CONFIRMED?: number | null;
  IS_STALE?: number | null;
  IS_NON_WORK?: number | null;
  IS_QTY_COMPLETE?: number | null;
  BLOCKS_NEXT?: number | null;
  WAITING_ON_OP?: string | null;
  IS_WAITING_ON_PREV_OP?: number | null;
  SAP_QUEUE_SEQ?: number | null;
  /**
   * SAP's order header priority (AFKO.APRIO), raw — order level, every op on
   * the order carries it (contract §3, 12-02). `1` hot, `M` missing parts
   * (planners' flag), `B` build request; `0` and `3` are in use with no known
   * meaning yet, so they're shown raw and nothing else.
   */
  ORDER_PRIORITY?: string | null;
  /** Code 1: "move to the top of the schedule". Already first in SAP_QUEUE_SEQ. */
  IS_HOT?: number | null;
  /** Code M: hidden on kiosks, shown to supervisors. Not the same as IS_MISSING_PARTS. */
  IS_PRIORITY_M?: number | null;
  /** Code B: a build request (the Manufacturing Engineer's page reads build_request_ops). */
  IS_BUILD_REQUEST?: number | null;
  /**
   * SAP's ORDER type (AUFK.AUART), order level (contract §3, 12-03): ZP01
   * production, ZPD1 prototype, ZPR2 repair, others as SAP has them. The kiosks show
   * only KIOSK order types (§4 rule 5). NOT the control key, which can also
   * read ZP01 — a different field.
   */
  ORDER_TYPE?: string | null;
}

/**
 * What the plant-wide overview reads for EVERY open operation (~11,000 rows).
 * Kept lean on purpose: the whole table in one go was 2.8 s with these.
 */
export const SHOP_FLOOR_OVERVIEW_FIELDS = [
  "ORDER_OP_KEY",
  "ORDER_NO",
  "OPERATION",
  "WORK_CENTER",
  "WORK_CENTER_NAME",
  "MATERIAL_DISPLAY",
  "SCHED_START",
  "ORDER_DUE_DATE",
  // Work left on every op, so an order's later ops can be added up wherever
  // they are (orderWorkLeft). Two small number columns on the whole table.
  "STD_MIN_REMAINING",
  "IS_NO_STD_TIME",
  "IS_MISSING_PARTS",
  "IS_PARTIALLY_CONFIRMED",
  "IS_STALE",
  "IS_NON_WORK",
  "IS_QTY_COMPLETE",
  "IS_WAITING_ON_PREV_OP",
  "WAITING_ON_OP",
  "SAP_QUEUE_SEQ",
  // Order priority (12-02) — the kiosk's M filter and the hot counts need it everywhere.
  "ORDER_PRIORITY",
  "IS_HOT",
  "IS_PRIORITY_M",
  "IS_BUILD_REQUEST",
  // Order type (12-03) — the kiosk shows ZP01 only, and Next up skips the rest.
  "ORDER_TYPE",
] as const;

/** Everything a work center's own page shows, read for that work center only. */
export const SHOP_FLOOR_DETAIL_FIELDS = [
  ...SHOP_FLOOR_OVERVIEW_FIELDS,
  "OPERATION_TEXT",
  "CONTROL_KEY",
  "MATERIAL_DESC",
  "UOM",
  "OP_QTY",
  "OP_QTY_REMAINING",
  "SCHED_FINISH",
  "PROD_SUPERVISOR",
  "MRP_CONTROLLER",
  "IS_REPAIR_ORDER",
  "BLOCKS_NEXT",
] as const;

export interface ShopFloorOp {
  /** Position in the read — a numeric tie-break for the sortable table only. */
  id: number;
  /** Opaque, stable key. Never parse it. */
  key: string;
  orderNo: string;
  operation: string;
  operationText: string;
  workCenter: string;
  workCenterName: string;
  controlKey: string;
  material: string;
  materialDesc: string;
  uom: string;
  opQty: number | null;
  qtyRemaining: number | null;
  /** Real instants — read from plant-local wall clock, never as UTC. */
  schedStart: Date | null;
  schedFinish: Date | null;
  /** `yyyy-mm-dd` — the order's basic finish (GLTRP) when Fabric has it, else its scheduled finish (GLTRS). */
  orderDueDate: string | null;
  prodSupervisor: string;
  mrpController: string;
  /** Standard labor minutes left on this op; null when it has no standard time. */
  stdMinRemaining: number | null;
  /**
   * The routing gives this op no labor time, so how long it takes is unknown —
   * never "no work". Shown as "No std time" and never judged at risk.
   */
  noStdTime: boolean;
  /**
   * Started in SAP only, once its confirmations are looked up
   * (lib/shopFloorSapActivity): when it was last confirmed, and whether that
   * makes it active or idle. Absent / null = not looked up.
   */
  lastConfirmedAt?: Date | null;
  sapActivity?: SapActivity | null;
  repairOrder: boolean;
  missingParts: boolean;
  partiallyConfirmed: boolean;
  stale: boolean;
  nonWork: boolean;
  qtyComplete: boolean;
  blocksNext: boolean;
  waitingOnOp: string | null;
  waitingOnPrevOp: boolean;
  queueSeq: number | null;
  /** SAP's raw order priority code, or null when blank. */
  orderPriority: string | null;
  /** Code 1 — sorted first in SAP's queue; a HOT badge everywhere. */
  hot: boolean;
  /** Code M — planners' missing-parts flag: hidden on kiosks (kioskOps). */
  priorityM: boolean;
  /** Code B — a build request. */
  buildRequest: boolean;
  /** SAP's order type (ZP01, ZPR2, ZPD1 …), or null when blank. */
  orderType: string | null;
  /**
   * Whether the order type is one the kiosks show (KIOSK order types, ZP01 by
   * default). Decided when the row is read, so every rule below reads a flag,
   * like priorityM. A blank type counts as shown: missing data must not empty
   * a kiosk.
   */
  kioskOrderType: boolean;
}

/**
 * The order types the kiosks show (contract §4 rule 5, Dave 2026-12-03). The
 * app's list comes from VITE_SHOP_FLOOR_KIOSK_ORDER_TYPES (api/config.ts), so
 * Ops can widen it without a code change; this is its default.
 */
export const DEFAULT_KIOSK_ORDER_TYPES: readonly string[] = ["ZP01"];

/** Whether an order type is on the kiosk list. Blank is shown (see kioskOrderType). */
export function isKioskOrderType(orderType: string | null, kioskOrderTypes: readonly string[]): boolean {
  if (!orderType) return true;
  const t = orderType.trim().toUpperCase();
  return kioskOrderTypes.some((k) => k.trim().toUpperCase() === t);
}

/** What SAP's order types mean (ZPD1 = prototype: Tim, 2026-12-03). Anything else shows as its code. */
const ORDER_TYPE_MEANINGS: Record<string, string> = {
  ZP01: "Production",
  ZPD1: "Prototype",
  ZPR2: "Repair",
};

/** "ZPR2 · Repair", or the bare code when its meaning isn't known yet. */
export function orderTypeLabel(orderType: string): string {
  const meaning = ORDER_TYPE_MEANINGS[orderType.trim().toUpperCase()];
  return meaning ? `${orderType} · ${meaning}` : orderType;
}

const flag = (v: number | null | undefined) => v === 1;
const text = (v: string | null | undefined) => (v ?? "").trim();
const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** A schedule row as an op, judged against the DEFAULT kiosk order types (ZP01). */
export function toShopFloorOp(row: ShopFloorScheduleRow, id: number): ShopFloorOp {
  return mapShopFloorOp(row, id, DEFAULT_KIOSK_ORDER_TYPES);
}

/**
 * A row mapper judged against the given kiosk order types — what the API uses,
 * with the configured list (lib/ can't read config). A separate function so
 * `rows.map(toShopFloorOp)` stays safe: map's third argument is the array.
 */
export function shopFloorOpMapper(kioskOrderTypes: readonly string[]) {
  return (row: ShopFloorScheduleRow, id: number): ShopFloorOp => mapShopFloorOp(row, id, kioskOrderTypes);
}

function mapShopFloorOp(row: ShopFloorScheduleRow, id: number, kioskOrderTypes: readonly string[]): ShopFloorOp {
  const orderType = text(row.ORDER_TYPE) || null;
  return {
    id,
    key: row.ORDER_OP_KEY,
    orderNo: text(row.ORDER_NO),
    operation: text(row.OPERATION),
    operationText: text(row.OPERATION_TEXT),
    workCenter: text(row.WORK_CENTER),
    workCenterName: text(row.WORK_CENTER_NAME),
    controlKey: text(row.CONTROL_KEY),
    material: text(row.MATERIAL_DISPLAY),
    materialDesc: text(row.MATERIAL_DESC),
    uom: text(row.UOM),
    opQty: num(row.OP_QTY),
    qtyRemaining: num(row.OP_QTY_REMAINING),
    schedStart: plantLocalToInstant(row.SCHED_START),
    schedFinish: plantLocalToInstant(row.SCHED_FINISH),
    // The planner's basic finish when Fabric has it, else SAP's scheduled finish.
    orderDueDate: fabricDateOnly(row.ORDER_BASIC_FINISH) ?? fabricDateOnly(row.ORDER_DUE_DATE),
    prodSupervisor: text(row.PROD_SUPERVISOR),
    mrpController: text(row.MRP_CONTROLLER),
    // A row with no standard time carries NULL minutes; either signal is enough.
    stdMinRemaining: flag(row.IS_NO_STD_TIME) ? null : num(row.STD_MIN_REMAINING),
    noStdTime: flag(row.IS_NO_STD_TIME) || num(row.STD_MIN_REMAINING) === null,
    repairOrder: flag(row.IS_REPAIR_ORDER),
    missingParts: flag(row.IS_MISSING_PARTS),
    partiallyConfirmed: flag(row.IS_PARTIALLY_CONFIRMED),
    stale: flag(row.IS_STALE),
    nonWork: flag(row.IS_NON_WORK),
    qtyComplete: flag(row.IS_QTY_COMPLETE),
    blocksNext: flag(row.BLOCKS_NEXT),
    waitingOnOp: text(row.WAITING_ON_OP) || null,
    waitingOnPrevOp: flag(row.IS_WAITING_ON_PREV_OP),
    queueSeq: num(row.SAP_QUEUE_SEQ),
    orderPriority: text(row.ORDER_PRIORITY) || null,
    hot: flag(row.IS_HOT),
    priorityM: flag(row.IS_PRIORITY_M),
    buildRequest: flag(row.IS_BUILD_REQUEST),
    orderType,
    kioskOrderType: isKioskOrderType(orderType, kioskOrderTypes),
  };
}

// ---------------------------------------------------------------------------
// Work centers
// ---------------------------------------------------------------------------

export interface ShopFloorWorkCenterRow {
  WORK_CENTER: string;
  WORK_CENTER_NAME?: string | null;
}

export const SHOP_FLOOR_WORK_CENTER_FIELDS = ["WORK_CENTER", "WORK_CENTER_NAME"] as const;

export interface ShopFloorWorkCenter {
  code: string;
  name: string;
}

export function toShopFloorWorkCenter(row: ShopFloorWorkCenterRow): ShopFloorWorkCenter {
  const code = text(row.WORK_CENTER);
  return { code, name: text(row.WORK_CENTER_NAME) || code };
}

// ---------------------------------------------------------------------------
// Board status (the "Schedule from SAP at …" line)
// ---------------------------------------------------------------------------

export interface ShopFloorBoardStatusRow {
  LAST_LOAD_UTC?: string | null;
  MINUTES_SINCE_LOAD?: number | null;
  IS_STALE_DATA?: number | null;
  LAST_STATUS?: string | null;
  LAST_ATTEMPT_UTC?: string | null;
  LAST_MESSAGE?: string | null;
  SCHEDULE_ROWS?: number | null;
}

export const SHOP_FLOOR_STATUS_FIELDS = [
  "LAST_LOAD_UTC",
  "MINUTES_SINCE_LOAD",
  "IS_STALE_DATA",
  "LAST_STATUS",
  "LAST_ATTEMPT_UTC",
  "LAST_MESSAGE",
  "SCHEDULE_ROWS",
] as const;

export interface ShopFloorBoardStatus {
  /** The last GOOD schedule load. Null if there has never been one. */
  lastLoad: Date | null;
  lastStatus: string;
  lastMessage: string;
  lastAttempt: Date | null;
  scheduleRows: number | null;
}

function utc(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toShopFloorBoardStatus(row: ShopFloorBoardStatusRow | null | undefined): ShopFloorBoardStatus {
  return {
    // LAST_LOAD_UTC really IS UTC — read it normally. (LAST_LOAD_LOCAL is the
    // same instant stamped with a misleading Z, so it's deliberately not read.)
    lastLoad: utc(row?.LAST_LOAD_UTC),
    lastStatus: text(row?.LAST_STATUS),
    lastMessage: text(row?.LAST_MESSAGE),
    lastAttempt: utc(row?.LAST_ATTEMPT_UTC),
    scheduleRows: num(row?.SCHEDULE_ROWS),
  };
}

/** SAP data counts as delayed after an hour without a good load (contract §4). */
export const SHOP_FLOOR_STALE_AFTER_MIN = 60;

/** Minutes since the last good load, against OUR clock (the age keeps growing between polls). */
export function minutesSinceLoad(status: ShopFloorBoardStatus, now: Date): number | null {
  if (!status.lastLoad) return null;
  return Math.max(0, Math.floor((now.getTime() - status.lastLoad.getTime()) / 60_000));
}

/** The pipeline reloads SAP every 30 minutes (:05 and :35 at build); a load takes ~25 s. */
export const SHOP_FLOOR_LOAD_EVERY_MS = 30 * 60_000;
const LOAD_GRACE_MS = 30_000;
const OVERDUE_CHECK_MS = 60_000;
const MAX_SLEEP_MS = 5 * 60_000;

/**
 * When to next ask Fabric whether SAP has reloaded (Tim, 2026-11-12): sleep
 * until 30 minutes after the last load (plus a moment for the load to
 * finish), then check every minute until a new load shows up. Never sleep
 * more than five minutes, so a manual or early load is still picked up.
 */
export function nextLoadCheckMs(lastLoad: Date | null, now: number): number {
  if (!lastLoad) return OVERDUE_CHECK_MS;
  const wait = lastLoad.getTime() + SHOP_FLOOR_LOAD_EVERY_MS + LOAD_GRACE_MS - now;
  if (wait <= 0) return OVERDUE_CHECK_MS;
  return Math.min(Math.max(wait, 10_000), MAX_SLEEP_MS);
}

export function isLoadStale(status: ShopFloorBoardStatus, now: Date): boolean {
  const age = minutesSinceLoad(status, now);
  return age === null || age > SHOP_FLOOR_STALE_AFTER_MIN;
}

// ---------------------------------------------------------------------------
// Card status
// ---------------------------------------------------------------------------

/**
 * Not a real work step, or nothing left to make: never on a board.
 * (Contract §4, step 1.)
 */
export function isBoardOp(op: ShopFloorOp): boolean {
  return !op.nonWork && !op.qtyComplete;
}

/**
 * Running is a BADGE SCAN only (Tim, 2026-11-12). An op SAP shows as partly
 * confirmed (PCNF) with no claim is "Started in SAP": PCNF only says somebody
 * confirmed SOME quantity at some point — live, 390 of the 392 were weeks
 * old — so counting them as Running put 47 "running" jobs on one work center.
 */
export type ShopFloorStatus = "running" | "missing-parts" | "waiting" | "sap-started" | "queued" | "other";

export const SHOP_FLOOR_STATUS_LABEL: Record<ShopFloorStatus, string> = {
  running: "Running",
  "missing-parts": "Missing parts",
  waiting: "Waiting",
  "sap-started": "Started in SAP",
  queued: "Queued",
  other: "Not scheduled",
};

/**
 * First match wins (contract §4, with Running narrowed to a claim). Missing
 * parts and waiting come before Started in SAP: they're what's stopping it.
 */
export function shopFloorStatus(op: ShopFloorOp, claimed?: ReadonlySet<string>): ShopFloorStatus {
  if (claimed?.has(op.key)) return "running";
  if (op.missingParts) return "missing-parts";
  if (op.waitingOnPrevOp) return "waiting";
  if (op.partiallyConfirmed) return "sap-started";
  if (op.queueSeq !== null) return "queued";
  return "other";
}

/**
 * Is a queued job late? Two levels (Tim, 2026-11-12):
 *
 *   late    RED   — the ORDER's due date has passed. What a customer notices,
 *                   and what planners keep current: live, 3,097 queued ops were
 *                   past their op start but 2,040 past their order due date
 *                   (pilot 44120001: 105 vs 25).
 *   behind  AMBER — the op's scheduled start has passed but the order isn't
 *                   due yet: an early step slipping, flagged before the order
 *                   is late.
 *
 *   atRisk RED OUTLINE — not late yet, but the order has more standard work
 *                   left than the work center has working time before it's
 *                   due (lib/shopFloorRisk; Tim, 2026-11-19). Only when the
 *                   caller passes the context — it needs the calendar, the
 *                   shift settings and the order's later ops.
 *
 * One flag per job: late, then at risk (it predicts late), then behind.
 * Only QUEUED jobs — not running, waiting, missing parts or Started in SAP.
 * `days` = plant days past the due date (late) or the op start (behind; 0 =
 * earlier today; 0 for at risk). Computed live, never from
 * DAYS_PAST_SCHED_START. The op start still sets the queue ORDER.
 */
export interface JobTiming {
  kind: "late" | "atRisk" | "behind";
  days: number;
  /** At risk only: the work needed against the time left. */
  risk?: AtRisk;
}

function keyDays(fromKey: string, toKey: string): number {
  const [a, b] = [fromKey, toKey].map((k) => {
    const [y, m, d] = k.split("-").map(Number);
    return Date.UTC(y, m - 1, d);
  });
  return Math.round((b - a) / 86_400_000);
}

export function jobTiming(
  op: ShopFloorOp,
  now: Date,
  claimed?: ReadonlySet<string>,
  risk?: AtRiskContext | null,
): JobTiming | null {
  if (shopFloorStatus(op, claimed) !== "queued") return null;
  const today = plantDayKey(now);
  if (op.orderDueDate && op.orderDueDate < today) return { kind: "late", days: keyDays(op.orderDueDate, today) };
  const atRisk = risk?.check(op) ?? null;
  if (atRisk) return { kind: "atRisk", days: 0, risk: atRisk };
  if (op.schedStart && op.schedStart.getTime() < now.getTime()) {
    return { kind: "behind", days: Math.max(0, plantDaysBetween(op.schedStart, now)) };
  }
  return null;
}

/** Plant days the ORDER is past due, or null when it isn't (see jobTiming). */
export function lateDays(op: ShopFloorOp, now: Date, claimed?: ReadonlySet<string>): number | null {
  const t = jobTiming(op, now, claimed);
  return t?.kind === "late" ? t.days : null;
}

/** Late is at least a day: the due date is a date, and "due today" isn't late. */
export type LateBand = "1-3" | "4+";

export function lateBand(days: number): LateBand {
  return days <= 3 ? "1-3" : "4+";
}

export function lateText(days: number): string {
  return days === 1 ? "1 day late" : `${days.toLocaleString()} days late`;
}

export function behindText(days: number): string {
  return days <= 0 ? "Behind" : `Behind ${days.toLocaleString()} d`;
}

export const AT_RISK_LABEL = "At risk";

export function timingText(t: JobTiming): string {
  if (t.kind === "late") return lateText(t.days);
  if (t.kind === "atRisk") return AT_RISK_LABEL;
  return behindText(t.days);
}

/**
 * "Order needs 25 h of work · about 12 h of work ahead of it here (6 jobs, 2
 * at once) · 30 h of working time left before it's due Fri, Nov 20 (SAP shift
 * 6:00 AM – 3:30 PM, 50 min breaks)" — the at-risk explanation.
 */
export function atRiskDetail(r: AtRisk): string {
  const [y, m, d] = r.dueDate.split("-").map(Number);
  const due = new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const have = r.haveMinutes <= 0 ? "no working time" : `${formatWorkMinutes(r.haveMinutes)} of working time`;
  const ahead =
    r.waitMinutes > 0
      ? ` · about ${formatWorkMinutes(r.waitMinutes)} of work ahead of it here (${r.jobsAhead} job${r.jobsAhead === 1 ? "" : "s"}, ${r.jobsAtOnce === 1 ? "one at a time" : `${r.jobsAtOnce} at once`})`
      : "";
  return `Order needs ${formatWorkMinutes(r.needMinutes)} of work${ahead} · ${have} left before it's due ${due} (${r.hoursText})`;
}

// ---------------------------------------------------------------------------
// Board claims (an operator started the job at a kiosk — SFB Claims)
// ---------------------------------------------------------------------------

/** What the board needs from an SFB Claims row. `api/shopFloorClaims`' SfbClaim fits it. */
export interface BoardClaim {
  orderOpKey: string;
  orderNo: string;
  operation: string;
  workCenter: string;
  badgeId: string;
  employeeName: string;
  startedAt: Date | null;
}

/**
 * Ops FINISHED on a board in the last day, by key — SAP hasn't confirmed
 * them yet, so they're still in the schedule (contract §4, step 2). Only a
 * real finish counts: a switched, released or stale claim left the job undone.
 */
export function recentlyFinishedKeys(
  closed: { orderOpKey: string; finishReason: string | null }[],
): Set<string> {
  return new Set(closed.filter((c) => c.finishReason === "finished").map((c) => c.orderOpKey));
}

/** Drop ops finished on a board in the last day — unless somebody has started one again. */
export function withoutRecentlyFinished(
  ops: ShopFloorOp[],
  finishedKeys: ReadonlySet<string>,
  claimed?: ReadonlySet<string>,
): ShopFloorOp[] {
  if (finishedKeys.size === 0) return ops;
  return ops.filter((o) => !finishedKeys.has(o.key) || claimed?.has(o.key));
}

// ---------------------------------------------------------------------------
// Order priority (contract §4, 12-02)
// ---------------------------------------------------------------------------

/**
 * Off the KIOSK (contract §4 rules 4 and 5): an M order — planners' "missing
 * parts" — or an order type the kiosks don't show (only ZP01, production, by
 * default) — unless somebody is on it, at a board or in SAP, so work in
 * progress never vanishes from the board. Supervisor screens show them all.
 */
export function hiddenOnKiosk(op: ShopFloorOp, claimed?: ReadonlySet<string>): boolean {
  return (op.priorityM || !op.kioskOrderType) && !op.partiallyConfirmed && !claimed?.has(op.key);
}

/**
 * The kiosk's ops: M orders and other order types removed BEFORE anything is
 * counted or picked, so Next up, the tiles and "N more below" all agree. They
 * keep their SAP_QUEUE_SEQ, so the lowest number left may not be 1.
 */
export function kioskOps(ops: ShopFloorOp[], claimed?: ReadonlySet<string>): ShopFloorOp[] {
  return ops.filter((o) => !hiddenOnKiosk(o, claimed));
}

export const HOT_LABEL = "HOT";
export const PRIORITY_M_LABEL = "M · parts";
export const BUILD_REQUEST_LABEL = "Build request";

/**
 * The priority as a supervisor reads it: "1 · Hot", "M · parts (hidden on
 * kiosks)", "B · Build request", or the raw code for the ones nobody has
 * explained yet (0, 3). Empty when the order has none.
 */
export function orderPriorityText(op: Pick<ShopFloorOp, "orderPriority" | "hot" | "priorityM" | "buildRequest">): string {
  if (op.hot) return `${op.orderPriority ?? "1"} · Hot`;
  if (op.priorityM) return `${op.orderPriority ?? "M"} · parts (hidden on kiosks)`;
  if (op.buildRequest) return `${op.orderPriority ?? "B"} · Build request`;
  return op.orderPriority ?? "";
}

// ---------------------------------------------------------------------------
// Next up and the queue
// ---------------------------------------------------------------------------

/**
 * The lowest SAP_QUEUE_SEQ with no open claim (contract §4), never an M order
 * (planners flagged it as waiting on parts) and never an order type the kiosks
 * don't show — on the kiosk or on a supervisor's screen, so the two agree.
 * Skipped ops keep their queue numbers, so Next up may not be number 1.
 */
export function nextUp(ops: ShopFloorOp[], claimed?: ReadonlySet<string>): ShopFloorOp | null {
  let best: ShopFloorOp | null = null;
  for (const op of ops) {
    if (!isBoardOp(op) || op.stale || op.priorityM || !op.kioskOrderType) continue;
    if (shopFloorStatus(op, claimed) !== "queued") continue;
    if (!best || (op.queueSeq as number) < (best.queueSeq as number)) best = op;
  }
  return best;
}

const GROUP_ORDER: Record<ShopFloorStatus, number> = {
  running: 0,
  queued: 1,
  "sap-started": 2,
  waiting: 3,
  "missing-parts": 4,
  other: 5,
};

/**
 * The board's own order as ONE number, so the sortable table can open on it:
 * running, then the queue by SAP_QUEUE_SEQ, then Started in SAP (after the
 * queue, Tim — dozens of stalled jobs must not bury Next up), waiting, missing
 * parts, unscheduled, then Started in SAP but IDLE (no confirmation in three
 * working days); within those by scheduled start. Old (stale) ops last.
 */
export function boardRank(op: ShopFloorOp, claimed?: ReadonlySet<string>): number {
  const status = shopFloorStatus(op, claimed);
  const group = op.stale ? 7 : status === "sap-started" && op.sapActivity === "idle" ? 6 : GROUP_ORDER[status];
  const within =
    !op.stale && op.queueSeq !== null && group === 1
      ? op.queueSeq
      : op.schedStart
        ? Math.floor(op.schedStart.getTime() / 60_000)
        : 999_999_999;
  return group * 1_000_000_000 + within;
}

// ---------------------------------------------------------------------------
// Summaries
// ---------------------------------------------------------------------------

export interface ShopFloorCounts {
  /** Started at a board (a badge scan). */
  running: number;
  queued: number;
  /** Queued jobs whose ORDER is past due — red. */
  late: number;
  late1to3: number;
  late4plus: number;
  /** Queued jobs that can't be finished by the order's due date — red outline. */
  atRisk: number;
  /** Queued jobs past their op start, order not due yet — amber. */
  behind: number;
  /** Partly confirmed in SAP, nobody on it at a board. */
  sapStarted: number;
  /** Of those, last confirmed recently / not (lib/shopFloorSapActivity) — only where looked up. */
  sapActive: number;
  sapIdle: number;
  missingParts: number;
  waiting: number;
  other: number;
  /** Scheduled to start over 90 days ago and never closed — kept out of every other count. */
  old: number;
  /** Open (not old) ops on HOT orders, whatever their status. */
  hot: number;
  /** Of those, stuck: missing parts or waiting on an earlier step. */
  hotStuck: number;
  /** Open ops on M orders — on supervisor screens; hidden on the kiosks. */
  priorityM: number;
  /** Open ops of an order type the kiosks don't show (not M — those count above). */
  otherOrderType: number;
}

export interface WorkCenterSummary extends ShopFloorCounts {
  code: string;
  name: string;
  nextUp: ShopFloorOp | null;
  /** Whether the next-up job is late, at risk or behind, or null. */
  nextUpTiming: JobTiming | null;
}

export function emptyCounts(): ShopFloorCounts {
  return {
    running: 0,
    queued: 0,
    late: 0,
    late1to3: 0,
    late4plus: 0,
    atRisk: 0,
    behind: 0,
    sapStarted: 0,
    sapActive: 0,
    sapIdle: 0,
    missingParts: 0,
    waiting: 0,
    other: 0,
    old: 0,
    hot: 0,
    hotStuck: 0,
    priorityM: 0,
    otherOrderType: 0,
  };
}

export function countOps(
  ops: ShopFloorOp[],
  now: Date,
  claimed?: ReadonlySet<string>,
  risk?: AtRiskContext | null,
): ShopFloorCounts {
  const c = emptyCounts();
  for (const op of ops) {
    if (!isBoardOp(op)) continue;
    if (op.stale) {
      c.old++;
      continue;
    }
    const status = shopFloorStatus(op, claimed);
    if (op.hot) {
      c.hot++;
      if (status === "missing-parts" || status === "waiting") c.hotStuck++;
    }
    if (op.priorityM) c.priorityM++;
    else if (!op.kioskOrderType) c.otherOrderType++;
    if (status === "running") c.running++;
    else if (status === "missing-parts") c.missingParts++;
    else if (status === "waiting") c.waiting++;
    else if (status === "sap-started") {
      c.sapStarted++;
      if (op.sapActivity === "active") c.sapActive++;
      else if (op.sapActivity === "idle") c.sapIdle++;
    }
    else if (status === "other") c.other++;
    else {
      c.queued++;
      const t = jobTiming(op, now, claimed, risk);
      if (t?.kind === "late") {
        c.late++;
        if (lateBand(t.days) === "1-3") c.late1to3++;
        else c.late4plus++;
      } else if (t?.kind === "atRisk") c.atRisk++;
      else if (t?.kind === "behind") c.behind++;
    }
  }
  return c;
}

/** Everything open, all work centers added together. */
export function addCounts(all: ShopFloorCounts[]): ShopFloorCounts {
  const total = emptyCounts();
  for (const c of all) {
    for (const k of Object.keys(total) as (keyof ShopFloorCounts)[]) total[k] += c[k];
  }
  return total;
}

/** True when a work center has anything open on it at all (old ops included). */
export function hasOpenWork(c: ShopFloorCounts): boolean {
  return c.running + c.queued + c.sapStarted + c.missingParts + c.waiting + c.other + c.old > 0;
}

/**
 * One summary per work center — every work center Fabric lists, plus any the
 * schedule names that the list doesn't (an op is never dropped for want of a
 * name). Sorted by code.
 */
export function summarizeWorkCenters(
  ops: ShopFloorOp[],
  workCenters: ShopFloorWorkCenter[],
  now: Date,
  claimed?: ReadonlySet<string>,
  risk?: AtRiskContext | null,
): WorkCenterSummary[] {
  const byCode = new Map<string, ShopFloorOp[]>();
  for (const op of ops) {
    const list = byCode.get(op.workCenter);
    if (list) list.push(op);
    else byCode.set(op.workCenter, [op]);
  }
  const names = new Map<string, string>();
  for (const wc of workCenters) names.set(wc.code, wc.name);
  for (const [code, list] of byCode) {
    if (!names.has(code)) names.set(code, list.find((o) => o.workCenterName)?.workCenterName || code);
  }
  return [...names.entries()]
    .map(([code, name]) => {
      const list = byCode.get(code) ?? [];
      const next = nextUp(list, claimed);
      return {
        code,
        name,
        ...countOps(list, now, claimed, risk),
        nextUp: next,
        nextUpTiming: next ? jobTiming(next, now, claimed, risk) : null,
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
}

// ---------------------------------------------------------------------------
// Work left (standard time)
// ---------------------------------------------------------------------------

/**
 * The work left on an op's ORDER from this op on (Tim, 2026-11-18): this op's
 * standard minutes plus every LATER open op on the same order, since all of
 * them must be done by the order's due date — the date at risk is judged
 * against. Queue time at the other work centers isn't counted, so this is
 * the least the order needs, never more.
 */
export interface OrderWorkLeft {
  /** This op and the later ones; null when THIS op has no standard time. */
  minutes: number | null;
  /** Open ops counted: this one plus the later ones. */
  ops: number;
  /** Later ops with no standard time — they add nothing, so the total is short. */
  unknownOps: number;
}

/**
 * Work left per op key, from ops covering whole orders (the overview's
 * whole-table read). Ops that aren't on a board, and old ones, aren't open
 * work. A later op with no standard time adds nothing; it is THIS op that
 * must have one for a total to mean anything.
 */
export function orderWorkLeft(ops: ShopFloorOp[]): Map<string, OrderWorkLeft> {
  const byOrder = new Map<string, ShopFloorOp[]>();
  for (const op of ops) {
    if (!isBoardOp(op) || op.stale || !op.orderNo) continue;
    const list = byOrder.get(op.orderNo);
    if (list) list.push(op);
    else byOrder.set(op.orderNo, [op]);
  }
  const out = new Map<string, OrderWorkLeft>();
  for (const list of byOrder.values()) {
    // SAP operation numbers are zero-padded ("0010"), so text order is op order.
    list.sort((a, b) => b.operation.localeCompare(a.operation, undefined, { numeric: true }));
    let minutes = 0;
    let unknownOps = 0;
    let count = 0;
    for (const op of list) {
      // Walking from the LAST op back: the running sums are "this op and after".
      count++;
      const laterUnknown = unknownOps;
      if (op.stdMinRemaining === null) unknownOps++;
      else minutes += op.stdMinRemaining;
      out.set(op.key, {
        minutes: op.stdMinRemaining === null ? null : minutes,
        ops: count,
        unknownOps: laterUnknown,
      });
    }
  }
  return out;
}

/** Minutes as people read them: "45 min", "3 h 20 min", "52 h". Rounded up — never less than there is. */
export function formatWorkMinutes(minutes: number): string {
  const m = Math.ceil(minutes - 1e-9);
  if (m < 60) return `${Math.max(m, 0)} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h >= 10) return `${Math.ceil(m / 60).toLocaleString()} h`;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}

export const NO_STD_TIME_LABEL = "No std time";

/** "Order 1002092383 · Op 0010". */
export function orderOpLabel(op: Pick<ShopFloorOp, "orderNo" | "operation">): string {
  return `Order ${op.orderNo} · Op ${op.operation}`;
}

/** SAP's unit of measure as people say it — ST (Stück) is pieces. */
export function uomLabel(uom: string): string {
  return uom.toUpperCase() === "ST" ? "pcs" : uom;
}

/** A quantity as SAP holds it (decimal(13,3)) → "240" or "12.5". */
export function formatQty(n: number | null): string {
  if (n === null) return "—";
  return n.toLocaleString("en-US", { maximumFractionDigits: 3 });
}

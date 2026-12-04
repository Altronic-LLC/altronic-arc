import { fabricDateOnly, plantLocalToInstant } from "./plantTime";
import { shopFloorStatus, type BoardClaim, type ShopFloorOp, type ShopFloorStatus } from "./shopFloor";

// =============================================================================
// Build requests — the Manufacturing Engineer's page (contract §4a, 12-02).
//
// `shopfloor.build_request_op` holds EVERY operation of every build-request
// order (priority B): done ones and orders not yet released too, which the
// schedule leaves out. Grouped here into order → operations. For an open op
// of a released order, its live status comes from the SCHEDULE row with the
// same ORDER_OP_KEY, judged by the kiosk's own shopFloorStatus — never a copy.
//
// WHICH orders are in the table (completed ones for 30 days, every unreleased
// one, "old" ones flagged) is decided in Fabric and not yet confirmed with
// the engineer, so nothing here filters by date or by staleness.
// =============================================================================

/** The warehouse row, as Fabric's API for GraphQL hands it back (`build_request_ops`). */
export interface BuildRequestOpRow {
  ORDER_OP_KEY: string;
  ORDER_NO?: string | null;
  ORDER_STATE?: string | null;
  ORDER_PRIORITY?: string | null;
  /** SAP order type (12-03). Build requests are often NOT ZP01; every type is listed here. */
  ORDER_TYPE?: string | null;
  MATERIAL_DISPLAY?: string | null;
  MATERIAL_DESC?: string | null;
  UOM?: string | null;
  ORDER_QTY?: number | null;
  ORDER_CREATED_DATE?: string | null;
  ORDER_CREATED_BY?: string | null;
  ORDER_RELEASED_DATE?: string | null;
  ORDER_COMPLETED_DATE?: string | null;
  ORDER_DUE_DATE?: string | null;
  ORDER_BASIC_FINISH?: string | null;
  PROD_SUPERVISOR?: string | null;
  MRP_CONTROLLER?: string | null;
  IS_MISSING_PARTS?: number | null;
  IS_ORDER_STALE?: number | null;
  OPERATION?: string | null;
  OPERATION_TEXT?: string | null;
  WORK_CENTER?: string | null;
  WORK_CENTER_NAME?: string | null;
  CONTROL_KEY?: string | null;
  OP_QTY?: number | null;
  OP_YIELD_CONFIRMED?: number | null;
  OP_SCRAP_CONFIRMED?: number | null;
  OP_QTY_REMAINING?: number | null;
  SCHED_START?: string | null;
  OP_STATE?: string | null;
  DONE_SOURCE?: string | null;
  CONF_COUNT?: number | null;
  LAST_CONFIRMED_AT?: string | null;
  IS_NON_WORK?: number | null;
}

/** Every column the page reads — each checked against the live table 2026-12-02. */
export const BUILD_REQUEST_OP_FIELDS = [
  "ORDER_OP_KEY",
  "ORDER_NO",
  "ORDER_STATE",
  "ORDER_PRIORITY",
  "ORDER_TYPE",
  "MATERIAL_DISPLAY",
  "MATERIAL_DESC",
  "UOM",
  "ORDER_QTY",
  "ORDER_CREATED_DATE",
  "ORDER_CREATED_BY",
  "ORDER_RELEASED_DATE",
  "ORDER_COMPLETED_DATE",
  "ORDER_DUE_DATE",
  "ORDER_BASIC_FINISH",
  "PROD_SUPERVISOR",
  "MRP_CONTROLLER",
  "IS_MISSING_PARTS",
  "IS_ORDER_STALE",
  "OPERATION",
  "OPERATION_TEXT",
  "WORK_CENTER",
  "WORK_CENTER_NAME",
  "CONTROL_KEY",
  "OP_QTY",
  "OP_YIELD_CONFIRMED",
  "OP_SCRAP_CONFIRMED",
  "OP_QTY_REMAINING",
  "SCHED_START",
  "OP_STATE",
  "DONE_SOURCE",
  "CONF_COUNT",
  "LAST_CONFIRMED_AT",
  "IS_NON_WORK",
] as const;

/** CREATED · RELEASE_REJECTED · RELEASED · COMPLETED — kept as a string, so a new state still shows. */
export type BuildRequestOrderState = string;
/** DONE · IN_PROGRESS · OPEN · NOT_RELEASED · CLOSED_NOT_CONFIRMED. */
export type BuildRequestOpState = string;

export interface BuildRequestOp {
  key: string;
  orderNo: string;
  orderState: BuildRequestOrderState;
  material: string;
  materialDesc: string;
  uom: string;
  orderQty: number | null;
  createdDate: string | null;
  createdBy: string;
  releasedDate: string | null;
  completedDate: string | null;
  /** SAP's order type (ZP01, ZPD1 …), or null when blank. */
  orderType: string | null;
  /** `yyyy-mm-dd` — the basic finish (GLTRP) when there is one, else the scheduled finish. */
  dueDate: string | null;
  prodSupervisor: string;
  missingParts: boolean;
  orderStale: boolean;
  operation: string;
  operationText: string;
  workCenter: string;
  workCenterName: string;
  controlKey: string;
  opQty: number | null;
  yieldConfirmed: number | null;
  scrapConfirmed: number | null;
  qtyRemaining: number | null;
  schedStart: Date | null;
  opState: BuildRequestOpState;
  /** For DONE: CONFIRMATION, STATUS (backflushed) or QTY. */
  doneSource: string | null;
  confCount: number | null;
  lastConfirmedAt: Date | null;
  nonWork: boolean;
}

const flag = (v: number | null | undefined) => v === 1;
const text = (v: string | null | undefined) => (v ?? "").trim();
const num = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : null);

export function toBuildRequestOp(row: BuildRequestOpRow): BuildRequestOp {
  return {
    key: row.ORDER_OP_KEY,
    orderNo: text(row.ORDER_NO),
    orderState: text(row.ORDER_STATE).toUpperCase(),
    material: text(row.MATERIAL_DISPLAY),
    materialDesc: text(row.MATERIAL_DESC),
    uom: text(row.UOM),
    orderQty: num(row.ORDER_QTY),
    // The order dates are plain dates Fabric stamps T00:00:00Z.
    createdDate: fabricDateOnly(row.ORDER_CREATED_DATE),
    createdBy: text(row.ORDER_CREATED_BY),
    orderType: text(row.ORDER_TYPE) || null,
    releasedDate: fabricDateOnly(row.ORDER_RELEASED_DATE),
    completedDate: fabricDateOnly(row.ORDER_COMPLETED_DATE),
    dueDate: fabricDateOnly(row.ORDER_BASIC_FINISH) ?? fabricDateOnly(row.ORDER_DUE_DATE),
    prodSupervisor: text(row.PROD_SUPERVISOR),
    missingParts: flag(row.IS_MISSING_PARTS),
    orderStale: flag(row.IS_ORDER_STALE),
    operation: text(row.OPERATION),
    operationText: text(row.OPERATION_TEXT),
    workCenter: text(row.WORK_CENTER),
    workCenterName: text(row.WORK_CENTER_NAME),
    controlKey: text(row.CONTROL_KEY),
    opQty: num(row.OP_QTY),
    yieldConfirmed: num(row.OP_YIELD_CONFIRMED),
    scrapConfirmed: num(row.OP_SCRAP_CONFIRMED),
    qtyRemaining: num(row.OP_QTY_REMAINING),
    // Times are plant-local with a stray Z (lib/plantTime).
    schedStart: plantLocalToInstant(row.SCHED_START),
    opState: text(row.OP_STATE).toUpperCase(),
    doneSource: text(row.DONE_SOURCE).toUpperCase() || null,
    confCount: num(row.CONF_COUNT),
    lastConfirmedAt: plantLocalToInstant(row.LAST_CONFIRMED_AT),
    nonWork: flag(row.IS_NON_WORK),
  };
}

// ---------------------------------------------------------------------------
// Words
// ---------------------------------------------------------------------------

export type BuildRequestSection = "not-released" | "in-work" | "completed";

export const BUILD_REQUEST_SECTIONS: { id: BuildRequestSection; label: string }[] = [
  { id: "not-released", label: "Not released" },
  { id: "in-work", label: "In work" },
  { id: "completed", label: "Completed" },
];

/** Not released (incl. release blocked), in work, or completed. A state nobody has met yet counts as in work. */
export function buildRequestSection(state: BuildRequestOrderState): BuildRequestSection {
  if (state === "CREATED" || state === "RELEASE_REJECTED") return "not-released";
  if (state === "COMPLETED") return "completed";
  return "in-work";
}

export function orderStateLabel(state: BuildRequestOrderState): string {
  switch (state) {
    case "CREATED":
      return "Not released";
    case "RELEASE_REJECTED":
      return "Release blocked";
    case "RELEASED":
      return "Released";
    case "COMPLETED":
      return "Completed";
    default:
      return state || "—";
  }
}

export function isOpDone(op: Pick<BuildRequestOp, "opState">): boolean {
  return op.opState === "DONE";
}

/** "Done", "Done · backflushed" (SAP status only — no quantities), "In progress", "Open", … */
export function opStateLabel(op: Pick<BuildRequestOp, "opState" | "doneSource">): string {
  switch (op.opState) {
    case "DONE":
      return op.doneSource === "STATUS" ? "Done · backflushed" : "Done";
    case "IN_PROGRESS":
      return "In progress";
    case "OPEN":
      return "Open";
    case "NOT_RELEASED":
      return "Not released";
    case "CLOSED_NOT_CONFIRMED":
      return "Closed, never confirmed";
    default:
      return op.opState || "—";
  }
}

// ---------------------------------------------------------------------------
// The tree
// ---------------------------------------------------------------------------

/** Where an open op of a released order stands on the shop floor right now. */
export interface BuildRequestLive {
  status: ShopFloorStatus;
  /** SAP's queue number, when queued. */
  queueSeq: number | null;
  waitingOnOp: string | null;
  /** Who started it at a board. */
  operator: string | null;
  /** Finished at a board in the last day; SAP hasn't confirmed it yet. */
  finishedAtBoard: boolean;
}

export interface BuildRequestOpView {
  op: BuildRequestOp;
  /**
   * Live status from the schedule: set for an OPEN / IN_PROGRESS op of a
   * RELEASED order that's on the schedule; null when it isn't (the schedule
   * can trail SAP by one 30-minute load); undefined when it doesn't apply.
   */
  live?: BuildRequestLive | null;
}

export interface BuildRequestOrder {
  orderNo: string;
  state: BuildRequestOrderState;
  section: BuildRequestSection;
  material: string;
  materialDesc: string;
  uom: string;
  orderQty: number | null;
  dueDate: string | null;
  createdDate: string | null;
  createdBy: string;
  releasedDate: string | null;
  completedDate: string | null;
  /** SAP's order type — shown on the parent row (contract §4a, 12-03). */
  orderType: string | null;
  prodSupervisor: string;
  missingParts: boolean;
  stale: boolean;
  /** Sorted by OPERATION as text; non-work steps included (the page hides them). */
  ops: BuildRequestOpView[];
  /** Done and total, over the real work steps only. */
  doneCount: number;
  totalCount: number;
  /** The lowest real work step not done, or null when every one is. */
  currentOp: BuildRequestOp | null;
}

function liveFor(
  op: BuildRequestOp,
  schedule: ReadonlyMap<string, ShopFloorOp> | null,
  claims: ReadonlyMap<string, BoardClaim>,
  finishedKeys: ReadonlySet<string>,
): BuildRequestLive | null | undefined {
  if (op.orderState !== "RELEASED") return undefined;
  if (op.opState !== "OPEN" && op.opState !== "IN_PROGRESS") return undefined;
  if (!schedule) return undefined;
  const s = schedule.get(op.key);
  if (!s) return null;
  const claim = claims.get(op.key) ?? null;
  // The kiosk's own rule, so the two pages can't disagree.
  const status = shopFloorStatus(s, claim ? new Set([op.key]) : undefined);
  return {
    status,
    queueSeq: status === "queued" ? s.queueSeq : null,
    waitingOnOp: status === "waiting" ? s.waitingOnOp : null,
    operator: claim?.employeeName || null,
    finishedAtBoard: !claim && finishedKeys.has(op.key),
  };
}

/**
 * Order → operations. `schedule` = the schedule's rows for these orders, by
 * ORDER_OP_KEY (null while it's still being read — no live status yet);
 * `claims` = open board claims; `finishedKeys` = ops finished at a board in
 * the last day. Orders in section order (not released, in work, completed),
 * then by due date, earliest first.
 */
export function buildRequestTree(
  ops: BuildRequestOp[],
  schedule: ReadonlyMap<string, ShopFloorOp> | null,
  claims: readonly BoardClaim[] = [],
  finishedKeys: ReadonlySet<string> = new Set(),
): BuildRequestOrder[] {
  const claimByKey = new Map(claims.map((c) => [c.orderOpKey, c]));
  const byOrder = new Map<string, BuildRequestOp[]>();
  for (const op of ops) {
    const list = byOrder.get(op.orderNo);
    if (list) list.push(op);
    else byOrder.set(op.orderNo, [op]);
  }
  const orders: BuildRequestOrder[] = [];
  for (const [orderNo, list] of byOrder) {
    // Contract: sort ops by OPERATION as text (they're zero-padded).
    list.sort((a, b) => (a.operation < b.operation ? -1 : a.operation > b.operation ? 1 : 0));
    const first = list[0];
    const work = list.filter((o) => !o.nonWork);
    const state = first.orderState;
    orders.push({
      orderNo,
      state,
      section: buildRequestSection(state),
      material: first.material,
      materialDesc: first.materialDesc,
      uom: first.uom,
      orderQty: first.orderQty,
      dueDate: first.dueDate,
      createdDate: first.createdDate,
      createdBy: first.createdBy,
      orderType: first.orderType,
      releasedDate: first.releasedDate,
      completedDate: first.completedDate,
      prodSupervisor: first.prodSupervisor,
      // Order level, but read across every row in case one disagrees.
      missingParts: list.some((o) => o.missingParts),
      stale: list.some((o) => o.orderStale),
      ops: list.map((op) => {
        const live = liveFor(op, schedule, claimByKey, finishedKeys);
        return live === undefined ? { op } : { op, live };
      }),
      doneCount: work.filter(isOpDone).length,
      totalCount: work.length,
      currentOp: state === "COMPLETED" ? null : (work.find((o) => !isOpDone(o)) ?? null),
    });
  }
  const sectionRank: Record<BuildRequestSection, number> = { "not-released": 0, "in-work": 1, completed: 2 };
  return orders.sort(
    (a, b) =>
      sectionRank[a.section] - sectionRank[b.section] ||
      (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
      a.orderNo.localeCompare(b.orderNo),
  );
}

/** "3 of 5 ops done". */
export function progressText(o: Pick<BuildRequestOrder, "doneCount" | "totalCount">): string {
  return `${o.doneCount} of ${o.totalCount} op${o.totalCount === 1 ? "" : "s"} done`;
}

/** Search: order, material, description, any op's work center or text. Every word must match. */
export function matchesBuildRequest(o: BuildRequestOrder, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [
    o.orderNo,
    o.material,
    o.materialDesc,
    o.prodSupervisor,
    o.createdBy,
    ...o.ops.flatMap((v) => [v.op.workCenter, v.op.workCenterName, v.op.operationText]),
  ]
    .join(" ")
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}

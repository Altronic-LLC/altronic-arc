import { plantLocalToInstant } from "./plantTime";
import { boardRank, isBoardOp, type ShopFloorOp } from "./shopFloor";

// =============================================================================
// The ORDERS view of a work center or an area (Tim, 2026-12-02) — the
// build-request page's order → steps tree, for any order with a step open
// here. Built from what Fabric already has, no new table:
//
//   open steps   `schedules` — every open step of the order, wherever it's done
//   done steps   `confirmations` — a step with confirmations that's no longer
//                on the schedule (SAP closed it). No operation text on that
//                table, so a done step names only its number and work center.
//
// What it CAN'T show without Fabric: unreleased orders, and steps SAP closed
// with no confirmation at all (backflushed) — those simply aren't listed.
// Pure; the status of each open step is the board's own (lib/shopFloor).
// =============================================================================

/** A confirmation row, as the order lookup reads it (`confirmations`). */
export interface OrderConfirmationRow {
  ORDER_OP_KEY?: string | null;
  ORDER_NO?: string | null;
  OPERATION?: string | null;
  WORK_CENTER?: string | null;
  YIELD_QTY?: number | null;
  SCRAP_QTY?: number | null;
  IS_FINAL?: number | null;
  ENTERED_AT?: string | null;
}

export const ORDER_CONFIRMATION_FIELDS = [
  "ORDER_OP_KEY",
  "ORDER_NO",
  "OPERATION",
  "WORK_CENTER",
  "YIELD_QTY",
  "SCRAP_QTY",
  "IS_FINAL",
  "ENTERED_AT",
] as const;

export interface OrderConfirmation {
  key: string;
  orderNo: string;
  operation: string;
  workCenter: string;
  yieldQty: number;
  scrapQty: number;
  isFinal: boolean;
  /** Plant-local with a stray Z on the table (lib/plantTime). */
  enteredAt: Date | null;
}

const text = (v: string | null | undefined) => (v ?? "").trim();
const qty = (v: number | null | undefined) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function toOrderConfirmation(row: OrderConfirmationRow): OrderConfirmation {
  return {
    key: text(row.ORDER_OP_KEY),
    orderNo: text(row.ORDER_NO),
    operation: text(row.OPERATION),
    workCenter: text(row.WORK_CENTER),
    yieldQty: qty(row.YIELD_QTY),
    scrapQty: qty(row.SCRAP_QTY),
    isFinal: row.IS_FINAL === 1,
    enteredAt: plantLocalToInstant(row.ENTERED_AT),
  };
}

export interface OrderTreeStep {
  key: string;
  operation: string;
  /** Empty for a done step (confirmations carry no operation text). */
  operationText: string;
  workCenter: string;
  workCenterName: string;
  /** The schedule row while the step is open; null once SAP has closed it. */
  open: ShopFloorOp | null;
  done: boolean;
  /** Material consumption and the like — hidden unless asked for. */
  nonWork: boolean;
  /** Confirmed so far (summed over its confirmations). */
  yieldQty: number | null;
  scrapQty: number | null;
  lastConfirmedAt: Date | null;
  /** At one of the work centers being looked at. */
  here: boolean;
}

export interface OrderTreeOrder {
  orderNo: string;
  material: string;
  materialDesc: string;
  uom: string;
  /** yyyy-mm-dd — as the schedule has it (basic finish when Fabric has it). */
  dueDate: string | null;
  orderPriority: string | null;
  hot: boolean;
  priorityM: boolean;
  buildRequest: boolean;
  /** SAP's order type, order level (ZP01, ZPR2, ZPD1 …). */
  orderType: string | null;
  /** Whether the kiosks show this order type (see ShopFloorOp.kioskOrderType). */
  kioskOrderType: boolean;
  /** Every step known, sorted by operation as text. */
  steps: OrderTreeStep[];
  /** Done / all, real work steps only. */
  doneCount: number;
  totalCount: number;
  /** The order's open steps HERE — what the collapsed row talks about. */
  hereSteps: ShopFloorOp[];
  /** The order's lowest open real step anywhere: where the job is now. */
  currentStep: OrderTreeStep | null;
  /** Ordered like the queue view: by its best step here in board order. */
  rank: number;
  /** Every step here is on an order scheduled over 90 days ago. */
  stale: boolean;
}

export interface OrderTreeInput {
  /** Open ops at the work centers looked at (the queue view's rows). */
  scopeOps: ShopFloorOp[];
  /** Every open op of those orders, at any work center; null while it's read. */
  orderOps: ShopFloorOp[] | null;
  /** Their confirmations; null while read, or when they couldn't be. */
  confirmations: OrderConfirmation[] | null;
  /** Work centers looked at (null = every one in scopeOps). */
  scope: ReadonlySet<string> | null;
  claimed?: ReadonlySet<string>;
  /** Names for done steps' work centers (code → name). */
  workCenterNames?: ReadonlyMap<string, string>;
  /** Include orders whose only steps here are on old orders. */
  includeOld?: boolean;
}

/**
 * Order → steps for every order with an open step here. Orders come in the
 * queue view's order (running, then SAP's queue, …) by their best step here.
 */
export function buildOrderTree(input: OrderTreeInput): OrderTreeOrder[] {
  const { scopeOps, orderOps, confirmations, scope, claimed, workCenterNames, includeOld = false } = input;
  const isHere = (wc: string) => (scope ? scope.has(wc) : true);

  // The orders to show: an open board step here.
  const hereByOrder = new Map<string, ShopFloorOp[]>();
  for (const op of scopeOps) {
    if (!op.orderNo || !isBoardOp(op) || !isHere(op.workCenter)) continue;
    if (op.stale && !includeOld) continue;
    const list = hereByOrder.get(op.orderNo);
    if (list) list.push(op);
    else hereByOrder.set(op.orderNo, [op]);
  }

  // Every open op of those orders: the whole-order read (every column), plus
  // the ops here in case that read hasn't landed (or missed one). Where both
  // have a step, the whole-order row is used with the screen's own reading of
  // its SAP activity (active / idle), which only the ops here carry.
  const scopeByKey = new Map(scopeOps.map((o) => [o.key, o]));
  const openByOrder = new Map<string, Map<string, ShopFloorOp>>();
  for (const op of [...(orderOps ?? []), ...scopeOps]) {
    if (!hereByOrder.has(op.orderNo)) continue;
    let m = openByOrder.get(op.orderNo);
    if (!m) openByOrder.set(op.orderNo, (m = new Map()));
    if (m.has(op.key)) continue;
    const mine = scopeByKey.get(op.key);
    m.set(op.key, mine && mine !== op ? { ...op, sapActivity: mine.sapActivity, lastConfirmedAt: mine.lastConfirmedAt } : op);
  }

  // Confirmations by order, then by step.
  const confByOrder = new Map<string, Map<string, OrderConfirmation[]>>();
  for (const c of confirmations ?? []) {
    if (!c.key || !hereByOrder.has(c.orderNo)) continue;
    let byKey = confByOrder.get(c.orderNo);
    if (!byKey) confByOrder.set(c.orderNo, (byKey = new Map()));
    const list = byKey.get(c.key);
    if (list) list.push(c);
    else byKey.set(c.key, [c]);
  }

  const orders: OrderTreeOrder[] = [];
  for (const [orderNo, here] of hereByOrder) {
    const open = openByOrder.get(orderNo) ?? new Map<string, ShopFloorOp>();
    const confByKey = confByOrder.get(orderNo) ?? new Map<string, OrderConfirmation[]>();
    const steps: OrderTreeStep[] = [];
    for (const op of open.values()) {
      const confs = confByKey.get(op.key) ?? [];
      steps.push({
        key: op.key,
        operation: op.operation,
        operationText: op.operationText,
        workCenter: op.workCenter,
        workCenterName: op.workCenterName || workCenterNames?.get(op.workCenter) || "",
        open: op,
        // Nothing left to make: SAP just hasn't closed it yet.
        done: op.qtyComplete,
        nonWork: op.nonWork,
        ...summarize(confs),
        here: isHere(op.workCenter),
      });
    }
    // A step with confirmations that's no longer on the schedule is done.
    for (const [key, confs] of confByKey) {
      if (open.has(key)) continue;
      const c = confs[0];
      steps.push({
        key,
        operation: c.operation,
        operationText: "",
        workCenter: c.workCenter,
        workCenterName: workCenterNames?.get(c.workCenter) ?? "",
        open: null,
        done: true,
        nonWork: false,
        ...summarize(confs),
        here: isHere(c.workCenter),
      });
    }
    steps.sort((a, b) => (a.operation < b.operation ? -1 : a.operation > b.operation ? 1 : 0));
    const work = steps.filter((s) => !s.nonWork);
    const first = here[0];
    orders.push({
      orderNo,
      material: first.material,
      materialDesc: first.materialDesc,
      uom: first.uom,
      dueDate: first.orderDueDate,
      orderPriority: first.orderPriority,
      hot: here.some((o) => o.hot),
      priorityM: here.some((o) => o.priorityM),
      buildRequest: here.some((o) => o.buildRequest),
      orderType: first.orderType,
      kioskOrderType: first.kioskOrderType,
      steps,
      doneCount: work.filter((s) => s.done).length,
      totalCount: work.length,
      hereSteps: here
        .map((o) => open.get(o.key) ?? o)
        .sort((a, b) => boardRank(a, claimed) - boardRank(b, claimed)),
      currentStep: work.find((s) => !s.done) ?? null,
      rank: Math.min(...here.map((o) => boardRank(o, claimed))),
      stale: here.every((o) => o.stale),
    });
  }
  return orders.sort((a, b) => a.rank - b.rank || a.orderNo.localeCompare(b.orderNo));
}

function summarize(confs: OrderConfirmation[]): Pick<OrderTreeStep, "yieldQty" | "scrapQty" | "lastConfirmedAt"> {
  if (confs.length === 0) return { yieldQty: null, scrapQty: null, lastConfirmedAt: null };
  let last: Date | null = null;
  for (const c of confs) if (c.enteredAt && (!last || c.enteredAt > last)) last = c.enteredAt;
  return {
    yieldQty: confs.reduce((n, c) => n + c.yieldQty, 0),
    scrapQty: confs.reduce((n, c) => n + c.scrapQty, 0),
    lastConfirmedAt: last,
  };
}

/** "2 of 5 steps done". */
export function orderProgressText(o: Pick<OrderTreeOrder, "doneCount" | "totalCount">): string {
  return `${o.doneCount} of ${o.totalCount} step${o.totalCount === 1 ? "" : "s"} done`;
}

/** Search: order, material, description, any step's work center or text. Every word must match. */
export function matchesOrderTree(o: OrderTreeOrder, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [o.orderNo, o.material, o.materialDesc, ...o.steps.flatMap((s) => [s.workCenter, s.workCenterName, s.operationText])]
    .join(" ")
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}

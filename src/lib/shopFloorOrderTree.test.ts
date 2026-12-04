import { describe, expect, it } from "vitest";
import { toShopFloorOp, type ShopFloorScheduleRow } from "./shopFloor";
import { buildOrderTree, matchesOrderTree, orderProgressText, toOrderConfirmation } from "./shopFloorOrderTree";

// The Orders view (Tim, 2026-12-02): order → steps from the schedule and
// SAP's confirmations. Values invented.

let n = 0;
function op(order: string, operation: string, wc: string, over: Partial<ShopFloorScheduleRow> = {}) {
  n++;
  return toShopFloorOp(
    {
      ORDER_OP_KEY: `${order}-${operation}`,
      ORDER_NO: order,
      OPERATION: operation,
      OPERATION_TEXT: `STEP ${operation}`,
      WORK_CENTER: wc,
      WORK_CENTER_NAME: `WC ${wc}`,
      MATERIAL_DISPLAY: `MAT-${order}`,
      SCHED_START: "2026-12-02T08:00:00Z",
      ORDER_DUE_DATE: "2026-12-20T00:00:00Z",
      SAP_QUEUE_SEQ: null,
      ...over,
    },
    n,
  );
}

const conf = (order: string, operation: string, wc: string, over: Record<string, unknown> = {}) =>
  toOrderConfirmation({
    ORDER_OP_KEY: `${order}-${operation}`,
    ORDER_NO: order,
    OPERATION: operation,
    WORK_CENTER: wc,
    YIELD_QTY: 5,
    SCRAP_QTY: 0,
    IS_FINAL: 1,
    ENTERED_AT: "2026-12-01T09:00:00Z",
    ...over,
  });

describe("buildOrderTree", () => {
  it("one order per order with a step open here, opened out to its whole route", () => {
    const here = op("A", "0030", "WC1", { SAP_QUEUE_SEQ: 1 });
    const later = op("A", "0040", "WC2", { IS_WAITING_ON_PREV_OP: 1, WAITING_ON_OP: "0030" });
    const elsewhereOnly = op("B", "0010", "WC2", { SAP_QUEUE_SEQ: 1 });
    const [order, ...rest] = buildOrderTree({
      scopeOps: [here],
      orderOps: [here, later, elsewhereOnly],
      confirmations: [conf("A", "0010", "WC0"), conf("A", "0020", "WC0", { SCRAP_QTY: 1 }), conf("A", "0020", "WC0", { YIELD_QTY: 2 })],
      scope: new Set(["WC1"]),
      workCenterNames: new Map([["WC0", "KITTING"]]),
    });
    expect(rest).toEqual([]); // B has nothing open here
    expect(order.steps.map((s) => [s.operation, s.done, s.here])).toEqual([
      ["0010", true, false],
      ["0020", true, false],
      ["0030", false, true],
      ["0040", false, false],
    ]);
    // A done step: work center named from the list, quantities summed, no text.
    expect(order.steps[1]).toMatchObject({ workCenterName: "KITTING", yieldQty: 7, scrapQty: 1, operationText: "" });
    expect([order.doneCount, order.totalCount, orderProgressText(order)]).toEqual([2, 4, "2 of 4 steps done"]);
    expect(order.currentStep?.operation).toBe("0030");
  });

  it("a partial confirmation sits on the open step it belongs to", () => {
    const open = op("A", "0010", "WC1", { IS_PARTIALLY_CONFIRMED: 1 });
    const [order] = buildOrderTree({
      scopeOps: [open],
      orderOps: [open],
      confirmations: [conf("A", "0010", "WC1", { IS_FINAL: 0, YIELD_QTY: 3 })],
      scope: null,
    });
    expect(order.steps).toHaveLength(1);
    expect(order.steps[0]).toMatchObject({ done: false, yieldQty: 3 });
    expect(order.steps[0].lastConfirmedAt?.toISOString()).toBe("2026-12-01T14:00:00.000Z"); // plant time
  });

  it("orders come in the queue view's order: running, then SAP's queue", () => {
    const q2 = op("Q2", "0010", "WC1", { SAP_QUEUE_SEQ: 2 });
    const q1 = op("Q1", "0010", "WC1", { SAP_QUEUE_SEQ: 1 });
    const running = op("R", "0010", "WC1", { SAP_QUEUE_SEQ: 3 });
    const tree = buildOrderTree({
      scopeOps: [q2, q1, running],
      orderOps: null,
      confirmations: null,
      scope: new Set(["WC1"]),
      claimed: new Set([running.key]),
    });
    expect(tree.map((o) => o.orderNo)).toEqual(["R", "Q1", "Q2"]);
  });

  it("works before the whole-order read lands, from the steps here alone", () => {
    const here = op("A", "0030", "WC1", { SAP_QUEUE_SEQ: 1 });
    const [order] = buildOrderTree({ scopeOps: [here], orderOps: null, confirmations: null, scope: new Set(["WC1"]) });
    expect(order.steps.map((s) => s.operation)).toEqual(["0030"]);
  });

  it("material consumption doesn't count; nothing left to make counts as done; old orders only when asked", () => {
    const a = op("A", "0010", "WC1", { SAP_QUEUE_SEQ: 1 });
    const consume = op("A", "0090", "WC1", { IS_NON_WORK: 1 });
    const qtyDone = op("A", "0005", "WC1", { IS_QTY_COMPLETE: 1 });
    const old = op("OLD", "0010", "WC1", { IS_STALE: 1 });
    const input = { scopeOps: [a, consume, qtyDone, old], orderOps: null, confirmations: null, scope: new Set(["WC1"]) };
    const [order, ...rest] = buildOrderTree(input);
    expect(rest).toEqual([]);
    expect([order.doneCount, order.totalCount]).toEqual([1, 2]);
    expect(order.steps.find((s) => s.operation === "0090")?.nonWork).toBe(true);
    expect(buildOrderTree({ ...input, includeOld: true }).map((o) => o.orderNo)).toContain("OLD");
  });

  it("carries the order's priority from its steps here", () => {
    const hot = op("H", "0010", "WC1", { SAP_QUEUE_SEQ: 1, IS_HOT: 1, ORDER_PRIORITY: "1" });
    const [order] = buildOrderTree({ scopeOps: [hot], orderOps: null, confirmations: null, scope: null });
    expect([order.hot, order.orderPriority]).toEqual([true, "1"]);
  });
});

describe("matchesOrderTree", () => {
  it("every word must match: order, material, or any step's work center or text", () => {
    const [o] = buildOrderTree({
      scopeOps: [op("1009", "0010", "WC1", { SAP_QUEUE_SEQ: 1, OPERATION_TEXT: "FUNCTIONAL TEST" })],
      orderOps: null,
      confirmations: null,
      scope: null,
    });
    expect(matchesOrderTree(o, "functional 1009")).toBe(true);
    expect(matchesOrderTree(o, "reflow")).toBe(false);
  });
});

describe("buildOrderTree — the two reads together", () => {
  it("a step uses the whole-order row's columns and the screen's own SAP activity", () => {
    // The overview's copy is lean (no text) but knows the step is active in SAP.
    const lean = { ...op("A", "0010", "WC1", { IS_PARTIALLY_CONFIRMED: 1, OPERATION_TEXT: null }), sapActivity: "active" as const };
    const full = { ...lean, operationText: "PLACE COMPONENTS", sapActivity: undefined };
    const [order] = buildOrderTree({ scopeOps: [lean], orderOps: [full], confirmations: null, scope: null });
    expect(order.steps[0].open).toMatchObject({ operationText: "PLACE COMPONENTS", sapActivity: "active" });
    expect(order.hereSteps[0]).toMatchObject({ operationText: "PLACE COMPONENTS", sapActivity: "active" });
  });
});

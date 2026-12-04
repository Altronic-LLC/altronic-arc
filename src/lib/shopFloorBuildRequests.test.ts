import { describe, expect, it } from "vitest";
import { toShopFloorOp, type BoardClaim, type ShopFloorOp } from "./shopFloor";
import {
  buildRequestSection,
  buildRequestTree,
  matchesBuildRequest,
  opStateLabel,
  orderStateLabel,
  progressText,
  toBuildRequestOp,
  type BuildRequestOpRow,
} from "./shopFloorBuildRequests";

// The engineer's build-request page (contract §4a, 12-02). Values invented.

function row(over: Partial<BuildRequestOpRow>): BuildRequestOpRow {
  return {
    ORDER_OP_KEY: `${over.ORDER_NO ?? "100"}-${over.OPERATION ?? "0010"}`,
    ORDER_NO: "100",
    ORDER_STATE: "RELEASED",
    ORDER_PRIORITY: "B",
    MATERIAL_DISPLAY: "9100-0001-00",
    MATERIAL_DESC: "PROTOTYPE",
    UOM: "ST",
    ORDER_QTY: 5,
    OPERATION: "0010",
    OPERATION_TEXT: "STEP",
    WORK_CENTER: "WC1",
    WORK_CENTER_NAME: "WORK CENTER 1",
    OP_STATE: "OPEN",
    IS_NON_WORK: 0,
    IS_MISSING_PARTS: 0,
    IS_ORDER_STALE: 0,
    ...over,
  };
}

const ops = (rows: Partial<BuildRequestOpRow>[]) => rows.map((r) => toBuildRequestOp(row(r)));

function sched(key: string, over: Record<string, unknown> = {}): ShopFloorOp {
  return toShopFloorOp({ ORDER_OP_KEY: key, SAP_QUEUE_SEQ: 4, ...over }, 1);
}

describe("toBuildRequestOp", () => {
  it("reads the order type, and the tree shows it on the order (12-03)", () => {
    expect(toBuildRequestOp(row({ ORDER_TYPE: "ZPD1" })).orderType).toBe("ZPD1");
    expect(toBuildRequestOp(row({ ORDER_TYPE: " " })).orderType).toBeNull();
    expect(buildRequestTree(ops([{ ORDER_TYPE: "ZPD1" }]), new Map())[0].orderType).toBe("ZPD1");
  });

  it("reads dates as plant days, times as plant time, and prefers the basic finish as due", () => {
    const o = toBuildRequestOp(
      row({
        ORDER_DUE_DATE: "2026-12-10T00:00:00Z",
        ORDER_BASIC_FINISH: "2026-12-12T00:00:00Z",
        LAST_CONFIRMED_AT: "2026-12-01T07:50:00Z", // plant-local with a stray Z
      }),
    );
    expect(o.dueDate).toBe("2026-12-12");
    expect(o.lastConfirmedAt?.toISOString()).toBe("2026-12-01T12:50:00.000Z");
    expect(toBuildRequestOp(row({ ORDER_DUE_DATE: "2026-12-10T00:00:00Z" })).dueDate).toBe("2026-12-10");
  });
});

describe("words", () => {
  it("sections and state labels; an unknown state still shows and counts as in work", () => {
    expect(buildRequestSection("CREATED")).toBe("not-released");
    expect(buildRequestSection("RELEASE_REJECTED")).toBe("not-released");
    expect(buildRequestSection("RELEASED")).toBe("in-work");
    expect(buildRequestSection("COMPLETED")).toBe("completed");
    expect(buildRequestSection("SOMETHING_NEW")).toBe("in-work");
    expect(orderStateLabel("RELEASE_REJECTED")).toBe("Release blocked");
    expect(orderStateLabel("CREATED")).toBe("Not released");
    expect(orderStateLabel("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });

  it("a step done by SAP status alone is backflushed", () => {
    expect(opStateLabel({ opState: "DONE", doneSource: "STATUS" })).toBe("Done · backflushed");
    expect(opStateLabel({ opState: "DONE", doneSource: "CONFIRMATION" })).toBe("Done");
    expect(opStateLabel({ opState: "CLOSED_NOT_CONFIRMED", doneSource: null })).toBe("Closed, never confirmed");
  });
});

describe("buildRequestTree", () => {
  it("groups by order, sorts steps by operation as text, counts real steps and finds the current one", () => {
    const [order] = buildRequestTree(
      ops([
        { OPERATION: "0030", OP_STATE: "OPEN" },
        { OPERATION: "0010", OP_STATE: "DONE", DONE_SOURCE: "CONFIRMATION" },
        { OPERATION: "0090", OP_STATE: "OPEN", IS_NON_WORK: 1 },
        { OPERATION: "0020", OP_STATE: "IN_PROGRESS" },
      ]),
      new Map(),
    );
    expect(order.ops.map((v) => v.op.operation)).toEqual(["0010", "0020", "0030", "0090"]);
    expect([order.doneCount, order.totalCount]).toEqual([1, 3]); // material consumption doesn't count
    expect(progressText(order)).toBe("1 of 3 ops done");
    expect(order.currentOp?.operation).toBe("0020");
  });

  it("a completed order has no current step; missing parts and old roll up from any row", () => {
    const [done] = buildRequestTree(ops([{ ORDER_STATE: "COMPLETED", OP_STATE: "CLOSED_NOT_CONFIRMED" }]), new Map());
    expect(done.currentOp).toBeNull();
    const [blocked] = buildRequestTree(
      ops([
        { ORDER_STATE: "RELEASE_REJECTED", OPERATION: "0010", OP_STATE: "DONE" },
        { ORDER_STATE: "RELEASE_REJECTED", OPERATION: "0020", OP_STATE: "NOT_RELEASED", IS_MISSING_PARTS: 1, IS_ORDER_STALE: 1 },
      ]),
      new Map(),
    );
    expect([blocked.section, blocked.missingParts, blocked.stale, blocked.currentOp?.operation]).toEqual([
      "not-released",
      true,
      true,
      "0020",
    ]);
  });

  it("orders: not released, then in work, then completed; earliest due first within each", () => {
    const tree = buildRequestTree(
      ops([
        { ORDER_NO: "A", ORDER_STATE: "COMPLETED", ORDER_DUE_DATE: "2026-11-01T00:00:00Z" },
        { ORDER_NO: "B", ORDER_STATE: "RELEASED", ORDER_DUE_DATE: "2026-12-20T00:00:00Z" },
        { ORDER_NO: "C", ORDER_STATE: "RELEASED", ORDER_DUE_DATE: "2026-12-05T00:00:00Z" },
        { ORDER_NO: "D", ORDER_STATE: "CREATED" },
      ]),
      new Map(),
    );
    expect(tree.map((o) => o.orderNo)).toEqual(["D", "C", "B", "A"]);
  });

  it("an open step of a released order takes its live status from the schedule, by the kiosk's rule", () => {
    const rows = ops([
      { OPERATION: "0010", OP_STATE: "DONE" },
      { OPERATION: "0020", OP_STATE: "OPEN" },
      { OPERATION: "0030", OP_STATE: "OPEN" },
      { OPERATION: "0040", OP_STATE: "IN_PROGRESS" },
      { OPERATION: "0050", OP_STATE: "OPEN" },
      { OPERATION: "0060", OP_STATE: "OPEN" },
    ]);
    const key = (op: string) => `100-${op}`;
    const schedule = new Map<string, ShopFloorOp>([
      [key("0020"), sched(key("0020"), { SAP_QUEUE_SEQ: 3 })],
      [key("0030"), sched(key("0030"), { SAP_QUEUE_SEQ: null, IS_WAITING_ON_PREV_OP: 1, WAITING_ON_OP: "0020" })],
      [key("0040"), sched(key("0040"))],
      [key("0060"), sched(key("0060"))],
    ]);
    const claims: BoardClaim[] = [
      { orderOpKey: key("0040"), orderNo: "100", operation: "0040", workCenter: "WC1", badgeId: "900101", employeeName: "J. Smith", startedAt: null },
    ];
    const [order] = buildRequestTree(rows, schedule, claims, new Set([key("0060")]));
    const live = Object.fromEntries(order.ops.map((v) => [v.op.operation, v.live]));
    expect(live["0010"]).toBeUndefined(); // done: no live status
    expect(live["0020"]).toMatchObject({ status: "queued", queueSeq: 3, operator: null });
    expect(live["0030"]).toMatchObject({ status: "waiting", waitingOnOp: "0020" });
    expect(live["0040"]).toMatchObject({ status: "running", operator: "J. Smith" });
    expect(live["0050"]).toBeNull(); // not on the schedule (yet)
    expect(live["0060"]).toMatchObject({ finishedAtBoard: true });
  });

  it("no live status for an unreleased order, or while the schedule is still being read", () => {
    const [created] = buildRequestTree(ops([{ ORDER_STATE: "CREATED", OP_STATE: "NOT_RELEASED" }]), new Map());
    expect(created.ops[0].live).toBeUndefined();
    const [released] = buildRequestTree(ops([{ OP_STATE: "OPEN" }]), null);
    expect(released.ops[0].live).toBeUndefined();
  });
});

describe("matchesBuildRequest", () => {
  it("every word must match: order, material, description or a step's work center", () => {
    const [o] = buildRequestTree(ops([{ ORDER_NO: "1009", MATERIAL_DESC: "IGNITION CONTROLLER", WORK_CENTER_NAME: "WAVE SOLDER" }]), new Map());
    expect(matchesBuildRequest(o, "")).toBe(true);
    expect(matchesBuildRequest(o, "wave 1009")).toBe(true);
    expect(matchesBuildRequest(o, "ignition coil")).toBe(false);
  });
});

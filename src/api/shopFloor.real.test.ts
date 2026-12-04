import { beforeEach, describe, expect, it, vi } from "vitest";

// Shop Floor in REAL mode — the GraphQL sent to Fabric (names proven live on
// 2026-11-12), paging, the variable-borne filter, and how a refusal reads.
// Invisible from mock mode, which builds no query. Values are invented.

const fabricQuery = vi.hoisted(() => vi.fn());

vi.mock("./fabric", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./fabric")>();
  return { ...actual, fabricQuery };
});

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, USE_MOCK: false, FABRIC_ENABLED: true };
});

import { FabricAuthError, FabricRequestError } from "./fabric";
import {
  __resetShopFloorFieldProbe,
  describeShopFloorFailure,
  orderDueDateSource,
  findShopFloorEmployee,
  getShopFloorBoardStatus,
  listShopFloorSchedule,
  listShopFloorWorkCenterOps,
  listShopFloorOrderOps,
  listShopFloorWorkCenters,
  listLastConfirmations,
  listShopFloorConfirmations,
  listWorkCenterCapacity,
  listWorkdayCalendar,
  listBuildRequestOps,
  listOrderConfirmations,
} from "./shopFloor";

beforeEach(() => {
  fabricQuery.mockReset();
  __resetShopFloorFieldProbe();
});

const row = (key: string) => ({
  ORDER_OP_KEY: key,
  ORDER_NO: "1009100101",
  OPERATION: "0010",
  WORK_CENTER: "90100001",
  SCHED_START: "2026-10-02T14:36:10Z",
  IS_MISSING_PARTS: 0,
  IS_PARTIALLY_CONFIRMED: 0,
  IS_STALE: 0,
  IS_NON_WORK: 0,
  IS_QTY_COMPLETE: 0,
  IS_WAITING_ON_PREV_OP: 0,
  SAP_QUEUE_SEQ: 1,
});

describe("listShopFloorSchedule", () => {
  it("reads `schedules`, a page at a time, until the last page", async () => {
    fabricQuery
      .mockResolvedValueOnce({ schedules: { items: [row("a")], endCursor: "c1", hasNextPage: true } })
      .mockResolvedValueOnce({ schedules: { items: [row("b")], endCursor: null, hasNextPage: false } });

    const ops = await listShopFloorSchedule();

    expect(ops.map((o) => o.key)).toEqual(["a", "b"]);
    const [query, vars] = fabricQuery.mock.calls[0];
    expect(query).toContain("schedules(first: 5000, after: $after)");
    expect(query).toContain("ORDER_OP_KEY");
    expect(query).not.toContain("shopfloor_");
    expect(vars).toEqual({ after: null });
    expect(fabricQuery.mock.calls[1][1]).toEqual({ after: "c1" });
    // The stray Z was ignored: 14:36 Eastern (EDT) is 18:36 UTC.
    expect(ops[0].schedStart?.toISOString()).toBe("2026-10-02T18:36:10.000Z");
  });

  it("asks for the work left on EVERY op, so an order's later ops can be added up", async () => {
    fabricQuery.mockResolvedValueOnce({
      schedules: {
        items: [{ ...row("a"), STD_MIN_REMAINING: null, IS_NO_STD_TIME: 1 }],
        endCursor: null,
        hasNextPage: false,
      },
    });
    const [o] = await listShopFloorSchedule();
    const query: string = fabricQuery.mock.calls[0][0];
    expect(query).toContain("STD_MIN_REMAINING");
    expect(query).toContain("IS_NO_STD_TIME");
    // NULL minutes are "no std time", never zero work.
    expect(o.noStdTime).toBe(true);
    expect(o.stdMinRemaining).toBeNull();
  });

  it("asks for ORDER_TYPE and judges each op against the kiosk order types (ZP01 by default)", async () => {
    fabricQuery.mockResolvedValueOnce({
      schedules: {
        items: [
          { ...row("prod"), ORDER_TYPE: "ZP01" },
          { ...row("proto"), ORDER_TYPE: "ZPD1" },
        ],
        endCursor: null,
        hasNextPage: false,
      },
    });
    const ops = await listShopFloorSchedule();
    expect(fabricQuery.mock.calls[0][0]).toContain("ORDER_TYPE");
    expect(ops.map((o) => [o.key, o.orderType, o.kioskOrderType])).toEqual([
      ["prod", "ZP01", true],
      ["proto", "ZPD1", false],
    ]);
  });

  it("refuses to hand back a partial table when the cursor never ends", async () => {
    fabricQuery.mockResolvedValue({ schedules: { items: [row("x")], endCursor: "again", hasNextPage: true } });
    await expect(listShopFloorSchedule()).rejects.toThrow(/partial table/);
  });
});

describe("the order's basic finish (GLTRP), when Fabric has it", () => {
  const unknownField = new FabricRequestError("GraphQL error", "graphql", {
    errors: [{ message: "The field `ORDER_BASIC_FINISH` does not exist on the type `schedule`." }],
  });

  it("asks for it; if Fabric doesn't know it, reads without and stops asking", async () => {
    fabricQuery
      .mockRejectedValueOnce(unknownField)
      .mockResolvedValue({ schedules: { items: [row("a")], endCursor: null, hasNextPage: false } });

    await listShopFloorSchedule();
    expect(fabricQuery.mock.calls[0][0]).toContain("ORDER_BASIC_FINISH");
    expect(fabricQuery.mock.calls[1][0]).not.toContain("ORDER_BASIC_FINISH");
    expect(orderDueDateSource()).toBe("scheduled finish");

    await listShopFloorSchedule();
    expect(fabricQuery).toHaveBeenCalledTimes(3);
    expect(fabricQuery.mock.calls[2][0]).not.toContain("ORDER_BASIC_FINISH");
  });

  it("uses it as the due date once it's there", async () => {
    fabricQuery.mockResolvedValue({
      schedules: {
        items: [{ ...row("a"), ORDER_DUE_DATE: "2026-12-01T00:00:00Z", ORDER_BASIC_FINISH: "2026-11-20T00:00:00Z" }],
        endCursor: null,
        hasNextPage: false,
      },
    });
    const [op] = await listShopFloorSchedule();
    expect(op.orderDueDate).toBe("2026-11-20");
    expect(orderDueDateSource()).toBe("basic finish");
  });

  it("any other error is not mistaken for a missing column", async () => {
    fabricQuery.mockRejectedValueOnce(new FabricRequestError("boom", "http", { status: 500 }));
    await expect(listShopFloorSchedule()).rejects.toThrow("boom");
    expect(fabricQuery).toHaveBeenCalledTimes(1);
  });
});

describe("listShopFloorWorkCenterOps", () => {
  it("filters on WORK_CENTER through a variable, never spliced into the query", async () => {
    fabricQuery.mockResolvedValue({ schedules: { items: [row("a")], endCursor: null, hasNextPage: false } });

    await listShopFloorWorkCenterOps("90'100001");

    const [query, vars] = fabricQuery.mock.calls[0];
    expect(query).toContain("$wc: String!");
    expect(query).toContain("filter: { WORK_CENTER: { eq: $wc } }");
    expect(query).not.toContain("90'100001");
    expect(vars).toEqual({ wc: "90'100001", after: null });
    expect(query).toContain("MATERIAL_DESC");
  });
});

describe("listShopFloorOrderOps (the kiosk's orders, for at risk)", () => {
  it("filters ORDER_NO with `in` through a variable, 100 orders a request, de-duplicated", async () => {
    fabricQuery.mockImplementation(async (_q: string, vars: { o: string[] }) => ({
      schedules: { items: vars.o.map((o) => ({ ...row(`k${o}`), ORDER_NO: o })), endCursor: null, hasNextPage: false },
    }));
    const orders = Array.from({ length: 150 }, (_, i) => String(1000 + i));

    const ops = await listShopFloorOrderOps([...orders, "1000", "1001", ""]);

    expect(fabricQuery).toHaveBeenCalledTimes(2);
    const [query, vars] = fabricQuery.mock.calls[0];
    expect(query).toContain("$o: [String!]");
    expect(query).toContain("filter: { ORDER_NO: { in: $o } }");
    expect(query).not.toContain("1000");
    expect(query).toContain("STD_MIN_REMAINING");
    expect(vars.o).toHaveLength(100);
    expect(fabricQuery.mock.calls[1][1].o).toHaveLength(50);
    expect(ops).toHaveLength(150);
  });

  it("asks nothing for no orders", async () => {
    expect(await listShopFloorOrderOps([])).toEqual([]);
    expect(fabricQuery).not.toHaveBeenCalled();
  });
});

describe("listWorkdayCalendar", () => {
  it("reads `workday_calendars` as plant days, with no time-zone shift", async () => {
    fabricQuery.mockResolvedValue({
      workday_calendars: {
        items: [
          { CAL_DATE: "2026-11-26T00:00:00Z", IS_WORKDAY: 0 },
          { CAL_DATE: "2026-11-27T00:00:00Z", IS_WORKDAY: 1 },
          { CAL_DATE: null, IS_WORKDAY: 1 },
        ],
        endCursor: null,
        hasNextPage: false,
      },
    });
    const cal = await listWorkdayCalendar();
    expect(fabricQuery.mock.calls[0][0]).toContain("workday_calendars(first: 5000");
    expect([...cal]).toEqual([
      ["2026-11-26", false],
      ["2026-11-27", true],
    ]);
  });
});

describe("SAP's confirmations", () => {
  it("reads `confirmations` for one work center from a day on — the day as a DateTime, no PERNR", async () => {
    fabricQuery.mockResolvedValue({
      confirmations: {
        items: [
          { CONF_NO: "70000001", CONF_COUNTER: "00000001", WORK_CENTER: "90100001", YIELD_QTY: 6, SCRAP_QTY: 1, POSTING_DATE: "2026-11-30T00:00:00Z", ENTERED_AT: "2026-11-30T09:40:00Z", EARNED_MIN: 72, IS_NO_STD_TIME: 0 },
        ],
        endCursor: null,
        hasNextPage: false,
      },
    });
    const rows = await listShopFloorConfirmations("90100001", "2026-11-17");
    const [query, vars] = fabricQuery.mock.calls[0] as [string, Record<string, unknown>];
    expect(query).toContain("confirmations(first: 5000, after: $after, filter: { WORK_CENTER: { eq: $wc }, POSTING_DATE: { gte: $since } })");
    expect(query).toContain("$since: DateTime");
    expect(query).not.toContain("PERNR");
    expect(vars).toMatchObject({ wc: "90100001", since: "2026-11-17T00:00:00Z" });
    expect(rows[0]).toMatchObject({ key: "70000001-00000001", good: 6, scrap: 1, postingDate: "2026-11-30", earnedMinutes: 72 });
  });
});
describe("last confirmation per op", () => {
  it("asks `confirmations` 100 keys at a time for ORDER_OP_KEY and ENTERED_AT, keeping each op's latest as plant time", async () => {
    fabricQuery.mockImplementation(async (_q: string, vars: { k: string[] }) => ({
      confirmations: {
        items: vars.k.includes("K1")
          ? [
              { ORDER_OP_KEY: "K1", ENTERED_AT: "2026-11-09T14:00:00Z" },
              { ORDER_OP_KEY: "K1", ENTERED_AT: "2026-11-02T09:00:00Z" },
            ]
          : [],
        endCursor: null,
        hasNextPage: false,
      },
    }));
    const keys = ["K1", ...Array.from({ length: 150 }, (_, i) => `Z${i}`)];
    const last = await listLastConfirmations(keys);
    expect(fabricQuery).toHaveBeenCalledTimes(2); // 151 keys → two requests
    const [query, vars] = fabricQuery.mock.calls[0] as [string, { k: string[] }];
    expect(query).toContain("confirmations(first: 5000, after: $after, filter: { ORDER_OP_KEY: { in: $k } })");
    expect(query).toContain("items { ORDER_OP_KEY ENTERED_AT }");
    expect(vars.k).toHaveLength(100);
    // 2:00 PM in Girard is 19:00 UTC, whatever the stray Z says.
    expect(last.get("K1")?.toISOString()).toBe("2026-11-09T19:00:00.000Z");
    expect(last.has("Z0")).toBe(false);
  });
});
describe("SAP's work center capacity", () => {
  it("reads `wc_capacities` and keeps each work center's LABOR shift", async () => {
    fabricQuery.mockResolvedValue({
      wc_capacities: {
        items: [
          { WORK_CENTER: "90100001", IS_LABOR_CAPACITY: 0, HAS_SHIFT_TIMES: 1, SHIFT_START_MIN: 0, SHIFT_END_MIN: 1440, IS_24H: 1, WORK_MIN_PER_DAY: 1440, NUM_CAPACITIES: 1 },
          { WORK_CENTER: "90100001", IS_LABOR_CAPACITY: 1, HAS_SHIFT_TIMES: 1, SHIFT_START_MIN: 420, SHIFT_END_MIN: 1650, IS_24H: 0, BREAK_MIN: 50, WORK_MIN_PER_DAY: 1180, NUM_CAPACITIES: 3 },
        ],
        endCursor: null,
        hasNextPage: false,
      },
    });
    const cap = await listWorkCenterCapacity();
    const query = fabricQuery.mock.calls[0][0] as string;
    expect(query).toContain("wc_capacities(first: 5000, after: $after)");
    for (const f of ["SHIFT_START_MIN", "SHIFT_END_MIN", "WORK_MIN_PER_DAY", "NUM_CAPACITIES", "HAS_SHIFT_TIMES", "IS_LABOR_CAPACITY"]) {
      expect(query).toContain(f);
    }
    expect(cap.get("90100001")).toMatchObject({ people: 3, shift: { window: { start: 420, end: 210 }, breakMinutes: 50 } });
  });
});
describe("work centers and status", () => {
  it("reads `work_centers`", async () => {
    fabricQuery.mockResolvedValue({
      work_centers: { items: [{ WORK_CENTER: "90100001", WORK_CENTER_NAME: "" }], endCursor: null, hasNextPage: false },
    });
    expect(await listShopFloorWorkCenters()).toEqual([{ code: "90100001", name: "90100001" }]);
    expect(fabricQuery.mock.calls[0][0]).toContain("work_centers(first: 5000, after: $after)");
  });

  it("reads `vw_board_statuses`, taking LAST_LOAD_UTC as real UTC", async () => {
    fabricQuery.mockResolvedValue({
      vw_board_statuses: { items: [{ LAST_LOAD_UTC: "2026-11-12T11:05:46Z", LAST_STATUS: "OK", SCHEDULE_ROWS: 11377 }] },
    });
    const s = await getShopFloorBoardStatus();
    expect(fabricQuery.mock.calls[0][0]).toContain("vw_board_statuses");
    expect(s.lastLoad?.toISOString()).toBe("2026-11-12T11:05:46.000Z");
    expect(s.scheduleRows).toBe(11377);
  });
});

describe("findShopFloorEmployee", () => {
  it("asks for ONE employee by number, the number as a String variable", async () => {
    fabricQuery.mockResolvedValue({
      tbl_arc_employees: { items: [{ EMPLOYEE_NUMBER: "900101", EMPLOYEE_NAME: " Pat Example " }] },
    });

    expect(await findShopFloorEmployee("900101")).toEqual({ number: "900101", name: "Pat Example" });

    const [query, vars] = fabricQuery.mock.calls[0];
    expect(query).toContain("$n: String!");
    expect(query).toContain("tbl_arc_employees(first: 1, filter: { EMPLOYEE_NUMBER: { eq: $n } })");
    expect(query).not.toContain("900101");
    expect(vars).toEqual({ n: "900101" });
  });

  it("is null when nobody has that number", async () => {
    fabricQuery.mockResolvedValue({ tbl_arc_employees: { items: [] } });
    expect(await findShopFloorEmployee("000000")).toBeNull();
  });
});

describe("describeShopFloorFailure", () => {
  it("says a refused account apart from a missing consent and an outage", () => {
    expect(describeShopFloorFailure(new FabricAuthError("x", "needs-consent"))).toMatch(/hasn't been given Fabric access/);
    expect(
      describeShopFloorFailure(new FabricRequestError("x", "http", { status: 403 })),
    ).toMatch(/ask an admin for access/);
    expect(describeShopFloorFailure(new Error("network"))).toBe("Couldn't reach SAP just now.");
  });
});

describe("order priority and build requests (12-02)", () => {
  it("every schedule read asks for the order priority code and its three flags", async () => {
    fabricQuery.mockResolvedValue({ schedules: { items: [{ ...row("a"), ORDER_PRIORITY: "M", IS_PRIORITY_M: 1 }], hasNextPage: false } });
    const [op] = await listShopFloorSchedule();
    const query: string = fabricQuery.mock.calls[0][0];
    for (const f of ["ORDER_PRIORITY", "IS_HOT", "IS_PRIORITY_M", "IS_BUILD_REQUEST"]) expect(query).toContain(f);
    expect([op.orderPriority, op.priorityM]).toEqual(["M", true]);
    fabricQuery.mockClear();
    await listShopFloorWorkCenterOps("90100001");
    expect(fabricQuery.mock.calls[0][0]).toContain("IS_HOT");
  });

  it("reads `build_request_ops` whole — the name proven live on 2026-12-02", async () => {
    fabricQuery.mockResolvedValue({
      build_request_ops: {
        items: [{ ORDER_OP_KEY: "k1", ORDER_NO: "1009", ORDER_STATE: "released", OPERATION: "0010", OP_STATE: "done", DONE_SOURCE: "status" }],
        hasNextPage: false,
      },
    });
    const [op] = await listBuildRequestOps();
    const query: string = fabricQuery.mock.calls[0][0];
    expect(query).toMatch(/build_request_ops\(first: 5000/);
    for (const f of ["ORDER_STATE", "OP_STATE", "DONE_SOURCE", "IS_ORDER_STALE", "LAST_CONFIRMED_AT", "IS_NON_WORK"]) {
      expect(query).toContain(f);
    }
    // States are compared upper case, whatever Fabric sends.
    expect([op.orderState, op.opState, op.doneSource]).toEqual(["RELEASED", "DONE", "STATUS"]);
  });
});

describe("the Orders view's reads", () => {
  it("an order's other steps can be read with every column", async () => {
    fabricQuery.mockResolvedValue({ schedules: { items: [row("a")], hasNextPage: false } });
    await listShopFloorOrderOps(["1009100101"], true);
    expect(fabricQuery.mock.calls[0][0]).toContain("OPERATION_TEXT");
    fabricQuery.mockClear();
    await listShopFloorOrderOps(["1009100101"]);
    expect(fabricQuery.mock.calls[0][0]).not.toContain("OPERATION_TEXT");
  });

  it("confirmations by ORDER, 100 a request, the orders as a variable", async () => {
    fabricQuery.mockResolvedValue({
      confirmations: {
        items: [{ ORDER_OP_KEY: "k", ORDER_NO: "1", OPERATION: "0010", WORK_CENTER: "W", YIELD_QTY: 4, IS_FINAL: 1, ENTERED_AT: "2026-12-01T09:00:00Z" }],
        hasNextPage: false,
      },
    });
    const orders = Array.from({ length: 150 }, (_, i) => String(1000 + i));
    const out = await listOrderConfirmations(orders);
    expect(fabricQuery).toHaveBeenCalledTimes(2);
    const [query, vars] = fabricQuery.mock.calls[0];
    expect(query).toMatch(/confirmations\(first: 5000, after: \$after, filter: \{ ORDER_NO: \{ in: \$o \} \}\)/);
    expect(vars.o).toHaveLength(100);
    expect(out[0]).toMatchObject({ orderNo: "1", operation: "0010", yieldQty: 4, isFinal: true });
    expect(await listOrderConfirmations([])).toEqual([]);
  });
});

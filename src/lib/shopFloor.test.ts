import { describe, expect, it } from "vitest";
import {
  boardRank,
  countOps,
  hiddenOnKiosk,
  isLoadStale,
  jobTiming,
  lateBand,
  lateDays,
  minutesSinceLoad,
  nextLoadCheckMs,
  nextUp,
  kioskOps,
  orderPriorityText,
  orderTypeLabel,
  isKioskOrderType,
  shopFloorOpMapper,
  recentlyFinishedKeys,
  shopFloorStatus,
  summarizeWorkCenters,
  toShopFloorBoardStatus,
  toShopFloorOp,
  withoutRecentlyFinished,
  type ShopFloorOp,
  type ShopFloorScheduleRow,
} from "./shopFloor";

// The board rules (APP_CONTRACT §4, with Tim's 2026-11-12 changes: Running is
// a badge scan only, late is the ORDER's due date). All values invented.

// Tue Nov 10 2026, 2:47 PM at the plant (EST).
const NOW = new Date("2026-11-10T19:47:00Z");

let n = 0;
function op(over: Partial<ShopFloorScheduleRow> = {}): ShopFloorOp {
  n++;
  return toShopFloorOp(
    {
      ORDER_OP_KEY: `00100000${n}-00000001`,
      ORDER_NO: `100000${n}`,
      OPERATION: "0010",
      WORK_CENTER: "90100001",
      SCHED_START: "2026-11-10T16:00:00Z", // 4 PM plant, later today
      ORDER_DUE_DATE: "2026-11-20T00:00:00Z", // not due yet
      IS_MISSING_PARTS: 0,
      IS_PARTIALLY_CONFIRMED: 0,
      IS_STALE: 0,
      IS_NON_WORK: 0,
      IS_QTY_COMPLETE: 0,
      IS_WAITING_ON_PREV_OP: 0,
      SAP_QUEUE_SEQ: 1,
      ...over,
    },
    n,
  );
}

describe("toShopFloorOp", () => {
  it("reads SCHED_START as plant time, not UTC", () => {
    expect(op({ SCHED_START: "2026-11-10T14:30:00Z" }).schedStart?.toISOString()).toBe("2026-11-10T19:30:00.000Z");
  });

  it("reads 0/1 flags and keeps a blank WAITING_ON_OP as null", () => {
    const o = op({ IS_MISSING_PARTS: 1, WAITING_ON_OP: "" });
    expect(o.missingParts).toBe(true);
    expect(o.partiallyConfirmed).toBe(false);
    expect(o.waitingOnOp).toBeNull();
  });

  it("takes the planner's basic finish as the due date when Fabric has it, else SAP's scheduled finish", () => {
    expect(op({ ORDER_DUE_DATE: "2026-12-01T00:00:00Z" }).orderDueDate).toBe("2026-12-01");
    expect(op({ ORDER_DUE_DATE: "2026-12-01T00:00:00Z", ORDER_BASIC_FINISH: "2026-11-20T00:00:00Z" }).orderDueDate).toBe(
      "2026-11-20",
    );
  });
});

describe("shopFloorStatus — first match wins", () => {
  it("Running is a badge scan only", () => {
    const o = op();
    expect(shopFloorStatus(o, new Set([o.key]))).toBe("running");
    // A claim wins over anything SAP says.
    const p = op({ IS_PARTIALLY_CONFIRMED: 1, IS_MISSING_PARTS: 1 });
    expect(shopFloorStatus(p, new Set([p.key]))).toBe("running");
  });

  it("a SAP partial confirmation with no claim is Started in SAP — not Running", () => {
    expect(shopFloorStatus(op({ IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null }))).toBe("sap-started");
  });

  it("missing parts and waiting come before Started in SAP — they're what's stopping it", () => {
    expect(shopFloorStatus(op({ IS_PARTIALLY_CONFIRMED: 1, IS_MISSING_PARTS: 1 }))).toBe("missing-parts");
    expect(shopFloorStatus(op({ IS_PARTIALLY_CONFIRMED: 1, IS_WAITING_ON_PREV_OP: 1 }))).toBe("waiting");
  });

  it("then queued, then other", () => {
    expect(shopFloorStatus(op({ IS_MISSING_PARTS: 1, IS_WAITING_ON_PREV_OP: 1 }))).toBe("missing-parts");
    expect(shopFloorStatus(op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }))).toBe("waiting");
    expect(shopFloorStatus(op())).toBe("queued");
    expect(shopFloorStatus(op({ SAP_QUEUE_SEQ: null }))).toBe("other");
  });
});

describe("jobTiming — red Late (order past due) vs amber Behind (op start passed)", () => {
  it("is nothing for a queued job not yet started and not yet due", () => {
    expect(jobTiming(op(), NOW)).toBeNull();
  });

  it("is Behind when the op start has passed but the order isn't due — 0 = earlier today", () => {
    expect(jobTiming(op({ SCHED_START: "2026-11-10T14:30:00Z" }), NOW)).toEqual({ kind: "behind", days: 0 });
    expect(jobTiming(op({ SCHED_START: "2026-11-07T23:00:00Z" }), NOW)).toEqual({ kind: "behind", days: 3 });
  });

  it("is Late when the ORDER's due date has passed, counted from the due date", () => {
    const o = op({ SCHED_START: "2026-10-02T14:36:00Z", ORDER_DUE_DATE: "2026-11-07T00:00:00Z" });
    expect(jobTiming(o, NOW)).toEqual({ kind: "late", days: 3 });
    expect(lateDays(o, NOW)).toBe(3);
  });

  it("an order due TODAY isn't late yet", () => {
    expect(jobTiming(op({ ORDER_DUE_DATE: "2026-11-10T00:00:00Z" }), NOW)).toBeNull();
  });

  it("never applies to a job that isn't queued — running, Started in SAP, waiting or missing parts", () => {
    const past = { SCHED_START: "2026-11-01T08:00:00Z", ORDER_DUE_DATE: "2026-11-02T00:00:00Z" };
    const claimed = op(past);
    expect(jobTiming(claimed, NOW, new Set([claimed.key]))).toBeNull();
    expect(jobTiming(op({ ...past, IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null }), NOW)).toBeNull();
    expect(jobTiming(op({ ...past, IS_MISSING_PARTS: 1 }), NOW)).toBeNull();
    expect(jobTiming(op({ ...past, IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }), NOW)).toBeNull();
  });

  it("bands late days: 1–3 / 4+", () => {
    expect(lateBand(1)).toBe("1-3");
    expect(lateBand(3)).toBe("1-3");
    expect(lateBand(4)).toBe("4+");
  });
});

describe("nextUp", () => {
  it("is the lowest SAP_QUEUE_SEQ with no claim", () => {
    const a = op({ SAP_QUEUE_SEQ: 2 });
    const b = op({ SAP_QUEUE_SEQ: 1 });
    expect(nextUp([a, b])?.key).toBe(b.key);
    expect(nextUp([a, b], new Set([b.key]))?.key).toBe(a.key);
  });

  it("skips non-work, qty-complete and old ops", () => {
    const real = op({ SAP_QUEUE_SEQ: 9 });
    const ops = [op({ IS_NON_WORK: 1 }), op({ IS_QTY_COMPLETE: 1 }), op({ IS_STALE: 1 }), real];
    expect(nextUp(ops)?.key).toBe(real.key);
  });

  it("is null with nothing queued", () => {
    expect(nextUp([op({ IS_MISSING_PARTS: 1 })])).toBeNull();
  });
});

describe("countOps", () => {
  it("counts each status, late (by order) and behind (by op start), and old ops apart", () => {
    const claimedOp = op();
    const c = countOps(
      [
        claimedOp, // running (a claim)
        op({ IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null }), // started in SAP
        op(), // queued, nothing wrong
        op({ SCHED_START: "2026-11-10T14:30:00Z" }), // behind
        op({ SCHED_START: "2026-11-01T08:00:00Z", ORDER_DUE_DATE: "2026-11-08T00:00:00Z" }), // late 2 days
        op({ SCHED_START: "2026-10-02T08:00:00Z", ORDER_DUE_DATE: "2026-10-20T00:00:00Z" }), // late 21 days
        op({ IS_MISSING_PARTS: 1 }),
        op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }),
        op({ SAP_QUEUE_SEQ: null }),
        op({ IS_STALE: 1, IS_PARTIALLY_CONFIRMED: 1 }), // old wins
        op({ IS_NON_WORK: 1 }), // never counted
        op({ IS_QTY_COMPLETE: 1 }), // never counted
      ],
      NOW,
      new Set([claimedOp.key]),
    );
    expect(c).toEqual({
      running: 1,
      queued: 4,
      late: 2,
      late1to3: 1,
      late4plus: 1,
      atRisk: 0,
      behind: 1,
      sapStarted: 1,
      // Not looked up: neither active nor idle.
      sapActive: 0,
      sapIdle: 0,
      missingParts: 1,
      waiting: 1,
      other: 1,
      old: 1,
      hot: 0,
      hotStuck: 0,
      priorityM: 0,
      otherOrderType: 0,
    });
  });
});

describe("recently finished on a board", () => {
  it("only a real finish hides a job — switched / released / stale left it undone", () => {
    const keys = recentlyFinishedKeys([
      { orderOpKey: "a", finishReason: "finished" },
      { orderOpKey: "b", finishReason: "switched" },
      { orderOpKey: "c", finishReason: "released" },
    ]);
    expect([...keys]).toEqual(["a"]);
  });

  it("hides it until SAP confirms it — unless somebody starts it again", () => {
    const a = op();
    const b = op();
    expect(withoutRecentlyFinished([a, b], new Set([a.key]))).toEqual([b]);
    expect(withoutRecentlyFinished([a, b], new Set([a.key]), new Set([a.key]))).toEqual([a, b]);
  });
});

describe("summarizeWorkCenters", () => {
  it("lists every work center, adds any the schedule names that the list doesn't, sorted by code", () => {
    const orphan = op({ WORK_CENTER: "STRM", WORK_CENTER_NAME: "" });
    const ops = [op({ WORK_CENTER: "90100002" }), orphan];
    const out = summarizeWorkCenters(ops, [{ code: "90100002", name: "WAVE" }, { code: "90100001", name: "SMT" }], NOW);
    expect(out.map((w) => [w.code, w.name])).toEqual([
      ["90100001", "SMT"],
      ["90100002", "WAVE"],
      ["STRM", "STRM"],
    ]);
    expect(out[0].queued).toBe(0);
    expect(out[0].nextUp).toBeNull();
    expect(out[2].nextUp?.key).toBe(orphan.key);
  });

  it("says whether the next-up job is late or behind", () => {
    const [w] = summarizeWorkCenters(
      [op({ SCHED_START: "2026-11-01T08:00:00Z", ORDER_DUE_DATE: "2026-11-05T00:00:00Z" })],
      [],
      NOW,
    );
    expect(w.nextUpTiming).toEqual({ kind: "late", days: 5 });
  });
});

describe("boardRank", () => {
  it("orders running, the queue by SAP sequence, Started in SAP, waiting, missing parts, other, old", () => {
    const claimedOp = op({ SAP_QUEUE_SEQ: null });
    const ops = [
      op({ IS_STALE: 1 }),
      op({ SAP_QUEUE_SEQ: null }),
      op({ IS_MISSING_PARTS: 1 }),
      op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }),
      op({ IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null }),
      op({ SAP_QUEUE_SEQ: 7 }),
      op({ SAP_QUEUE_SEQ: 2 }),
      claimedOp,
    ];
    const claimed = new Set([claimedOp.key]);
    const sorted = [...ops].sort((a, b) => boardRank(a, claimed) - boardRank(b, claimed));
    expect(sorted.map((o) => ops.indexOf(o))).toEqual([7, 6, 5, 4, 3, 2, 1, 0]);
  });
});

describe("board status", () => {
  it("reads LAST_LOAD_UTC as real UTC and ages it on our clock", () => {
    const s = toShopFloorBoardStatus({ LAST_LOAD_UTC: "2026-11-10T19:30:00Z", LAST_STATUS: "OK" });
    expect(minutesSinceLoad(s, NOW)).toBe(17);
    expect(isLoadStale(s, NOW)).toBe(false);
    expect(isLoadStale(s, new Date("2026-11-10T20:31:00Z"))).toBe(true);
  });

  it("no load at all counts as stale", () => {
    const s = toShopFloorBoardStatus(null);
    expect(s.lastLoad).toBeNull();
    expect(isLoadStale(s, NOW)).toBe(true);
  });
});

describe("nextLoadCheckMs — when to ask whether SAP has reloaded", () => {
  const loaded = new Date("2026-11-12T12:35:20Z");
  const at = (iso: string) => Date.parse(iso);

  it("sleeps until 30 minutes after the last load (+30 s), but never more than 5 minutes at a time", () => {
    expect(nextLoadCheckMs(loaded, at("2026-11-12T12:40:00Z"))).toBe(5 * 60_000);
    expect(nextLoadCheckMs(loaded, at("2026-11-12T13:03:00Z"))).toBe(2 * 60_000 + 50_000); // wakes at 13:05:50
  });

  it("then checks every minute until the next load lands", () => {
    expect(nextLoadCheckMs(loaded, at("2026-11-12T13:06:00Z"))).toBe(60_000);
    expect(nextLoadCheckMs(loaded, at("2026-11-12T15:00:00Z"))).toBe(60_000);
  });

  it("checks every minute when there has never been a load", () => {
    expect(nextLoadCheckMs(null, Date.now())).toBe(60_000);
  });
});

// ---------------------------------------------------------------------------
// Order priority (contract §3 / §4, 12-02): 1 hot, M planners' missing parts
// (hidden on kiosks), B build request; 0 and 3 shown raw.

describe("order priority", () => {
  it("reads the code and its three flags; a blank code is null", () => {
    const hot = op({ ORDER_PRIORITY: "1", IS_HOT: 1 });
    expect([hot.orderPriority, hot.hot, hot.priorityM, hot.buildRequest]).toEqual(["1", true, false, false]);
    const m = op({ ORDER_PRIORITY: "M", IS_PRIORITY_M: 1 });
    expect([m.priorityM, m.hot]).toEqual([true, false]);
    expect(op({ ORDER_PRIORITY: "B", IS_BUILD_REQUEST: 1 }).buildRequest).toBe(true);
    expect(op({ ORDER_PRIORITY: " " }).orderPriority).toBeNull();
    expect(op().orderPriority).toBeNull();
  });

  it("says it the way a supervisor reads it; 0 and 3 stay raw", () => {
    expect(orderPriorityText(op({ ORDER_PRIORITY: "1", IS_HOT: 1 }))).toBe("1 · Hot");
    expect(orderPriorityText(op({ ORDER_PRIORITY: "M", IS_PRIORITY_M: 1 }))).toBe("M · parts (hidden on kiosks)");
    expect(orderPriorityText(op({ ORDER_PRIORITY: "B", IS_BUILD_REQUEST: 1 }))).toBe("B · Build request");
    expect(orderPriorityText(op({ ORDER_PRIORITY: "3" }))).toBe("3");
    expect(orderPriorityText(op())).toBe("");
  });

  it("the kiosk hides an M order nobody is on — kept when claimed or partly confirmed in SAP", () => {
    const m = op({ IS_PRIORITY_M: 1 });
    const mClaimed = op({ IS_PRIORITY_M: 1 });
    const mPartial = op({ IS_PRIORITY_M: 1, IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null });
    const plain = op();
    const claimed = new Set([mClaimed.key]);
    expect(hiddenOnKiosk(m, claimed)).toBe(true);
    expect(hiddenOnKiosk(mClaimed, claimed)).toBe(false);
    expect(hiddenOnKiosk(mPartial, claimed)).toBe(false);
    // Independent of SAP's own missing-parts status.
    expect(hiddenOnKiosk(op({ IS_MISSING_PARTS: 1 }))).toBe(false);
    expect(kioskOps([m, mClaimed, mPartial, plain], claimed)).toEqual([mClaimed, mPartial, plain]);
  });

  it("Next up is never an M order — an M op holding SAP_QUEUE_SEQ 1 gives way to the next one", () => {
    const m = op({ IS_PRIORITY_M: 1, SAP_QUEUE_SEQ: 1 });
    const second = op({ SAP_QUEUE_SEQ: 2 });
    const third = op({ SAP_QUEUE_SEQ: 3 });
    expect(nextUp([third, m, second])?.key).toBe(second.key);
    expect(nextUp([m])).toBeNull();
  });

  it("counts hot work (and how much of it is stuck) and M work; old ops not at all", () => {
    const c = countOps(
      [
        op({ IS_HOT: 1 }),
        op({ IS_HOT: 1, IS_MISSING_PARTS: 1 }),
        op({ IS_HOT: 1, IS_WAITING_ON_PREV_OP: 1, WAITING_ON_OP: "0010" }),
        op({ IS_HOT: 1, IS_STALE: 1 }),
        op({ IS_PRIORITY_M: 1 }),
      ],
      NOW,
    );
    expect([c.hot, c.hotStuck, c.priorityM, c.queued]).toEqual([3, 2, 1, 2]);
  });
});

// ---------------------------------------------------------------------------
// Order type (contract §4 rule 5, 12-03): the kiosks show ZP01 only, filtered on
// ORDER_TYPE (never the control key); started work stays; supervisors see all.

describe("order type", () => {
  it("reads the order type; ZP01 and a blank type are kiosk types, others aren't", () => {
    expect([op({ ORDER_TYPE: "ZP01" }).orderType, op({ ORDER_TYPE: "ZP01" }).kioskOrderType]).toEqual(["ZP01", true]);
    expect(op({ ORDER_TYPE: "ZPD1" }).kioskOrderType).toBe(false);
    expect(op({ ORDER_TYPE: "ZPR2" }).kioskOrderType).toBe(false);
    // Missing data must not empty a kiosk.
    expect([op().orderType, op().kioskOrderType]).toEqual([null, true]);
  });

  it("filters on ORDER_TYPE, never on the control key (which can also read ZP01)", () => {
    const proto = op({ ORDER_TYPE: "ZPD1", CONTROL_KEY: "ZP01" });
    expect(proto.kioskOrderType).toBe(false);
    expect(op({ ORDER_TYPE: "ZP01", CONTROL_KEY: "ZP03" }).kioskOrderType).toBe(true);
  });

  it("the configured list widens it, case and spaces aside", () => {
    const row = { ORDER_OP_KEY: "k", ORDER_TYPE: "ZPD1" };
    expect(shopFloorOpMapper(["ZP01", " zpd1 "])(row, 1).kioskOrderType).toBe(true);
    expect(shopFloorOpMapper(["ZP01"])(row, 1).kioskOrderType).toBe(false);
    expect(isKioskOrderType("zp01", ["ZP01"])).toBe(true);
  });

  it("the kiosk hides another order type nobody is on — kept when claimed or partly confirmed in SAP", () => {
    const proto = op({ ORDER_TYPE: "ZPD1" });
    const protoClaimed = op({ ORDER_TYPE: "ZPD1" });
    const protoPartial = op({ ORDER_TYPE: "ZPD1", IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null });
    const prod = op({ ORDER_TYPE: "ZP01" });
    const claimed = new Set([protoClaimed.key]);
    expect(hiddenOnKiosk(proto, claimed)).toBe(true);
    expect(kioskOps([proto, protoClaimed, protoPartial, prod], claimed)).toEqual([protoClaimed, protoPartial, prod]);
  });

  it("Next up skips another order type, on every screen", () => {
    const proto = op({ ORDER_TYPE: "ZPD1", SAP_QUEUE_SEQ: 1 });
    const prod = op({ ORDER_TYPE: "ZP01", SAP_QUEUE_SEQ: 2 });
    expect(nextUp([proto, prod])?.key).toBe(prod.key);
    expect(nextUp([proto])).toBeNull();
  });

  it("counts other order types apart from M orders, each op once", () => {
    const c = countOps(
      [
        op({ ORDER_TYPE: "ZPD1" }),
        op({ ORDER_TYPE: "ZPR2" }),
        op({ ORDER_TYPE: "ZPD1", IS_PRIORITY_M: 1 }),
        op({ ORDER_TYPE: "ZP01" }),
      ],
      NOW,
    );
    expect([c.otherOrderType, c.priorityM, c.queued]).toEqual([2, 1, 4]);
  });

  it("names the types it knows; the rest stay raw", () => {
    expect(orderTypeLabel("ZPR2")).toBe("ZPR2 · Repair");
    expect(orderTypeLabel("ZP01")).toBe("ZP01 · Production");
    expect(orderTypeLabel("ZPD1")).toBe("ZPD1 · Prototype");
    expect(orderTypeLabel("ZXX9")).toBe("ZXX9");
  });
});

import { describe, expect, it } from "vitest";
import {
  boardRank,
  countOps,
  isLoadStale,
  lateBand,
  lateDays,
  minutesSinceLoad,
  nextLoadCheckMs,
  nextUp,
  shopFloorStatus,
  summarizeWorkCenters,
  toShopFloorBoardStatus,
  toShopFloorOp,
  type ShopFloorOp,
  type ShopFloorScheduleRow,
} from "./shopFloor";

// The board rules (APP_CONTRACT §4). All values invented.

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
});

describe("shopFloorStatus — first match wins", () => {
  it("a claim or a SAP partial confirmation is Running", () => {
    expect(shopFloorStatus(op({ IS_PARTIALLY_CONFIRMED: 1, IS_MISSING_PARTS: 1 }))).toBe("running");
    const o = op();
    expect(shopFloorStatus(o, new Set([o.key]))).toBe("running");
  });

  it("then missing parts, waiting, queued, other", () => {
    expect(shopFloorStatus(op({ IS_MISSING_PARTS: 1, IS_WAITING_ON_PREV_OP: 1 }))).toBe("missing-parts");
    expect(shopFloorStatus(op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }))).toBe("waiting");
    expect(shopFloorStatus(op())).toBe("queued");
    expect(shopFloorStatus(op({ SAP_QUEUE_SEQ: null }))).toBe("other");
  });
});

describe("lateDays", () => {
  it("is null for a queued job not yet due", () => {
    expect(lateDays(op(), NOW)).toBeNull();
  });

  it("is 0 for a job due earlier today", () => {
    expect(lateDays(op({ SCHED_START: "2026-11-10T14:30:00Z" }), NOW)).toBe(0);
  });

  it("counts plant calendar days", () => {
    expect(lateDays(op({ SCHED_START: "2026-11-07T23:00:00Z" }), NOW)).toBe(3);
    expect(lateDays(op({ SCHED_START: "2026-10-02T14:36:00Z" }), NOW)).toBe(39);
  });

  it("is never late when it isn't queued — running, waiting or missing parts", () => {
    const past = { SCHED_START: "2026-11-01T08:00:00Z" };
    expect(lateDays(op({ ...past, IS_PARTIALLY_CONFIRMED: 1 }), NOW)).toBeNull();
    expect(lateDays(op({ ...past, IS_MISSING_PARTS: 1 }), NOW)).toBeNull();
    expect(lateDays(op({ ...past, IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }), NOW)).toBeNull();
  });

  it("bands: today / 1–3 / 4+", () => {
    expect(lateBand(0)).toBe("today");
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
  it("counts each status, the late bands, and old ops apart from everything else", () => {
    const c = countOps(
      [
        op({ IS_PARTIALLY_CONFIRMED: 1 }),
        op(), // queued, not late
        op({ SCHED_START: "2026-11-10T14:30:00Z" }), // late today
        op({ SCHED_START: "2026-11-08T08:00:00Z" }), // 2 days
        op({ SCHED_START: "2026-10-02T08:00:00Z" }), // 39 days
        op({ IS_MISSING_PARTS: 1 }),
        op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }),
        op({ SAP_QUEUE_SEQ: null }),
        op({ IS_STALE: 1, IS_PARTIALLY_CONFIRMED: 1 }), // old wins over running
        op({ IS_NON_WORK: 1 }), // never counted
        op({ IS_QTY_COMPLETE: 1 }), // never counted
      ],
      NOW,
    );
    expect(c).toEqual({
      running: 1,
      sapPartial: 1,
      queued: 4,
      late: 3,
      lateToday: 1,
      late1to3: 1,
      late4plus: 1,
      missingParts: 1,
      waiting: 1,
      other: 1,
      old: 1,
    });
  });

  it("a claimed job is Running but not a SAP partial", () => {
    const o = op();
    const c = countOps([o], NOW, new Set([o.key]));
    expect(c.running).toBe(1);
    expect(c.sapPartial).toBe(0);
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

  it("says how late the next-up job is", () => {
    const [w] = summarizeWorkCenters([op({ SCHED_START: "2026-11-05T08:00:00Z" })], [], NOW);
    expect(w.nextUpLateDays).toBe(5);
  });
});

describe("boardRank", () => {
  it("orders running, then the queue by SAP sequence, waiting, missing parts, other, old", () => {
    const ops = [
      op({ IS_STALE: 1 }),
      op({ SAP_QUEUE_SEQ: null }),
      op({ IS_MISSING_PARTS: 1 }),
      op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null }),
      op({ SAP_QUEUE_SEQ: 7 }),
      op({ SAP_QUEUE_SEQ: 2 }),
      op({ IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null }),
    ];
    const sorted = [...ops].sort((a, b) => boardRank(a) - boardRank(b));
    expect(sorted.map((o) => ops.indexOf(o))).toEqual([6, 5, 4, 3, 2, 1, 0]);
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

import { describe, expect, it } from "vitest";
import { toShopFloorOp, type BoardClaim, type ShopFloorScheduleRow } from "./shopFloor";
import {
  boardActionProblem,
  buildKioskBoard,
  elapsedText,
  timingPill,
  normalizeBadge,
  visibleRunning,
  type BadgeState,
} from "./shopFloorKiosk";

// Values invented. Tue Nov 10 2026, 2:47 PM at the plant (EST).
const NOW = new Date("2026-11-10T19:47:00Z");

let n = 0;
function op(over: Partial<ShopFloorScheduleRow> = {}) {
  n++;
  return toShopFloorOp(
    {
      ORDER_OP_KEY: `k${n}`,
      ORDER_NO: `100${n}`,
      OPERATION: "0010",
      WORK_CENTER: "90100001",
      SCHED_START: "2026-11-10T16:00:00Z",
      ORDER_DUE_DATE: "2026-11-20T00:00:00Z",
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

function claim(key: string, over: Partial<BoardClaim> = {}): BoardClaim {
  return {
    orderOpKey: key,
    orderNo: "9999",
    operation: "0010",
    workCenter: "90100001",
    badgeId: "900101",
    employeeName: "J. Smith",
    startedAt: new Date("2026-11-10T19:09:00Z"),
    ...over,
  };
}

const known: BadgeState = { kind: "known", number: "900101", name: "J. Smith" };

describe("buildKioskBoard", () => {
  it("splits Next up from the queue and sorts each section", () => {
    const q3 = op({ SAP_QUEUE_SEQ: 3 });
    const q1 = op({ SAP_QUEUE_SEQ: 1 });
    const q2 = op({ SAP_QUEUE_SEQ: 2 });
    const sap = op({ IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null });
    const wait = op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null, WAITING_ON_OP: "0010" });
    const mspt = op({ IS_MISSING_PARTS: 1 });
    const old = op({ IS_STALE: 1, SAP_QUEUE_SEQ: null });
    const b = buildKioskBoard([q3, q1, q2, sap, wait, mspt, old], NOW);

    expect(b.nextUp?.key).toBe(q1.key);
    expect(b.queue.map((o) => o.key)).toEqual([q2.key, q3.key]);
    // A SAP partial with nobody on it is Started in SAP — not Running.
    expect(b.running).toEqual([]);
    expect(b.sapStarted.map((o) => o.key)).toEqual([sap.key]);
    expect(b.waiting.map((o) => o.key)).toEqual([wait.key]);
    expect(b.missingParts.map((o) => o.key)).toEqual([mspt.key]);
    // Old orders never reach the kiosk, not even in the counts.
    expect(b.counts.old).toBe(0);
    expect(b.counts.queued).toBe(3);
  });

  it("a claimed job is Running with its operator, and leaves the queue", () => {
    const a = op({ SAP_QUEUE_SEQ: 1 });
    const b2 = op({ SAP_QUEUE_SEQ: 2 });
    const b = buildKioskBoard([a, b2], NOW, [claim(a.key)]);
    expect(b.nextUp?.key).toBe(b2.key);
    expect(b.running).toHaveLength(1);
    expect(b.running[0]).toMatchObject({ key: a.key, op: a, claim: { employeeName: "J. Smith" } });
    expect(b.counts).toMatchObject({ running: 1, queued: 1 });
  });

  it("keeps a claim whose op SAP has dropped, so it can still be finished", () => {
    const b = buildKioskBoard([], NOW, [claim("gone", { orderNo: "1234", operation: "0040" })]);
    expect(b.running).toEqual([expect.objectContaining({ key: "gone", orderNo: "1234", operation: "0040", op: null })]);
    expect(b.counts.running).toBe(1);
  });

  it("hides a job finished on a board in the last day — unless it's been started again", () => {
    const done = op({ SAP_QUEUE_SEQ: 1 });
    const again = op({ SAP_QUEUE_SEQ: 2 });
    const finished = new Set([done.key, again.key]);
    const b = buildKioskBoard([done, again], NOW, [claim(again.key)], finished);
    expect(b.nextUp).toBeNull();
    expect(b.running.map((e) => e.key)).toEqual([again.key]);
  });
});

describe("timingPill / elapsedText", () => {
  it("red when the order is past due, amber 'Behind' when only the op start has passed", () => {
    expect(timingPill(op({ ORDER_DUE_DATE: "2026-11-07T00:00:00Z" }), NOW)).toMatchObject({ kind: "late", text: "3 d late" });
    expect(timingPill(op({ SCHED_START: "2026-11-10T14:00:00Z" }), NOW)).toMatchObject({ kind: "behind", text: "Behind" });
    expect(timingPill(op({ SCHED_START: "2026-11-07T08:00:00Z" }), NOW)).toMatchObject({ text: "Behind 3 d" });
    expect(timingPill(op(), NOW)).toBeNull();
  });

  it("says how long a job has run", () => {
    expect(elapsedText(new Date("2026-11-10T19:09:00Z"), NOW)).toBe("38 m");
    expect(elapsedText(new Date("2026-11-10T18:05:00Z"), NOW)).toBe("1 h 42 m");
    expect(elapsedText(null, NOW)).toBe("");
  });
});

describe("normalizeBadge", () => {
  it("drops the scanner's whitespace and pads a dropped leading zero back to six digits", () => {
    expect(normalizeBadge(" 900101\r\n")).toBe("900101");
    expect(normalizeBadge("12345")).toBe("012345");
  });

  it("refuses anything that isn't up to six digits", () => {
    expect(normalizeBadge("")).toBeNull();
    expect(normalizeBadge("ABC123")).toBeNull();
    expect(normalizeBadge("1234567")).toBeNull();
  });
});

describe("boardActionProblem", () => {
  const t = (o = op(), c: BoardClaim | null = null) => ({ op: o, claim: c });

  it("asks for a job, then a badge, then a recognised badge", () => {
    expect(boardActionProblem("start", null, known)).toBe("Tap a job first");
    expect(boardActionProblem("start", t(), { kind: "none" })).toBe("Scan your badge, then press Start");
    expect(boardActionProblem("finish", t(), { kind: "none" })).toBe("Scan your badge, then press Finish");
    expect(boardActionProblem("start", t(), { kind: "unknown", number: "000001" })).toMatch(/isn't recognised/);
    expect(boardActionProblem("start", t(), { kind: "checking", number: "000001" })).toMatch(/Checking/);
  });

  it("Start: a queued job nobody has, or one Started in SAP (scanning in takes it over)", () => {
    expect(boardActionProblem("start", t(), known)).toBeNull();
    expect(boardActionProblem("start", t(op({ IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null })), known)).toBeNull();
    expect(boardActionProblem("start", t(op({ IS_MISSING_PARTS: 1 })), known)).toBe("This job is missing parts");
    expect(
      boardActionProblem("start", t(op({ IS_WAITING_ON_PREV_OP: 1, SAP_QUEUE_SEQ: null, WAITING_ON_OP: "0020" })), known),
    ).toBe("This job is waiting on op 0020");
    expect(boardActionProblem("start", t(op({ SAP_QUEUE_SEQ: null })), known)).toMatch(/isn't in SAP's queue/);
    const o = op();
    expect(boardActionProblem("start", t(o, claim(o.key, { employeeName: "M. Lopez" })), known)).toBe(
      "Already started by M. Lopez",
    );
  });

  it("Finish: only a board-started job, and only by the operator who started it", () => {
    expect(boardActionProblem("finish", t(), known)).toBe("Only a running job can be finished");
    expect(boardActionProblem("finish", t(op({ IS_PARTIALLY_CONFIRMED: 1 })), known)).toMatch(/started in SAP/);
    const o = op();
    expect(boardActionProblem("finish", t(o, claim(o.key)), known)).toBeNull();
    expect(boardActionProblem("finish", t(o, claim(o.key, { badgeId: "900102", employeeName: "M. Lopez" })), known)).toBe(
      "Only M. Lopez can finish this job",
    );
    // A claim whose op SAP already dropped can still be finished.
    expect(boardActionProblem("finish", { op: null, claim: claim("gone") }, known)).toBeNull();
  });
});

describe("visibleRunning", () => {
  const running = [1, 2, 3, 4, 5].map(() => op({ IS_PARTIALLY_CONFIRMED: 1 }));

  it("always shows two when there are at least two, the rest behind 'more'", () => {
    const { shown, more } = visibleRunning(running, null);
    expect(shown.map((o) => o.key)).toEqual([running[0].key, running[1].key]);
    expect(more).toBe(3);
    expect(visibleRunning(running.slice(0, 2), null)).toEqual({ shown: running.slice(0, 2), more: 0 });
    expect(visibleRunning(running.slice(0, 1), null).shown).toHaveLength(1);
  });

  it("a job picked from the list takes the second slot, so it's the one outlined", () => {
    const { shown, more } = visibleRunning(running, running[4].key);
    expect(shown.map((o) => o.key)).toEqual([running[0].key, running[4].key]);
    expect(more).toBe(3);
  });
});

describe("buildKioskBoard — order types (contract §4 rule 5, 12-03)", () => {
  it("drops another order type before anything is counted; keeps one somebody started", () => {
    const proto = op({ ORDER_TYPE: "ZPD1", SAP_QUEUE_SEQ: 1, ORDER_DUE_DATE: "2026-11-01T00:00:00Z" });
    const started = op({ ORDER_TYPE: "ZPR2", IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null });
    const second = op({ ORDER_TYPE: "ZP01", SAP_QUEUE_SEQ: 2 });
    const board = buildKioskBoard([proto, started, second], NOW);
    expect(board.nextUp?.key).toBe(second.key);
    // proto was queued AND late — neither counts; the started repair still shows.
    expect(board.counts).toMatchObject({ queued: 1, late: 0, otherOrderType: 1 });
    expect(board.counts.sapStarted).toBe(1);
  });
});

describe("buildKioskBoard — M orders (contract §4 rule 4, 12-02)", () => {
  it("drops an M order before anything is counted: Next up is the next visible job, the tiles leave it out", () => {
    const m = op({ IS_PRIORITY_M: 1, SAP_QUEUE_SEQ: 1, ORDER_DUE_DATE: "2026-11-01T00:00:00Z" });
    const second = op({ SAP_QUEUE_SEQ: 2 });
    const third = op({ SAP_QUEUE_SEQ: 3 });
    const board = buildKioskBoard([m, second, third], NOW);
    expect(board.nextUp?.key).toBe(second.key);
    expect(board.queue.map((o) => o.key)).toEqual([third.key]);
    // m was queued AND late — neither counts on the kiosk.
    expect(board.counts).toMatchObject({ queued: 2, late: 0, priorityM: 0 });
  });

  it("keeps an M job somebody is on: running from a claim, or started in SAP", () => {
    const claimed = op({ IS_PRIORITY_M: 1, SAP_QUEUE_SEQ: 1 });
    const partial = op({ IS_PRIORITY_M: 1, IS_PARTIALLY_CONFIRMED: 1, SAP_QUEUE_SEQ: null });
    const board = buildKioskBoard([claimed, partial], NOW, [claim(claimed.key)]);
    expect(board.running.map((e) => e.key)).toEqual([claimed.key]);
    expect(board.sapStarted.map((o) => o.key)).toEqual([partial.key]);
    expect(board.nextUp).toBeNull();
  });
});

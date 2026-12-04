import { describe, expect, it } from "vitest";
import { boardRank, countOps, toShopFloorOp, type ShopFloorScheduleRow } from "./shopFloor";
import {
  activeInSapSince,
  idleInSapText,
  needsSapActivity,
  sapActivityFor,
  startedInSapLabel,
  withSapActivity,
} from "./shopFloorSapActivity";

// Started in SAP — active or idle by the last confirmation. Values invented.
// Plant time is America/New_York; Tue 10 Nov 2026.

const NOW = new Date("2026-11-10T19:47:00Z"); // Tue 2:47 PM plant

let n = 1;
const op = (over: Partial<ShopFloorScheduleRow> = {}) =>
  toShopFloorOp({
    ORDER_OP_KEY: `K${n++}`,
    ORDER_NO: "1000",
    OPERATION: "0010",
    WORK_CENTER: "WC1",
    IS_PARTIALLY_CONFIRMED: 1,
    SCHED_START: "2026-11-02T06:00:00Z",
    ...over,
  }, n);

describe("the active window", () => {
  it("is today and the two previous working days — SAP's calendar where it says, else Mon–Fri", () => {
    expect(activeInSapSince("2026-11-10")).toBe("2026-11-06"); // Tue → Fri, Mon
    expect(activeInSapSince("2026-11-09")).toBe("2026-11-05"); // Mon → Thu, Fri
    const cal = new Map([
      ["2026-11-09", true],
      ["2026-11-06", false], // a plant holiday
      ["2026-11-05", true],
    ]);
    expect(activeInSapSince("2026-11-10", cal)).toBe("2026-11-05");
  });

  it("a confirmation on or after that plant day is active; older, or none, is idle", () => {
    // Fri 6 Nov 00:30 plant time (05:30 UTC) is inside; Thu 5 Nov 11:30 PM plant (6 Nov 04:30 UTC) is not.
    expect(sapActivityFor(new Date("2026-11-06T05:30:00Z"), "2026-11-06")).toBe("active");
    expect(sapActivityFor(new Date("2026-11-06T04:30:00Z"), "2026-11-06")).toBe("idle");
    expect(sapActivityFor(undefined, "2026-11-06")).toBe("idle");
  });
});

describe("attaching it to the ops", () => {
  it("only Started-in-SAP ops on the board are looked up and changed", () => {
    const active = op();
    const idle = op();
    const none = op();
    const queued = op({ IS_PARTIALLY_CONFIRMED: 0, SAP_QUEUE_SEQ: 1 });
    const stale = op({ IS_STALE: 1 });
    expect([active, idle, none, queued, stale].map(needsSapActivity)).toEqual([true, true, true, false, false]);

    const last = new Map([
      [active.key, new Date("2026-11-09T21:00:00Z")],
      [idle.key, new Date("2026-10-29T15:00:00Z")],
    ]);
    const [a, i, x, q, s] = withSapActivity([active, idle, none, queued, stale], last, "2026-11-06");
    expect([a.sapActivity, i.sapActivity, x.sapActivity]).toEqual(["active", "idle", "idle"]);
    expect(x.lastConfirmedAt).toBeNull();
    expect(q).toBe(queued); // untouched, same object
    expect(s).toBe(stale);
  });

  it("labels and the idle pill say how long", () => {
    const ops = [op(), op(), op()];
    const last = new Map([
      [ops[0].key, new Date("2026-11-10T13:00:00Z")],
      [ops[1].key, new Date("2026-10-29T15:00:00Z")],
    ]);
    const [a, i, x] = withSapActivity(ops, last, "2026-11-06");
    expect([startedInSapLabel(a), startedInSapLabel(i), startedInSapLabel(op())]).toEqual([
      "Active in SAP",
      "Idle in SAP",
      "Started in SAP",
    ]);
    expect(idleInSapText(i, NOW)).toBe("Idle in SAP · 12 d");
    expect(idleInSapText(x, NOW)).toBe("Idle in SAP");
  });
});

describe("counts and board order", () => {
  it("counts active and idle within Started in SAP", () => {
    const raw = [op(), op(), op()];
    const ops = withSapActivity(raw, new Map([[raw[0].key, new Date("2026-11-10T13:00:00Z")]]), "2026-11-06");
    expect(countOps(ops, NOW)).toMatchObject({ sapStarted: 3, sapActive: 1, sapIdle: 2 });
  });

  it("idle jobs sort after the unscheduled ones, active ones right after the queue", () => {
    const raw = [op(), op()];
    const [active, idle] = withSapActivity(raw, new Map([[raw[0].key, new Date("2026-11-10T13:00:00Z")]]), "2026-11-06");
    const unscheduled = op({ IS_PARTIALLY_CONFIRMED: 0, SAP_QUEUE_SEQ: null, SCHED_START: null });
    const queued = op({ IS_PARTIALLY_CONFIRMED: 0, SAP_QUEUE_SEQ: 7 });
    const order = [idle, unscheduled, active, queued].sort((x, y) => boardRank(x) - boardRank(y));
    expect(order).toEqual([queued, active, unscheduled, idle]);
  });
});

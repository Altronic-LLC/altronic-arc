import { beforeEach, describe, expect, it, vi } from "vitest";

// SFB Claims in REAL mode — the request shapes the lock test and (later) the
// kiosk's Start / Finish send. Values invented.

const graphFetch = vi.hoisted(() => vi.fn());
const graphFetchAll = vi.hoisted(() => vi.fn());

vi.mock("./graph", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./graph")>();
  return { ...actual, graphFetch, graphFetchAll };
});

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, USE_MOCK: false, SP_SFB_CLAIMS_LIST_ID: "claims-list" };
});

import { GraphError } from "./graph";
import {
  claimRefusalSignature,
  finishSfbClaim,
  isClaimLockRefusal,
  listOpenSfbClaims,
  listSfbClaimsFinishedSince,
  SfbClaimTakenError,
  startSfbClaim,
  toSfbClaim,
  createSfbClaimItem,
  listSfbClaimRowsForWorkCenter,
  updateSfbClaimItem,
} from "./shopFloorClaims";
import { runClaimLockTest } from "./shopFloorLockTest";

beforeEach(() => {
  graphFetch.mockReset();
  graphFetchAll.mockReset();
});

describe("SFB Claims requests", () => {
  it("creates a row on the PMO list with the lock columns in `fields`", async () => {
    graphFetch.mockResolvedValue({ id: "42" });
    expect(await createSfbClaimItem({ OPEN_JOB_KEY: "k", OPEN_BADGE_KEY: "900101" })).toEqual({ id: 42 });
    const [path, init] = graphFetch.mock.calls[0];
    expect(path).toMatch(/^\/sites\/[^/]+\/lists\/claims-list\/items$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({ fields: { OPEN_JOB_KEY: "k", OPEN_BADGE_KEY: "900101" } });
  });

  it("frees a claim with a PATCH to the item's fields", async () => {
    graphFetch.mockResolvedValue({});
    await updateSfbClaimItem(42, { OPEN_JOB_KEY: "k#42" });
    expect(graphFetch.mock.calls[0][0]).toMatch(/\/items\/42\/fields$/);
    expect(graphFetch.mock.calls[0][1].method).toBe("PATCH");
  });

  it("finds rows by the INDEXED WORK_CENTER, the value quoted and escaped", async () => {
    graphFetchAll.mockResolvedValue([{ id: "7", fields: { OPEN_JOB_KEY: "a", OPEN_BADGE_KEY: "b" } }]);
    expect(await listSfbClaimRowsForWorkCenter("O'TEST")).toEqual([{ id: 7, openJobKey: "a", openBadgeKey: "b" }]);
    const path: string = graphFetchAll.mock.calls[0][0];
    expect(path).toContain("$filter=fields/WORK_CENTER%20eq%20");
    expect(path).toContain("'O''TEST'"); // the quote doubled — it can't end the literal
    expect(path).not.toContain("O'TEST");
  });

  it("recognises the lock refusal SharePoint actually sends (a 400, by its message)", () => {
    // Verbatim from the live list, 2026-11-12.
    const body =
      '{"error":{"code":"invalidRequest","message":"One or more fields with unique constraints already has the provided value."}}';
    expect(isClaimLockRefusal(new GraphError(400, "Bad Request", body, "u"))).toBe(true);
    expect(claimRefusalSignature(new GraphError(400, "Bad Request", body, "u"))).toBe(
      "400 invalidRequest: One or more fields with unique constraints already has the provided value.",
    );
    // Any other bad request, or a throttle, is NOT "somebody has this job".
    expect(isClaimLockRefusal(new GraphError(400, "Bad Request", '{"error":{"code":"invalidRequest","message":"Field X is not recognized"}}', "u"))).toBe(false);
    expect(isClaimLockRefusal(new GraphError(429, "Too Many Requests", "unique constraints", "u"))).toBe(false);
    expect(isClaimLockRefusal(new Error("unique constraints"))).toBe(false);
  });

  it("reads a refusal as one comparable line", () => {
    const err = new GraphError(409, "Conflict", JSON.stringify({ error: { code: "nameAlreadyExists", message: "Dup  value." } }), "u");
    expect(claimRefusalSignature(err)).toBe("409 nameAlreadyExists: Dup value.");
    expect(claimRefusalSignature(new GraphError(500, "x", "not json", "u"))).toBe("500: not json");
  });
});

describe("runClaimLockTest", () => {
  it("races two creates per round, frees the winner and restarts, then reads back and cleans up", async () => {
    let next = 1;
    const held = new Set<string>();
    graphFetch.mockImplementation(async (path: string, init: { method: string; body?: string }) => {
      if (init.method === "POST") {
        const key = JSON.parse(init.body as string).fields.OPEN_JOB_KEY as string;
        if (held.has(key)) throw new GraphError(409, "Conflict", '{"error":{"code":"dup","message":"taken"}}', path);
        held.add(key);
        return { id: String(next++) };
      }
      if (init.method === "PATCH") {
        held.clear(); // freeing the winner releases its key
        return {};
      }
      return {}; // DELETE
    });
    graphFetchAll.mockResolvedValue([{ id: "1", fields: {} }, { id: "2", fields: {} }]);

    const progress: number[] = [];
    const run = await runClaimLockTest("job", 2, (n) => progress.push(n));

    expect(progress).toEqual([1, 2]);
    expect(run.rounds).toHaveLength(2);
    for (const r of run.rounds) {
      expect(r.attempts.filter((a) => a.ok)).toHaveLength(1);
      expect(r.attempts.find((a) => !a.ok)).toEqual({ ok: false, signature: "409 dup: taken" });
      expect(r.release?.ok).toBe(true);
    }
    // Every test row tagged with the run, so they can be found and deleted.
    const posts = graphFetch.mock.calls.filter(([, i]) => i.method === "POST").map(([, i]) => JSON.parse(i.body).fields);
    expect(new Set(posts.map((f) => f.WORK_CENTER))).toEqual(new Set([run.tag]));
    expect(graphFetch.mock.calls.filter(([, i]) => i.method === "DELETE")).toHaveLength(2);
    expect(run.cleanup).toEqual({ deleted: 2, failed: 0 });
  });
});

const LOCK_BODY =
  '{"error":{"code":"invalidRequest","message":"One or more fields with unique constraints already has the provided value."}}';

describe("claims for the board (real mode)", () => {
  it("reads the OPEN claims by the indexed CLAIM_STATE, with Created as the start time", async () => {
    graphFetchAll.mockResolvedValue([
      { id: "5", createdDateTime: "2026-11-12T13:00:00Z", fields: { ORDER_OP_KEY: "k", EMPLOYEE_NAME: "Pat", CLAIM_STATE: "open" } },
    ]);
    const [c] = await listOpenSfbClaims();
    expect(c).toMatchObject({ id: 5, orderOpKey: "k", employeeName: "Pat", open: true });
    expect(c.startedAt?.toISOString()).toBe("2026-11-12T13:00:00.000Z");
    const path: string = graphFetchAll.mock.calls[0][0];
    expect(path).toContain("$filter=fields/CLAIM_STATE%20eq%20'open'");
    expect(path).toContain("$select=id,createdDateTime");
  });

  it("reads recent finishes by the indexed FINISHED_UTC — bare literal first, quoted if refused", async () => {
    graphFetchAll
      .mockRejectedValueOnce(new GraphError(400, "Bad Request", "{}", "u"))
      .mockResolvedValueOnce([]);
    await listSfbClaimsFinishedSince(new Date("2026-11-11T13:00:00Z"));
    expect(graphFetchAll.mock.calls[0][0]).toContain("fields/FINISHED_UTC%20ge%202026-11-11T13:00:00Z");
    expect(graphFetchAll.mock.calls[1][0]).toContain("fields/FINISHED_UTC%20ge%20'2026-11-11T13:00:00Z'");
  });

  const input = {
    orderOpKey: "001009100103-00000020",
    orderNo: "1009100103",
    operation: "0020",
    workCenter: "90100001",
    badge: "900101",
    employeeName: "J. Smith",
    deviceId: "kiosk-1",
  };

  it("Start writes both locks and CLAIM_STATE open", async () => {
    graphFetch.mockResolvedValue({ id: "9", createdDateTime: "2026-11-12T13:00:00Z" });
    await startSfbClaim(input);
    const fields = JSON.parse(graphFetch.mock.calls[0][1].body).fields;
    expect(fields).toMatchObject({
      OPEN_JOB_KEY: input.orderOpKey,
      OPEN_BADGE_KEY: "900101",
      CLAIM_STATE: "open",
      BADGE_ID: "900101",
      EMPLOYEE_NAME: "J. Smith",
      WORK_CENTER: "90100001",
    });
  });

  it("a refused Start says WHO holds the job (SharePoint's message doesn't)", async () => {
    graphFetch
      .mockRejectedValueOnce(new GraphError(400, "Bad Request", LOCK_BODY, "u"))
      .mockResolvedValueOnce({ value: [{ id: "3", fields: { ORDER_OP_KEY: input.orderOpKey, EMPLOYEE_NAME: "M. Lopez" } }] });
    const err = await startSfbClaim(input).catch((e) => e);
    expect(err).toBeInstanceOf(SfbClaimTakenError);
    expect(err.message).toBe("Already started by M. Lopez");
    expect(graphFetch.mock.calls[1][0]).toContain("fields/OPEN_JOB_KEY%20eq%20'001009100103-00000020'");
  });

  it("…or that it's the operator who already has a job", async () => {
    graphFetch
      .mockRejectedValueOnce(new GraphError(400, "Bad Request", LOCK_BODY, "u"))
      .mockResolvedValueOnce({ value: [] })
      .mockResolvedValueOnce({ value: [{ id: "4", fields: { ORDER_NO: "1009100106", OPERATION: "0020" } }] });
    const err = await startSfbClaim(input).catch((e) => e);
    expect(err.held).toBe("badge");
    expect(err.message).toMatch(/You already have Order 1009100106 · Op 0020 running/);
  });

  it("a Start refused for another reason is NOT 'already started'", async () => {
    graphFetch.mockRejectedValueOnce(new GraphError(403, "Forbidden", "{}", "u"));
    const err = await startSfbClaim(input).catch((e) => e);
    expect(err).toBeInstanceOf(GraphError);
  });

  it("Finish frees both locks and closes the claim", async () => {
    graphFetch.mockResolvedValue({});
    const claim = toSfbClaim({ id: "9", fields: { ORDER_OP_KEY: "k", BADGE_ID: "900101", CLAIM_STATE: "open" } });
    await finishSfbClaim(claim, "finished");
    const [path, init] = graphFetch.mock.calls[0];
    expect(path).toMatch(/\/items\/9\/fields$/);
    expect(JSON.parse(init.body)).toMatchObject({
      FINISH_REASON: "finished",
      OPEN_JOB_KEY: "k#9",
      OPEN_BADGE_KEY: "900101#9",
      CLAIM_STATE: "closed",
    });
  });
});

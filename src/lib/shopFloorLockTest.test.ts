import { describe, expect, it } from "vitest";
import { duplicateKeyCount, summarizeLockRounds, type LockRound } from "./shopFloorLockTest";

const win = (id: number) => ({ ok: true as const, id });
const lose = (signature = "409 nameAlreadyExists: duplicate") => ({ ok: false as const, signature });

describe("summarizeLockRounds", () => {
  it("passes when exactly one wins every round, the loser always gets the same answer, and restarting after Finish works", () => {
    const rounds: LockRound[] = [1, 2, 3].map((n) => ({ round: n, attempts: [win(n), lose()], release: win(100 + n) }));
    const s = summarizeLockRounds(rounds, 0);
    expect(s).toMatchObject({ rounds: 3, exactlyOne: 3, bothWon: 0, noneWon: 0, releaseOk: 3, releaseTried: 3, passed: true });
    expect(s.refusals).toEqual([{ signature: "409 nameAlreadyExists: duplicate", count: 3 }]);
  });

  it("fails if both win even once — the lock is broken", () => {
    const s = summarizeLockRounds(
      [
        { round: 1, attempts: [win(1), lose()] },
        { round: 2, attempts: [win(2), win(3)] },
      ],
      0,
    );
    expect(s.bothWon).toBe(1);
    expect(s.passed).toBe(false);
  });

  it("fails if neither wins, or the loser's answer varies (the kiosk couldn't recognise it)", () => {
    expect(summarizeLockRounds([{ round: 1, attempts: [lose(), lose()] }], 0).passed).toBe(false);
    const varied = summarizeLockRounds(
      [
        { round: 1, attempts: [win(1), lose("409 a")] },
        { round: 2, attempts: [win(2), lose("503 throttled")] },
      ],
      0,
    );
    expect(varied.refusals).toHaveLength(2);
    expect(varied.passed).toBe(false);
  });

  it("fails if a freed job can't be started again, or the list holds a duplicate", () => {
    expect(summarizeLockRounds([{ round: 1, attempts: [win(1), lose()], release: lose("409 x") }], 0).passed).toBe(false);
    expect(summarizeLockRounds([{ round: 1, attempts: [win(1), lose()] }], 1).passed).toBe(false);
  });

  it("fails with no rounds at all", () => {
    expect(summarizeLockRounds([], 0).passed).toBe(false);
  });
});

describe("duplicateKeyCount", () => {
  it("counts keys held by more than one row, ignoring blanks", () => {
    expect(duplicateKeyCount(["a", "b", "a", "", "", "c#1"])).toBe(1);
    expect(duplicateKeyCount(["a", "b"])).toBe(0);
  });
});

// =============================================================================
// The SFB Claims lock test — what counts as a PASS (pure).
//
// The handoff's Phase 0 test: fire two "create claim" requests carrying the
// same lock value at the same moment, round after round. SharePoint's unique
// column holds the lock only if EXACTLY ONE wins every round, and the loser
// always gets the SAME recognisable refusal (the kiosk turns that into
// "Already started by …"). The job test also frees each winner the way Finish
// will (key → key#id) and checks the job can then be started again.
// =============================================================================

export type LockAttempt = { ok: true; id: number } | { ok: false; signature: string };

export interface LockRound {
  round: number;
  /** The two racing creates. */
  attempts: LockAttempt[];
  /** After freeing the winner, a fresh start on the same job (job test only). */
  release?: LockAttempt;
}

export interface SignatureCount {
  signature: string;
  count: number;
}

export interface LockSummary {
  rounds: number;
  exactlyOne: number;
  bothWon: number;
  noneWon: number;
  /** Every distinct answer a loser got, most common first. One line = good. */
  refusals: SignatureCount[];
  releaseTried: number;
  releaseOk: number;
  releaseFailures: SignatureCount[];
  /** Keys held by more than one row when the list was read back afterwards. */
  duplicatesInList: number;
  passed: boolean;
}

function tally(signatures: string[]): SignatureCount[] {
  const m = new Map<string, number>();
  for (const s of signatures) m.set(s, (m.get(s) ?? 0) + 1);
  return [...m.entries()].map(([signature, count]) => ({ signature, count })).sort((a, b) => b.count - a.count);
}

/** How many keys appear on more than one row. Should be 0. */
export function duplicateKeyCount(keys: string[]): number {
  const seen = new Map<string, number>();
  for (const k of keys) if (k) seen.set(k, (seen.get(k) ?? 0) + 1);
  return [...seen.values()].filter((n) => n > 1).length;
}

export function summarizeLockRounds(rounds: LockRound[], duplicatesInList: number): LockSummary {
  let exactlyOne = 0;
  let bothWon = 0;
  let noneWon = 0;
  const refusals: string[] = [];
  const releaseFailures: string[] = [];
  let releaseTried = 0;
  let releaseOk = 0;
  for (const r of rounds) {
    const wins = r.attempts.filter((a) => a.ok).length;
    if (wins === 1) exactlyOne++;
    else if (wins === 0) noneWon++;
    else bothWon++;
    for (const a of r.attempts) if (!a.ok) refusals.push(a.signature);
    if (r.release) {
      releaseTried++;
      if (r.release.ok) releaseOk++;
      else releaseFailures.push(r.release.signature);
    }
  }
  const refusalCounts = tally(refusals);
  return {
    rounds: rounds.length,
    exactlyOne,
    bothWon,
    noneWon,
    refusals: refusalCounts,
    releaseTried,
    releaseOk,
    releaseFailures: tally(releaseFailures),
    duplicatesInList,
    passed:
      rounds.length > 0 &&
      exactlyOne === rounds.length &&
      refusalCounts.length === 1 &&
      releaseOk === releaseTried &&
      duplicatesInList === 0,
  };
}

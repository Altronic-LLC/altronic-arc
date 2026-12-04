import {
  claimRefusalSignature,
  createSfbClaimItem,
  deleteSfbClaimItem,
  listSfbClaimRowsForWorkCenter,
  updateSfbClaimItem,
  type SfbClaimFields,
  type SfbClaimRow,
} from "./shopFloorClaims";
import type { LockAttempt, LockRound } from "@/lib/shopFloorLockTest";

// =============================================================================
// Runs the SFB Claims lock test through ARC's OWN path — this browser, Graph,
// the signed-in person's token, `graphFetch` (throttle retries included) —
// because that is the path the kiosk's Start will take. Dev page only.
//
// Every row it writes is tagged WORK_CENTER = "LOCKTEST-<run>" (an indexed
// column, so the rows can be found again) and deleted at the end.
// =============================================================================

export type LockTestKind = "job" | "badge";

export interface LockTestRun {
  tag: string;
  kind: LockTestKind;
  rounds: LockRound[];
  /** The rows the list held afterwards, read back before cleanup. */
  listRows: SfbClaimRow[];
  cleanup: { deleted: number; failed: number };
}

function base(tag: string, key: string): SfbClaimFields {
  return {
    Title: tag,
    WORK_CENTER: tag,
    ORDER_OP_KEY: key,
    ORDER_NO: "0",
    OPERATION: "0000",
    BADGE_ID: "000000",
    EMPLOYEE_NAME: "Lock test",
    DEVICE_ID: "lock-test",
  };
}

async function attempt(fields: SfbClaimFields): Promise<LockAttempt> {
  try {
    const { id } = await createSfbClaimItem(fields);
    return { ok: true, id };
  } catch (err) {
    return { ok: false, signature: claimRefusalSignature(err) };
  }
}

/**
 * `job`: both creates carry the SAME OPEN_JOB_KEY (different badge keys) —
 * two operators pressing Start on one job. Each round then frees the winner
 * the way Finish will and starts the job again.
 *
 * `badge`: the SAME OPEN_BADGE_KEY on two different jobs — one operator at
 * two kiosks at once.
 */
export async function runClaimLockTest(
  kind: LockTestKind,
  roundCount: number,
  onProgress: (done: number) => void,
): Promise<LockTestRun> {
  const tag = `LOCKTEST-${Date.now().toString(36)}`;
  const rounds: LockRound[] = [];
  let listRows: SfbClaimRow[] = [];
  const cleanup = { deleted: 0, failed: 0 };
  try {
    for (let n = 1; n <= roundCount; n++) {
      const key = `${tag}-${n}`;
      const a: SfbClaimFields =
        kind === "job"
          ? { ...base(tag, key), OPEN_JOB_KEY: key, OPEN_BADGE_KEY: `${key}-A` }
          : { ...base(tag, `${key}-A`), OPEN_JOB_KEY: `${key}-A`, OPEN_BADGE_KEY: `${key}-BADGE` };
      const b: SfbClaimFields =
        kind === "job"
          ? { ...base(tag, key), OPEN_JOB_KEY: key, OPEN_BADGE_KEY: `${key}-B` }
          : { ...base(tag, `${key}-B`), OPEN_JOB_KEY: `${key}-B`, OPEN_BADGE_KEY: `${key}-BADGE` };

      // The race: both requests leave together.
      const attempts = await Promise.all([attempt(a), attempt(b)]);
      const round: LockRound = { round: n, attempts };

      const winners = attempts.filter((x): x is { ok: true; id: number } => x.ok);
      if (kind === "job" && winners.length === 1) {
        const id = winners[0].id;
        try {
          // Free the job exactly as Finish will…
          await updateSfbClaimItem(id, {
            OPEN_JOB_KEY: `${key}#${id}`,
            OPEN_BADGE_KEY: `${key}-W#${id}`,
            FINISHED_UTC: new Date().toISOString(),
            FINISH_REASON: "released",
          });
          // …then start it again: this must now succeed.
          round.release = await attempt({ ...base(tag, key), OPEN_JOB_KEY: key, OPEN_BADGE_KEY: `${key}-C` });
        } catch (err) {
          round.release = { ok: false, signature: `freeing the winner failed — ${claimRefusalSignature(err)}` };
        }
      }
      rounds.push(round);
      onProgress(n);
    }
    listRows = await listSfbClaimRowsForWorkCenter(tag);
  } finally {
    // Clean up whatever exists under the tag, whatever happened above.
    try {
      const rows = listRows.length > 0 ? listRows : await listSfbClaimRowsForWorkCenter(tag);
      for (const r of rows) {
        try {
          await deleteSfbClaimItem(r.id);
          cleanup.deleted++;
        } catch {
          cleanup.failed++;
        }
      }
    } catch {
      cleanup.failed = -1;
    }
  }
  return { tag, kind, rounds, listRows, cleanup };
}

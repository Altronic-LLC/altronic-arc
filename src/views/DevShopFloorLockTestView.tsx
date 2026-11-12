import { useState } from "react";
import { CheckCircle2, FlaskConical, XCircle } from "lucide-react";
import { SP_SFB_CLAIMS_LIST_ID, USE_MOCK } from "@/api/config";
import { SFB_CLAIMS_CONFIGURED } from "@/api/shopFloorClaims";
import { runClaimLockTest, type LockTestKind, type LockTestRun } from "@/api/shopFloorLockTest";
import { duplicateKeyCount, summarizeLockRounds, type LockSummary } from "@/lib/shopFloorLockTest";
import { cn } from "@/lib/cn";

// =============================================================================
// DEV ONLY — /dev/shop-floor-lock-test. The handoff's Phase 0 test of the
// SFB Claims lock: can two people start the same job? Never in production
// (the route is behind import.meta.env.DEV in App.tsx).
//
// Needs VITE_USE_MOCK=false, VITE_SP_SFB_CLAIMS_LIST_ID set (from
// scripts/create-shop-floor-lists.ps1), and a signed-in account that can
// add and delete items on the list.
// =============================================================================

interface Result {
  run: LockTestRun;
  summary: LockSummary;
}

export function DevShopFloorLockTestView() {
  const [rounds, setRounds] = useState(50);
  const [running, setRunning] = useState<LockTestKind | null>(null);
  const [progress, setProgress] = useState(0);
  const [results, setResults] = useState<Partial<Record<LockTestKind, Result>>>({});
  const [error, setError] = useState<string | null>(null);

  const ready = !USE_MOCK && SFB_CLAIMS_CONFIGURED;

  async function run(kind: LockTestKind) {
    setRunning(kind);
    setProgress(0);
    setError(null);
    try {
      const r = await runClaimLockTest(kind, rounds, setProgress);
      const keys = r.listRows.map((row) => (kind === "job" ? row.openJobKey : row.openBadgeKey));
      setResults((prev) => ({ ...prev, [kind]: { run: r, summary: summarizeLockRounds(r.rounds, duplicateKeyCount(keys)) } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(null);
    }
  }

  return (
    <div className="mx-auto flex max-w-[1100px] flex-col gap-4 px-4 py-6 sm:px-6">
      <header className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-superior-blue/10 text-superior-blue">
          <FlaskConical className="h-5 w-5" />
        </span>
        <div>
          <h1 className="font-display text-2xl font-semibold text-fg">Shop floor claim lock test</h1>
          <p className="text-xs text-fg-muted">
            Dev only. Can two people start the same job? Each round fires two "start" requests with the same lock value
            at the same moment, through ARC's own Graph connection. SharePoint's unique column holds the lock only if
            exactly one wins every round and the loser always gets the same answer.
          </p>
        </div>
      </header>

      {!ready && (
        <div className="rounded-lg border border-ajax-yellow/40 bg-ajax-yellow/10 p-3 text-sm text-fg">
          {USE_MOCK
            ? "This test needs VITE_USE_MOCK=false — it writes to the real list."
            : "VITE_SP_SFB_CLAIMS_LIST_ID isn't set. Run scripts/create-shop-floor-lists.ps1, put the id it prints in .env.local, and restart npm run dev."}
        </div>
      )}
      {ready && (
        <p className="text-xs text-fg-muted">
          List: SFB Claims on Altronic_PMO (<span className="font-mono">{SP_SFB_CLAIMS_LIST_ID}</span>). Test rows are
          tagged LOCKTEST-… in WORK_CENTER and deleted at the end.
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface p-4">
        <label className="flex flex-col gap-1 text-xs text-fg-muted">
          Rounds
          <input
            type="number"
            min={1}
            max={200}
            value={rounds}
            onChange={(e) => setRounds(Math.max(1, Math.min(200, Number(e.target.value) || 1)))}
            className="input w-24!"
          />
        </label>
        <button
          onClick={() => void run("job")}
          disabled={!ready || running !== null}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          1. Two people, one job (OPEN_JOB_KEY)
        </button>
        <button
          onClick={() => void run("badge")}
          disabled={!ready || running !== null}
          className="rounded-md bg-accent px-3 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          2. One badge, two jobs (OPEN_BADGE_KEY)
        </button>
        {running && (
          <span className="text-sm text-fg-muted">
            Running the {running} test… round {progress} of {rounds}
          </span>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          The test stopped: {error}. Its rows were cleaned up as far as possible — check the list for LOCKTEST rows.
        </div>
      )}

      {(["job", "badge"] as const).map((kind) => {
        const r = results[kind];
        if (!r) return null;
        const s = r.summary;
        return (
          <section key={kind} className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-4">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-fg">
              {s.passed ? (
                <CheckCircle2 className="h-5 w-5 text-cooper-green" />
              ) : (
                <XCircle className="h-5 w-5 text-cooper-red" />
              )}
              {kind === "job" ? "Two people, one job" : "One badge, two jobs"}: {s.passed ? "PASSED" : "FAILED"}
            </h2>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <dt className="text-fg-muted">Rounds</dt>
              <dd>{s.rounds}</dd>
              <dt className="text-fg-muted">Exactly one winner</dt>
              <dd className={cn(s.exactlyOne !== s.rounds && "font-semibold text-cooper-red")}>{s.exactlyOne}</dd>
              <dt className="text-fg-muted">Both won (lock broken)</dt>
              <dd className={cn(s.bothWon > 0 && "font-semibold text-cooper-red")}>{s.bothWon}</dd>
              <dt className="text-fg-muted">Neither won</dt>
              <dd className={cn(s.noneWon > 0 && "font-semibold text-cooper-red")}>{s.noneWon}</dd>
              {kind === "job" && (
                <>
                  <dt className="text-fg-muted">Freed and started again</dt>
                  <dd className={cn(s.releaseOk !== s.releaseTried && "font-semibold text-cooper-red")}>
                    {s.releaseOk} of {s.releaseTried}
                  </dd>
                </>
              )}
              <dt className="text-fg-muted">Duplicate keys left in the list</dt>
              <dd className={cn(s.duplicatesInList > 0 && "font-semibold text-cooper-red")}>{s.duplicatesInList}</dd>
              <dt className="text-fg-muted">Clean-up</dt>
              <dd>
                {r.run.cleanup.failed === -1
                  ? "couldn't list the test rows — delete LOCKTEST rows by hand"
                  : `${r.run.cleanup.deleted} rows deleted${r.run.cleanup.failed ? `, ${r.run.cleanup.failed} failed` : ""}`}
              </dd>
            </dl>
            <div className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
              What the loser got back ({s.refusals.length === 1 ? "one answer — good" : `${s.refusals.length} different answers`})
            </div>
            <ul className="flex flex-col gap-1 text-xs">
              {s.refusals.map((x) => (
                <li key={x.signature} className="rounded-sm bg-surface-2 px-2 py-1 font-mono">
                  ×{x.count} — {x.signature}
                </li>
              ))}
            </ul>
            {s.releaseFailures.length > 0 && (
              <>
                <div className="text-xs font-semibold uppercase tracking-wider text-cooper-red">Starting again after Finish failed</div>
                <ul className="flex flex-col gap-1 text-xs">
                  {s.releaseFailures.map((x) => (
                    <li key={x.signature} className="rounded-sm bg-surface-2 px-2 py-1 font-mono">
                      ×{x.count} — {x.signature}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p className="text-[11px] text-fg-muted">Run tag: {r.run.tag}</p>
          </section>
        );
      })}
    </div>
  );
}

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Settings, Warehouse } from "lucide-react";
import { describeShopFloorFailure } from "@/api/shopFloor";
import {
  useShopFloorBoardStatus,
  useShopFloorSchedule,
  useShopFloorWorkCenters,
  usePlantClock,
} from "@/hooks/useShopFloor";
import { useOpenSfbClaims, useRecentlyFinishedKeys } from "@/hooks/useShopFloorClaims";
import { useSortableTable } from "@/hooks/useSortableTable";
import { useIsPhone } from "@/hooks/useIsPhone";
import { LoadingTasks } from "@/components/LoadingTasks";
import { SortableHeader } from "@/components/SortableTableHeader";
import { SapLoadStamp, ShopFloorCountTiles, ShopFloorPilotGate, TimingChip } from "@/components/shopFloorAtoms";
import { useShopFloorAccess } from "@/hooks/useShopFloorSettings";
import { formatPlantWhen } from "@/lib/plantTime";
import {
  addCounts,
  hasOpenWork,
  orderOpLabel,
  summarizeWorkCenters,
  withoutRecentlyFinished,
  type WorkCenterSummary,
} from "@/lib/shopFloor";
import type { SortColumn } from "@/lib/tableSort";
import { cn } from "@/lib/cn";

// =============================================================================
// Shop Floor Management — every work center at the plant, from SAP's open
// operations (Fabric, refreshed every 30 minutes). Not tied to one work
// center: each row opens that work center's own queue. The kiosk boards, one
// per work center, come next and use the same rules (lib/shopFloor.ts).
// =============================================================================

const count = (key: keyof WorkCenterSummary & string, label: string): SortColumn<WorkCenterSummary> => ({
  key,
  label,
  kind: "number",
  value: (w) => String(w[key]),
  sortValue: (w) => w[key] as number,
  noFilter: true,
});

const COLUMNS = (now: Date): SortColumn<WorkCenterSummary>[] => [
  { key: "code", label: "Work center", value: (w) => w.code, noFilter: true },
  { key: "name", label: "Name", value: (w) => w.name },
  count("running", "Running"),
  count("queued", "In queue"),
  count("late", "Late"),
  count("behind", "Behind"),
  count("sapStarted", "Started in SAP"),
  count("missingParts", "Missing parts"),
  count("waiting", "Waiting"),
  {
    // One cell: the job and when it was due. Sorts by that start, so the work
    // centers furthest behind come first on a descending sort.
    key: "nextUp",
    label: "Next up",
    kind: "date",
    value: (w) => (w.nextUp?.schedStart ? formatPlantWhen(w.nextUp.schedStart, now) : ""),
    sortValue: (w) => w.nextUp?.schedStart ?? null,
    noFilter: true,
  },
  // No Old column: the plant-wide count is in the note above the table, and
  // each work center's page lists its old orders. It pushed the table past
  // the page at 1300px.
];

/** ARC admins only during the pilot (ShopFloorPilotGate); the kiosk is never gated. */
export function ShopFloorView() {
  return (
    <ShopFloorPilotGate>
      <ShopFloorOverview />
    </ShopFloorPilotGate>
  );
}

function ShopFloorOverview() {
  const navigate = useNavigate();
  const access = useShopFloorAccess();
  const now = usePlantClock();
  const status = useShopFloorBoardStatus();
  const schedule = useShopFloorSchedule();
  // Jobs started at the kiosks count as running; ones finished there in the
  // last day are hidden until SAP confirms them (the same rules as the boards).
  const claims = useOpenSfbClaims();
  const finishedKeys = useRecentlyFinishedKeys();
  const claimed = useMemo(() => new Set((claims.data ?? []).map((c) => c.orderOpKey)), [claims.data]);
  const workCenters = useShopFloorWorkCenters();
  const isPhone = useIsPhone();
  const [showAll, setShowAll] = useState(false);

  const summaries = useMemo(
    () => summarizeWorkCenters(withoutRecentlyFinished(schedule.data ?? [], finishedKeys, claimed), workCenters.data ?? [], now, claimed),
    [schedule.data, workCenters.data, now, claimed, finishedKeys],
  );
  const withWork = useMemo(() => summaries.filter(hasOpenWork), [summaries]);
  const shown = showAll ? summaries : withWork;
  const totals = useMemo(() => addCounts(summaries), [summaries]);
  const hidden = summaries.length - withWork.length;

  const columns = useMemo(() => COLUMNS(now), [now]);
  const table = useSortableTable<WorkCenterSummary>({
    rows: shown,
    columns,
    stableKey: (w) => summaries.indexOf(w),
    initialKey: "code",
  });

  const error = schedule.error ?? workCenters.error;
  const loading = schedule.isPending || workCenters.isPending;

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cooper-green/10 text-cooper-green">
            <Warehouse className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">Shop Floor Management</h1>
            <p className="text-xs text-fg-muted">
              Every work center's open operations from SAP: what's running, what's next, what's late and what's
              waiting on parts or an earlier step. SAP's copy refreshes every 30 minutes. Pick a work center to see
              its queue.
            </p>
          </div>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <SapLoadStamp
            status={status.data}
            failure={status.isError ? describeShopFloorFailure(status.error) : null}
            now={now}
          />
          {access.canManage && (
            <Link
              to="/operations/shop-floor/settings"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-fg hover:bg-surface-2"
            >
              <Settings className="h-3.5 w-3.5" /> Settings &amp; open jobs
            </Link>
          )}
        </div>
      </header>

      {error ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't load the shop floor schedule: {describeShopFloorFailure(error)}{" "}
          <button
            onClick={() => {
              void schedule.refetch();
              void workCenters.refetch();
            }}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <LoadingTasks noun="the shop floor schedule" />
      ) : (
        <>
          <ShopFloorCountTiles counts={totals} />
          <p className="text-[11px] text-fg-muted">
            Running means somebody started the job at a work center board. Late means a queued job's order is past
            its due date; Behind means it's past its scheduled start but the order isn't due yet. Started in SAP is
            work SAP shows as partly confirmed with nobody on it at a board. Jobs finished at a board are hidden
            until SAP confirms them.
            {totals.old > 0 &&
              ` ${totals.old.toLocaleString()} operation${totals.old === 1 ? " is" : "s are"} on old orders (scheduled over 90 days ago and never closed) and left out of these counts.`}
          </p>

          {hidden > 0 && (
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
              Show {hidden.toLocaleString()} work center{hidden === 1 ? "" : "s"} with nothing open
            </label>
          )}

          {table.rows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-12 text-center text-fg-muted">
              {summaries.length === 0 ? "SAP lists no work centers." : "No work centers match."}
            </div>
          ) : isPhone ? (
            <div className="flex flex-col gap-2">
              {table.rows.map((w) => (
                <Link
                  key={w.code}
                  to={`/operations/shop-floor/${encodeURIComponent(w.code)}`}
                  className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3"
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-semibold text-fg">{w.name}</span>
                    <span className="font-mono text-[11px] text-fg-muted">{w.code}</span>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                    <dt className="text-fg-muted">Running</dt>
                    <dd className="tabular-nums text-fg">{w.running}</dd>
                    <dt className="text-fg-muted">In queue</dt>
                    <dd className="tabular-nums text-fg">
                      {w.queued}
                      {w.late > 0 && <span className="text-fg-muted"> · {w.late} late</span>}
                    </dd>
                    <dt className="text-fg-muted">Missing parts</dt>
                    <dd className="tabular-nums text-fg">{w.missingParts}</dd>
                    <dt className="text-fg-muted">Waiting</dt>
                    <dd className="tabular-nums text-fg">{w.waiting}</dd>
                    {w.nextUp && (
                      <>
                        <dt className="text-fg-muted">Next up</dt>
                        <dd className="text-fg">
                          {orderOpLabel(w.nextUp)}
                          {w.nextUpTiming && (
                            <span className="ml-1">
                              <TimingChip timing={w.nextUpTiming} />
                            </span>
                          )}
                        </dd>
                      </>
                    )}
                  </dl>
                </Link>
              ))}
            </div>
          ) : (
            <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[1000px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left">
                    {columns.map((c) => (
                      <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((w) => (
                    <tr
                      key={w.code}
                      onClick={() => navigate(`/operations/shop-floor/${encodeURIComponent(w.code)}`)}
                      className={cn(
                        "cursor-pointer border-b border-border align-top last:border-0 hover:bg-surface-2",
                        !hasOpenWork(w) && "text-fg-muted",
                      )}
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">
                        <Link
                          to={`/operations/shop-floor/${encodeURIComponent(w.code)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-fg hover:underline"
                        >
                          {w.code}
                        </Link>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{w.name}</td>
                      <Num n={w.running} />
                      <Num n={w.queued} />
                      <Num n={w.late} />
                      <Num n={w.behind} />
                      <Num n={w.sapStarted} />
                      <Num n={w.missingParts} />
                      <Num n={w.waiting} />
                      <td className="whitespace-nowrap px-3 py-2">
                        {w.nextUp ? (
                          <span className="flex flex-col gap-0.5">
                            <span className="font-medium">
                              {w.nextUp.orderNo} · {w.nextUp.operation}
                            </span>
                            <span className="text-[12px] text-fg-muted">
                              {w.nextUp.schedStart ? formatPlantWhen(w.nextUp.schedStart, now) : "No start date"}
                            </span>
                            {w.nextUpTiming && (
                              <span>
                                <TimingChip timing={w.nextUpTiming} />
                              </span>
                            )}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Num({ n, muted }: { n: number; muted?: boolean }) {
  return (
    <td className={cn("px-3 py-2 text-right tabular-nums", (n === 0 || muted) && "text-fg-muted")}>
      {n === 0 ? "—" : n.toLocaleString()}
    </td>
  );
}

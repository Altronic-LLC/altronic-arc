import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ClipboardList, MapPinned, Settings, Warehouse } from "lucide-react";
import { describeShopFloorFailure } from "@/api/shopFloor";
import {
  useShopFloorBoardStatus,
  useShopFloorSchedule,
  useShopFloorViewMode,
  useShopFloorWorkCenters,
  usePlantClock,
} from "@/hooks/useShopFloor";
import { ShopFloorOrderTree, ShopFloorViewToggle } from "@/components/ShopFloorOrderTree";
import { useOpenSfbClaims, useRecentlyFinishedKeys } from "@/hooks/useShopFloorClaims";
import { useShopFloorPageAccess } from "@/hooks/useShopFloorAreas";
import { useAtRiskContext, useWithSapActivity } from "@/hooks/useShopFloorRisk";
import { useSortableTable } from "@/hooks/useSortableTable";
import { useIsPhone } from "@/hooks/useIsPhone";
import { LoadingTasks } from "@/components/LoadingTasks";
import { SingleSelect } from "@/components/SearchableSelect";
import { SortableHeader } from "@/components/SortableTableHeader";
import { HotChip, SapLoadStamp, ShopFloorCountTiles, ShopFloorPilotGate, TimingChip } from "@/components/shopFloorAtoms";
import { formatPlantWhen } from "@/lib/plantTime";
import {
  addCounts,
  hasOpenWork,
  orderOpLabel,
  orderWorkLeft,
  summarizeWorkCenters,
  timingText,
  withoutRecentlyFinished,
  type WorkCenterSummary,
} from "@/lib/shopFloor";
import {
  areaNamesFor,
  areaSelectionLabel,
  areaSelectionParam,
  jobsNeedingAttention,
  parseAreaSelection,
  summarizeAreas,
  unassignedWorkCenters,
  workCentersForSelection,
  type AreaSelection,
  type AreaSummary,
  type AttentionJob,
  type ShopFloorArea,
} from "@/lib/shopFloorAreas";
import type { SortColumn } from "@/lib/tableSort";
import { cn } from "@/lib/cn";

// =============================================================================
// Shop Floor Management — every work center at the plant, from SAP's open
// operations (Fabric, refreshed every 30 minutes). Each row opens that work
// center's own queue.
//
// AREAS (Tim, 2026-11-13): a supervisor opens this on THEIR areas (SFB Areas),
// with a picker to see another area, every work center, or the ones in no
// area. `?area=` carries the choice, so a supervisor can bookmark it or put it
// on the office TV. Below the work centers, an area's late and behind jobs —
// the morning question, "what's late in my area?". Navigation, not security.
// =============================================================================

const count = <T,>(key: keyof T & string, label: string): SortColumn<T> => ({
  key,
  label,
  kind: "number",
  value: (w) => String(w[key]),
  sortValue: (w) => w[key] as unknown as number,
  noFilter: true,
});

const COLUMNS = (now: Date, areas: ShopFloorArea[]): SortColumn<WorkCenterSummary>[] => [
  { key: "code", label: "Work center", value: (w) => w.code, noFilter: true },
  { key: "name", label: "Name", value: (w) => w.name },
  // A work center can be in several areas; the filter offers each combination.
  ...(areas.length > 0
    ? [{ key: "area", label: "Area", value: (w: WorkCenterSummary) => areaNamesFor(w.code, areas).join(", ") }]
    : []),
  count<WorkCenterSummary>("running", "Running"),
  count<WorkCenterSummary>("queued", "In queue"),
  count<WorkCenterSummary>("late", "Late"),
  count<WorkCenterSummary>("atRisk", "At risk"),
  count<WorkCenterSummary>("behind", "Behind"),
  count<WorkCenterSummary>("sapStarted", "Started in SAP"),
  count<WorkCenterSummary>("missingParts", "Missing parts"),
  count<WorkCenterSummary>("waiting", "Waiting"),
  count<WorkCenterSummary>("hot", "Hot"),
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

const AREA_COLUMNS: SortColumn<AreaSummary>[] = [
  {
    key: "order",
    label: "Area",
    // Sorts in the areas' own order (SortOrder, then name); filters by name.
    value: (a) => a.area.name,
    sortValue: (a) => a.area.sortOrder ?? 9999,
    kind: "number",
  },
  count<AreaSummary>("workCenterCount", "Work centers"),
  count<AreaSummary>("running", "Running"),
  count<AreaSummary>("queued", "In queue"),
  count<AreaSummary>("late", "Late"),
  count<AreaSummary>("atRisk", "At risk"),
  count<AreaSummary>("behind", "Behind"),
  count<AreaSummary>("missingParts", "Missing parts"),
  count<AreaSummary>("waiting", "Waiting"),
];

/** Late first, most days first; then at risk; then behind. One number for the sortable table. */
const attentionRank = (j: AttentionJob) =>
  (j.timing.kind === "late" ? 200_000 : j.timing.kind === "atRisk" ? 100_000 : 0) + j.timing.days;

const ATTENTION_COLUMNS: SortColumn<AttentionJob>[] = [
  { key: "workCenter", label: "Work center", value: (j) => `${j.op.workCenter} · ${j.op.workCenterName}` },
  { key: "job", label: "Order · Op", value: (j) => `${j.op.orderNo} · ${j.op.operation}`, noFilter: true },
  { key: "hot", label: "Hot", value: (j) => (j.op.hot ? "Hot" : "") },
  { key: "material", label: "Material", value: (j) => j.op.material, noFilter: true },
  {
    key: "due",
    label: "Order due",
    kind: "date",
    value: (j) => j.op.orderDueDate ?? "",
    sortValue: (j) => (j.op.orderDueDate ? new Date(`${j.op.orderDueDate}T12:00:00Z`) : null),
    noFilter: true,
  },
  {
    key: "timing",
    label: "Late / at risk / behind",
    kind: "number",
    value: (j) => timingText(j.timing),
    sortValue: attentionRank,
  },
];

/**
 * The work center table fits its box with no sideways scroll (Tim,
 * 2026-12-02 — the MRB register's pattern): Name takes the width the others
 * leave and truncates; the counts are tight; and the ones least needed at a
 * glance drop out on narrower screens (they're on the tiles above and on each
 * work center's page). Next up is shown at every width. Header and cell share
 * the class, so a hidden column hides whole.
 */
const COLUMN_CLASS: Record<string, string> = {
  code: "px-3",
  name: "w-full max-w-0 px-3",
  area: "hidden max-w-[9rem] px-2 xl:table-cell",
  running: "px-2",
  queued: "px-2",
  late: "px-2",
  atRisk: "hidden px-2 lg:table-cell",
  behind: "hidden px-2 2xl:table-cell",
  sapStarted: "hidden px-2 xl:table-cell",
  missingParts: "hidden px-2 lg:table-cell",
  waiting: "hidden px-2 2xl:table-cell",
  hot: "px-2",
  nextUp: "px-3",
};

/** The attention list shows this many until asked for the rest. */
const INITIAL_ATTENTION_ROWS = 150;

/** ARC admins and area supervisors during the pilot (ShopFloorPilotGate); the kiosk is never gated. */
export function ShopFloorView() {
  return (
    <ShopFloorPilotGate>
      <ShopFloorOverview />
    </ShopFloorPilotGate>
  );
}

function ShopFloorOverview() {
  const navigate = useNavigate();
  const access = useShopFloorPageAccess();
  const [searchParams, setSearchParams] = useSearchParams();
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
  // An area (any selection but All): its work centers, or its orders' whole routes.
  const [viewMode, setViewMode] = useShopFloorViewMode();

  const { areas, supervised } = access;
  const areaParam = searchParams.get("area");
  // Hot jobs only (12-02): the work centers with hot work, and only hot jobs in the late list.
  const hotOnly = searchParams.get("hot") === "1";
  const setHotOnly = (on: boolean) => {
    const params = new URLSearchParams(searchParams);
    if (on) params.set("hot", "1");
    else params.delete("hot");
    setSearchParams(params, { replace: true });
  };
  const selection = useMemo(() => parseAreaSelection(areaParam, areas, supervised), [areaParam, areas, supervised]);
  const selectionKey = areaSelectionParam(selection);
  const setSelection = (next: AreaSelection) => {
    const params = new URLSearchParams(searchParams);
    params.set("area", areaSelectionParam(next));
    setSearchParams(params, { replace: true });
  };

  // Started in SAP split into active and idle by the last confirmation.
  const scheduleOps = useWithSapActivity(schedule.data, now);
  const ops = useMemo(
    () => withoutRecentlyFinished(scheduleOps ?? [], finishedKeys, claimed),
    [scheduleOps, finishedKeys, claimed],
  );
  // At risk needs each order's later ops — this whole-plant read has them all.
  const workLeft = useMemo(() => (schedule.data ? orderWorkLeft(ops) : null), [schedule.data, ops]);
  // …and every work center's whole queue, for the jobs ahead of each one.
  const queue = useMemo(() => ({ ops, claims: claims.data ?? [] }), [ops, claims.data]);
  const risk = useAtRiskContext(workLeft, now, queue);
  const summaries = useMemo(
    () => summarizeWorkCenters(ops, workCenters.data ?? [], now, claimed, risk.ctx),
    [ops, workCenters.data, now, claimed, risk.ctx],
  );
  const allCodes = useMemo(() => summaries.map((s) => s.code), [summaries]);
  const scope = useMemo(
    () => workCentersForSelection(selection, areas, supervised, allCodes),
    [selection, areas, supervised, allCodes],
  );
  const scoped = useMemo(() => (scope ? summaries.filter((s) => scope.has(s.code)) : summaries), [summaries, scope]);
  const withWork = useMemo(() => scoped.filter(hasOpenWork), [scoped]);
  const shown = useMemo(
    () => (hotOnly ? scoped.filter((s) => s.hot > 0) : showAll ? scoped : withWork),
    [hotOnly, scoped, showAll, withWork],
  );
  // The plant (or area) total, from the work centers once — never the sum of
  // areas, which can overlap.
  const totals = useMemo(() => addCounts(scoped), [scoped]);
  const hidden = scoped.length - withWork.length;

  // The areas table: every area on "All", the supervisor's own on "My areas".
  const areaRows = useMemo(() => {
    if (selection.kind === "all") return summarizeAreas(areas, summaries);
    if (selection.kind === "mine" && supervised.length > 1) return summarizeAreas(supervised, summaries);
    return [];
  }, [selection, areas, supervised, summaries]);
  const unassignedCount = useMemo(() => unassignedWorkCenters(allCodes, areas).length, [allCodes, areas]);

  // Late and behind across the selection — not on "All", where it would be
  // every late job at the plant (each work center's page has its own).
  const attention = useMemo(
    () =>
      selection.kind === "all"
        ? []
        : jobsNeedingAttention(ops, scope, now, claimed, risk.ctx).filter((j) => !hotOnly || j.op.hot),
    [selection, ops, scope, now, claimed, risk.ctx, hotOnly],
  );

  const workCenterNames = useMemo(
    () => new Map((workCenters.data ?? []).map((w) => [w.code, w.name])),
    [workCenters.data],
  );
  // The Orders view needs a set of work centers: not offered on All (every order at the plant).
  const ordersView = viewMode === "orders" && scope !== null;

  const columns = useMemo(() => COLUMNS(now, areas), [now, areas]);
  const table = useSortableTable<WorkCenterSummary>({
    rows: shown,
    columns,
    stableKey: (w) => summaries.indexOf(w),
    initialKey: "code",
  });

  const error = schedule.error ?? workCenters.error;
  const loading = schedule.isPending || workCenters.isPending || access.areasLoading;
  const label = areaSelectionLabel(selection, areas, supervised);

  const pickerOptions = useMemo(() => {
    const opts: { value: string; label: string }[] = [];
    if (supervised.length > 1) opts.push({ value: "mine", label: `My areas (${supervised.map((a) => a.name).join(", ")})` });
    for (const a of areas) {
      const mineToo = supervised.some((m) => m.id === a.id);
      opts.push({ value: String(a.id), label: mineToo ? `${a.name} · yours` : a.name });
    }
    opts.push({ value: "all", label: "All work centers" });
    if (unassignedCount > 0) opts.push({ value: "unassigned", label: `Work centers in no area (${unassignedCount})` });
    return opts;
  }, [areas, supervised, unassignedCount]);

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
          {access.canSeeBuildRequests && (
            <Link
              to="/operations/shop-floor/build-requests"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-fg hover:bg-surface-2"
            >
              <ClipboardList className="h-3.5 w-3.5" /> Build requests
            </Link>
          )}
          {access.canRelease && (
            <Link
              to="/operations/shop-floor/settings"
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-fg hover:bg-surface-2"
            >
              <Settings className="h-3.5 w-3.5" /> {access.canManage ? "Settings & open jobs" : "Open jobs"}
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
          {areas.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" data-testid="shop-floor-area-picker">
              <MapPinned className="h-4 w-4 text-fg-muted" />
              <span className="text-sm font-medium text-fg">Showing</span>
              <div className="w-full max-w-sm sm:w-80">
                <SingleSelect
                  options={pickerOptions}
                  selected={selectionKey}
                  onChange={(v) =>
                    v && setSelection(parseAreaSelection(v, areas, supervised))
                  }
                  clearable={false}
                  allLabel={label}
                  searchPlaceholder="Search areas…"
                  ariaLabel="Area"
                />
              </div>
              {selection.kind !== "all" && (
                <span className="text-xs text-fg-muted">
                  {scoped.length.toLocaleString()} work center{scoped.length === 1 ? "" : "s"}
                </span>
              )}
            </div>
          )}

          <ShopFloorCountTiles counts={totals} />
          {risk.problem && <p className="text-xs text-fg-muted">{risk.problem}</p>}
          <p className="text-[11px] text-fg-muted">
            Running means somebody started the job at a work center board. Late means a queued job's order is past
            its due date; At risk means it isn't late yet, but its order has more standard work left than its work
            center has working time before the due date; Behind means it's past its scheduled start but the order
            isn't due yet. Started in SAP is
            work SAP shows as partly confirmed with nobody on it at a board — active if it was last confirmed today
            or on the two working days before, idle if not. Jobs finished at a board are hidden until SAP confirms
            them.
            {totals.old > 0 &&
              ` ${totals.old.toLocaleString()} operation${totals.old === 1 ? " is" : "s are"} on old orders (scheduled over 90 days ago and never closed) and left out of these counts.`}
            {selection.kind === "all" &&
              areaRows.length > 0 &&
              " A work center can be in more than one area, so the area rows can add up to more than the total."}
          </p>

          {areaRows.length > 0 && (
            <AreasTable rows={areaRows} onPick={(a) => setSelection({ kind: "area", id: a.id })} />
          )}

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {scope !== null && <ShopFloorViewToggle value={ordersView ? "orders" : "queue"} onChange={setViewMode} />}
            {(totals.hot > 0 || hotOnly) && (
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input type="checkbox" checked={hotOnly} onChange={(e) => setHotOnly(e.target.checked)} />
                Hot jobs only ({totals.hot.toLocaleString()})
              </label>
            )}
            {hidden > 0 && !hotOnly && !ordersView && (
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
                Show {hidden.toLocaleString()} work center{hidden === 1 ? "" : "s"} with nothing open
              </label>
            )}
          </div>

          {ordersView ? (
            <ShopFloorOrderTree
              scopeOps={ops}
              scope={scope}
              now={now}
              claims={claims.data ?? []}
              finishedKeys={finishedKeys}
              risk={risk.ctx}
              workCenterNames={workCenterNames}
              hotOnly={hotOnly}
            />
          ) : table.rows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-12 text-center text-fg-muted">
              {summaries.length === 0
                ? "SAP lists no work centers."
                : scoped.length === 0
                  ? `${label} has no work centers SAP lists.`
                  : hotOnly
                    ? "No hot jobs here."
                    : "No work centers match."}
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
                    {w.hot > 0 && (
                      <>
                        <dt className="text-fg-muted">Hot</dt>
                        <dd className="tabular-nums text-fg">{w.hot}</dd>
                      </>
                    )}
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
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left">
                    {columns.map((c) => (
                      <SortableHeader
                        key={c.key}
                        label={c.label}
                        className={COLUMN_CLASS[c.key]}
                        {...table.headerProps(c.key)}
                      />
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
                      <td className={cn("whitespace-nowrap py-2 font-mono text-[12px]", COLUMN_CLASS.code)}>
                        <Link
                          to={`/operations/shop-floor/${encodeURIComponent(w.code)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-fg hover:underline"
                        >
                          {w.code}
                        </Link>
                      </td>
                      <td className={cn("py-2", COLUMN_CLASS.name)}>
                        <span className="block truncate" title={w.name}>
                          {w.name}
                        </span>
                      </td>
                      {areas.length > 0 && (
                        <td className={cn("py-2 text-[12px] text-fg-muted", COLUMN_CLASS.area)}>
                          <span className="block truncate" title={areaNamesFor(w.code, areas).join(", ")}>
                            {areaNamesFor(w.code, areas).join(", ") || "—"}
                          </span>
                        </td>
                      )}
                      <Num n={w.running} className={COLUMN_CLASS.running} />
                      <Num n={w.queued} className={COLUMN_CLASS.queued} />
                      <Num n={w.late} className={COLUMN_CLASS.late} />
                      <Num n={w.atRisk} className={COLUMN_CLASS.atRisk} />
                      <Num n={w.behind} className={COLUMN_CLASS.behind} />
                      {/* Started in SAP, and how many of them are idle (no confirmation in 3 working days). */}
                      <td
                        className={cn(
                          "whitespace-nowrap py-2 text-right tabular-nums",
                          COLUMN_CLASS.sapStarted,
                          w.sapStarted === 0 && "text-fg-muted",
                        )}
                      >
                        {w.sapStarted === 0 ? "—" : w.sapStarted.toLocaleString()}
                        {w.sapIdle > 0 && (
                          <span className="block text-[11px] text-fg-muted">{w.sapIdle.toLocaleString()} idle</span>
                        )}
                      </td>
                      <Num n={w.missingParts} className={COLUMN_CLASS.missingParts} />
                      <Num n={w.waiting} className={COLUMN_CLASS.waiting} />
                      <Num n={w.hot} className={COLUMN_CLASS.hot} />
                      <td className={cn("whitespace-nowrap py-2", COLUMN_CLASS.nextUp)}>
                        {w.nextUp ? (
                          <span className="flex flex-col gap-0.5">
                            <span className="font-medium">
                              {w.nextUp.orderNo} · {w.nextUp.operation}
                            </span>
                            <span className="text-[12px] text-fg-muted">
                              {w.nextUp.schedStart ? formatPlantWhen(w.nextUp.schedStart, now) : "No start date"}
                            </span>
                            {(w.nextUp.hot || w.nextUpTiming) && (
                              <span className="inline-flex items-center gap-1.5">
                                {w.nextUp.hot && <HotChip />}
                                {w.nextUpTiming && <TimingChip timing={w.nextUpTiming} />}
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

          {selection.kind !== "all" && !ordersView && <AttentionList key={selectionKey} jobs={attention} label={label} />}
        </>
      )}
    </div>
  );
}

/** One row per area: its totals. Picking one shows just that area. */
function AreasTable({ rows, onPick }: { rows: AreaSummary[]; onPick: (a: ShopFloorArea) => void }) {
  const table = useSortableTable<AreaSummary>({
    rows,
    columns: AREA_COLUMNS,
    stableKey: (r) => r.area.id,
    initialKey: "order",
  });
  return (
    <section className="flex flex-col gap-2" aria-label="Areas">
      <h2 className="text-sm font-semibold text-fg">Areas</h2>
      <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[760px] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-surface-2 text-left">
              {AREA_COLUMNS.map((c) => (
                <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r) => (
              <tr
                key={r.area.id}
                onClick={() => onPick(r.area)}
                className="cursor-pointer border-b border-border align-top last:border-0 hover:bg-surface-2"
              >
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPick(r.area);
                    }}
                    className="font-semibold text-fg hover:underline"
                  >
                    {r.area.name}
                  </button>
                  {r.area.supervisors.length > 0 && (
                    <span className="block text-[11px] text-fg-muted">
                      {r.area.supervisors.map((p) => p.displayName || p.email).join(", ")}
                    </span>
                  )}
                </td>
                <Num n={r.workCenterCount} muted />
                <Num n={r.running} />
                <Num n={r.queued} />
                <Num n={r.late} />
                <Num n={r.atRisk} />
                <Num n={r.behind} />
                <Num n={r.missingParts} />
                <Num n={r.waiting} />
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The selection's late, at-risk and behind jobs, across all its work centers. */
function AttentionList({ jobs, label }: { jobs: AttentionJob[]; label: string }) {
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const [showAll, setShowAll] = useState(false);
  const table = useSortableTable<AttentionJob>({
    rows: jobs,
    columns: ATTENTION_COLUMNS,
    stableKey: (j) => j.op.id,
    initialKey: "timing",
    initialDirection: "desc",
  });
  useEffect(() => setShowAll(false), [jobs]);
  const rows = showAll ? table.rows : table.rows.slice(0, INITIAL_ATTENTION_ROWS);
  const late = jobs.filter((j) => j.timing.kind === "late").length;
  const atRisk = jobs.filter((j) => j.timing.kind === "atRisk").length;
  return (
    <section className="flex flex-col gap-2" aria-label="Late, at risk and behind">
      <div>
        <h2 className="text-sm font-semibold text-fg">Late, at risk and behind · {label}</h2>
        <p className="text-[11px] text-fg-muted">
          {jobs.length === 0
            ? "Nothing queued here is late, at risk or behind."
            : `${late.toLocaleString()} late, ${atRisk.toLocaleString()} at risk, ${(jobs.length - late - atRisk).toLocaleString()} behind — across every work center shown above, most overdue first.`}
        </p>
      </div>
      {jobs.length > 0 && isPhone ? (
        <div className="flex flex-col gap-2">
          {rows.map((j) => (
            <Link
              key={j.op.id}
              to={`/operations/shop-floor/${encodeURIComponent(j.op.workCenter)}`}
              className="flex flex-col gap-1 rounded-lg border border-border bg-surface p-3"
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-fg">{orderOpLabel(j.op)}</span>
                <span className="inline-flex items-center gap-1.5">
                  {j.op.hot && <HotChip />}
                  <TimingChip timing={j.timing} />
                </span>
              </span>
              <span className="text-xs text-fg-muted">
                {j.op.workCenter} · {j.op.workCenterName}
                {j.op.material && ` · ${j.op.material}`}
                {j.op.orderDueDate && ` · due ${j.op.orderDueDate}`}
              </span>
            </Link>
          ))}
        </div>
      ) : jobs.length > 0 && (
        <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-left">
                {ATTENTION_COLUMNS.map((c) => (
                  <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((j) => (
                <tr
                  key={j.op.id}
                  onClick={() => navigate(`/operations/shop-floor/${encodeURIComponent(j.op.workCenter)}`)}
                  className="cursor-pointer border-b border-border align-top last:border-0 hover:bg-surface-2"
                >
                  <td className="px-3 py-2">
                    <span className="font-mono text-[12px] font-semibold text-fg">{j.op.workCenter}</span>
                    <span className="block text-[11px] text-fg-muted">{j.op.workCenterName}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {j.op.orderNo} · {j.op.operation}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">{j.op.hot ? <HotChip /> : null}</td>
                  <td className="px-3 py-2 text-[12px]">{j.op.material || "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2 text-[12px]">{j.op.orderDueDate ?? "—"}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    <TimingChip timing={j.timing} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!showAll && table.rows.length > INITIAL_ATTENTION_ROWS && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="w-fit text-sm font-medium text-accent hover:underline"
        >
          Show all {table.rows.length.toLocaleString()}
        </button>
      )}
    </section>
  );
}

function Num({ n, muted, className }: { n: number; muted?: boolean; className?: string }) {
  return (
    <td className={cn("px-3 py-2 text-right tabular-nums", className, (n === 0 || muted) && "text-fg-muted")}>
      {n === 0 ? "—" : n.toLocaleString()}
    </td>
  );
}

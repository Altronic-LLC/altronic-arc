import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Monitor, Warehouse } from "lucide-react";
import { describeShopFloorFailure } from "@/api/shopFloor";
import {
  usePlantClock,
  useShopFloorBoardStatus,
  useShopFloorSchedule,
  useShopFloorViewMode,
  useShopFloorWorkCenterOps,
  useShopFloorWorkCenters,
} from "@/hooks/useShopFloor";
import { ShopFloorOrderTree, ShopFloorViewToggle } from "@/components/ShopFloorOrderTree";
import { useOpenSfbClaims, useRecentlyFinishedKeys } from "@/hooks/useShopFloorClaims";
import { useSortableTable } from "@/hooks/useSortableTable";
import { useAtRiskContext, useWithSapActivity } from "@/hooks/useShopFloorRisk";
import { startedInSapLabel } from "@/lib/shopFloorSapActivity";
import type { AtRiskContext } from "@/lib/shopFloorRisk";
import { useIsPhone } from "@/hooks/useIsPhone";
import { DetailTopBar } from "@/components/DetailTopBar";
import { LoadingTasks } from "@/components/LoadingTasks";
import { SortableHeader } from "@/components/SortableTableHeader";
import {
  HotChip,
  OrderPriorityChips,
  SapLoadStamp,
  ShopFloorCountTiles,
  ShopFloorPilotGate,
  ShopFloorStatusChip,
  TimingChip,
} from "@/components/shopFloorAtoms";
import { formatPlantWhen } from "@/lib/plantTime";
import {
  boardRank,
  countOps,
  formatQty,
  formatWorkMinutes,
  isBoardOp,
  jobTiming,
  nextUp,
  NO_STD_TIME_LABEL,
  orderOpLabel,
  orderPriorityText,
  orderWorkLeft,
  SHOP_FLOOR_STATUS_LABEL,
  shopFloorStatus,
  uomLabel,
  withoutRecentlyFinished,
  type OrderWorkLeft,
  type ShopFloorOp,
} from "@/lib/shopFloor";
import type { SortColumn } from "@/lib/tableSort";
import { cn } from "@/lib/cn";

// =============================================================================
// One work center's queue, for a supervisor at a desk — the same rules the
// kiosk board will use, laid out as a table you can sort and filter. Read-only:
// starting and finishing jobs belongs to the kiosk, with a badge scan.
// =============================================================================

/** The order totals, or why there are none yet (they need the whole schedule, read for the overview). */
type WorkLeftState = { state: "ready"; byKey: Map<string, OrderWorkLeft> } | { state: "loading" } | { state: "failed" };

const COLUMNS = (
  now: Date,
  claimed: ReadonlySet<string>,
  workLeft: WorkLeftState,
  risk: AtRiskContext | null,
): SortColumn<ShopFloorOp>[] => [
  {
    key: "board",
    label: "Status",
    kind: "number",
    value: (o) => {
      if (o.stale) return "Old order";
      const status = shopFloorStatus(o, claimed);
      return status === "sap-started" ? startedInSapLabel(o) : SHOP_FLOOR_STATUS_LABEL[status];
    },
    sortValue: (o) => boardRank(o, claimed),
  },
  { key: "order", label: "Order · Op", value: (o) => `${o.orderNo} · ${o.operation}`, noFilter: true },
  // SAP's order priority (12-02): HOT, M (hidden on kiosks), Build request, or a raw 0 / 3.
  { key: "priority", label: "Priority", value: (o) => orderPriorityText(o) },
  { key: "text", label: "Operation", value: (o) => o.operationText },
  { key: "material", label: "Material", value: (o) => o.material, noFilter: true },
  {
    key: "qty",
    label: "To run",
    kind: "number",
    value: (o) => formatQty(o.qtyRemaining),
    sortValue: (o) => o.qtyRemaining,
    noFilter: true,
  },
  {
    key: "stdLeft",
    label: "Std time left",
    kind: "number",
    value: (o) => (o.noStdTime || o.stdMinRemaining === null ? NO_STD_TIME_LABEL : formatWorkMinutes(o.stdMinRemaining)),
    sortValue: (o) => o.stdMinRemaining,
    noFilter: true,
  },
  {
    key: "orderLeft",
    label: "Order work left",
    kind: "number",
    value: (o) => {
      const m = workLeft.state === "ready" ? workLeft.byKey.get(o.key)?.minutes : null;
      return m === null || m === undefined ? "" : formatWorkMinutes(m);
    },
    sortValue: (o) => (workLeft.state === "ready" ? (workLeft.byKey.get(o.key)?.minutes ?? null) : null),
    noFilter: true,
  },
  {
    key: "start",
    label: "Scheduled start",
    kind: "date",
    value: (o) => (o.schedStart ? formatPlantWhen(o.schedStart, now) : ""),
    sortValue: (o) => o.schedStart,
    noFilter: true,
  },
  {
    key: "late",
    label: "Late / at risk / behind",
    kind: "number",
    // Filter by kind; sort late (order past due) above at risk above behind,
    // most days first on a descending sort.
    value: (o) => {
      const t = jobTiming(o, now, claimed, risk);
      return t ? (t.kind === "late" ? "Late" : t.kind === "atRisk" ? "At risk" : "Behind") : "";
    },
    sortValue: (o) => {
      const t = jobTiming(o, now, claimed, risk);
      return t ? (t.kind === "late" ? 200_000 : t.kind === "atRisk" ? 100_000 : 0) + t.days : null;
    },
  },
  { key: "control", label: "Control key", value: (o) => o.controlKey },
  {
    key: "due",
    label: "Order due",
    kind: "date",
    value: (o) => o.orderDueDate ?? "",
    sortValue: (o) => (o.orderDueDate ? new Date(`${o.orderDueDate}T12:00:00Z`) : null),
    noFilter: true,
  },
];

/** ARC admins only during the pilot (ShopFloorPilotGate). */
export function ShopFloorWorkCenterView() {
  return (
    <ShopFloorPilotGate>
      <WorkCenterScreen />
    </ShopFloorPilotGate>
  );
}

function WorkCenterScreen() {
  const { workCenter = "" } = useParams<{ workCenter: string }>();
  const now = usePlantClock();
  const status = useShopFloorBoardStatus();
  const opsQ = useShopFloorWorkCenterOps(workCenter);
  const workCenters = useShopFloorWorkCenters();
  const isPhone = useIsPhone();
  const [showOld, setShowOld] = useState(false);
  // Queue (one row per step here) or Orders (each order's whole route).
  const [viewMode, setViewMode] = useShopFloorViewMode();
  // Hot only, in the address so it can be bookmarked or sent.
  const [searchParams, setSearchParams] = useSearchParams();
  const hotOnly = searchParams.get("hot") === "1";
  const setHotOnly = (on: boolean) => {
    const next = new URLSearchParams(searchParams);
    if (on) next.set("hot", "1");
    else next.delete("hot");
    setSearchParams(next, { replace: true });
  };

  const scheduleQ = useShopFloorSchedule();
  const claimsQ = useOpenSfbClaims();
  const finishedKeys = useRecentlyFinishedKeys();
  const claimByKey = useMemo(
    () => new Map((claimsQ.data ?? []).filter((c) => c.workCenter === workCenter).map((c) => [c.orderOpKey, c])),
    [claimsQ.data, workCenter],
  );
  const claimed = useMemo(() => new Set(claimByKey.keys()), [claimByKey]);
  // Started in SAP split into active and idle by the last confirmation.
  const wcOps = useWithSapActivity(opsQ.data, now);
  const all = useMemo(
    () => withoutRecentlyFinished((wcOps ?? []).filter(isBoardOp), finishedKeys, claimed),
    [wcOps, finishedKeys, claimed],
  );
  // An order's later ops sit at other work centers, so its total needs the
  // whole schedule: the overview's read, shared through the cache.
  const allClaimed = useMemo(() => new Set((claimsQ.data ?? []).map((c) => c.orderOpKey)), [claimsQ.data]);
  const workLeft = useMemo<WorkLeftState>(() => {
    if (scheduleQ.data) {
      return { state: "ready", byKey: orderWorkLeft(withoutRecentlyFinished(scheduleQ.data, finishedKeys, allClaimed)) };
    }
    return scheduleQ.isError ? { state: "failed" } : { state: "loading" };
  }, [scheduleQ.data, scheduleQ.isError, finishedKeys, allClaimed]);
  // The jobs ahead of each one: this work center's whole queue and its claims.
  const queue = useMemo(() => ({ ops: all, claims: [...claimByKey.values()] }), [all, claimByKey]);
  const risk = useAtRiskContext(workLeft.state === "ready" ? workLeft.byKey : null, now, queue);
  const oldCount = all.filter((o) => o.stale).length;
  const rows = useMemo(
    () => all.filter((o) => (showOld || !o.stale) && (!hotOnly || o.hot)),
    [all, showOld, hotOnly],
  );
  const hotCount = useMemo(() => all.filter((o) => o.hot && !o.stale).length, [all]);
  const counts = useMemo(() => countOps(all, now, claimed, risk.ctx), [all, now, claimed, risk.ctx]);
  const next = useMemo(() => nextUp(all, claimed), [all, claimed]);
  const workCenterNames = useMemo(
    () => new Map((workCenters.data ?? []).map((w) => [w.code, w.name])),
    [workCenters.data],
  );
  const scopeSet = useMemo(() => new Set([workCenter]), [workCenter]);
  const name =
    workCenters.data?.find((w) => w.code === workCenter)?.name ||
    all.find((o) => o.workCenterName)?.workCenterName ||
    workCenter;

  const columns = useMemo(() => COLUMNS(now, claimed, workLeft, risk.ctx), [now, claimed, workLeft, risk.ctx]);
  const table = useSortableTable<ShopFloorOp>({
    rows,
    columns,
    stableKey: (o) => o.id,
    initialKey: "board",
  });

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
      <DetailTopBar category="Shop Floor" listTo="/operations/shop-floor" />
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cooper-green/10 text-cooper-green">
            <Warehouse className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">Work center</div>
            <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">
              {workCenter} · {name}
            </h1>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
          <SapLoadStamp
            status={status.data}
            failure={status.isError ? describeShopFloorFailure(status.error) : null}
            now={now}
          />
          <Link
            to={`/operations/shop-floor/kiosk?wc=${encodeURIComponent(workCenter)}`}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-sm font-medium text-fg shadow-xs hover:bg-surface-2"
          >
            <Monitor className="h-4 w-4" />
            Open kiosk board
          </Link>
        </div>
      </header>

      {opsQ.error ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't load this work center's schedule: {describeShopFloorFailure(opsQ.error)}{" "}
          <button onClick={() => void opsQ.refetch()} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : opsQ.isPending ? (
        <LoadingTasks noun="the work center's schedule" />
      ) : (
        <>
          <ShopFloorCountTiles counts={counts} />
          {risk.problem && <p className="text-xs text-fg-muted">{risk.problem}</p>}
          <NextUpCard op={next} now={now} workLeft={workLeft} risk={risk.ctx} />

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <ShopFloorViewToggle value={viewMode} onChange={setViewMode} />
            {(hotCount > 0 || hotOnly) && (
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input type="checkbox" checked={hotOnly} onChange={(e) => setHotOnly(e.target.checked)} />
                Hot jobs only ({hotCount.toLocaleString()})
              </label>
            )}
            {oldCount > 0 && (
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                <input type="checkbox" checked={showOld} onChange={(e) => setShowOld(e.target.checked)} />
                Show {oldCount.toLocaleString()} operation{oldCount === 1 ? "" : "s"} on old orders (scheduled over 90
                days ago, never closed)
              </label>
            )}
          </div>

          {viewMode === "orders" ? (
            <ShopFloorOrderTree
              scopeOps={all}
              scope={scopeSet}
              now={now}
              claims={claimsQ.data ?? []}
              finishedKeys={finishedKeys}
              risk={risk.ctx}
              workCenterNames={workCenterNames}
              includeOld={showOld}
              hotOnly={hotOnly}
            />
          ) : table.rows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-12 text-center text-fg-muted">
              {all.length === 0
                ? "No open operations at this work center."
                : hotOnly
                  ? "No hot jobs here."
                  : "No operations match."}
            </div>
          ) : isPhone ? (
            <div className="flex flex-col gap-2">
              {table.rows.map((o) => (
                <OpCard
                  key={o.key}
                  op={o}
                  now={now}
                  who={claimByKey.get(o.key)?.employeeName}
                  workLeft={workLeft}
                  risk={risk.ctx}
                />
              ))}
            </div>
          ) : (
            <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[1400px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left">
                    {columns.map((c) => (
                      <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((o) => {
                    const timing = jobTiming(o, now, claimed, risk.ctx);
                    return (
                      <tr
                        key={o.key}
                        className={cn(
                          "border-b border-border align-top last:border-0",
                          o.key === next?.key && "bg-ajax-yellow/10",
                          o.stale && "text-fg-muted",
                        )}
                      >
                        <td className="whitespace-nowrap px-3 py-2">
                          <StatusCell op={o} isNext={o.key === next?.key} who={claimByKey.get(o.key)?.employeeName} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 font-semibold">
                          {o.orderNo} · {o.operation}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          <OrderPriorityChips op={o} />
                        </td>
                        <td className="px-3 py-2">{o.operationText || "—"}</td>
                        <td className="px-3 py-2">
                          <span className="block whitespace-nowrap font-mono text-[12px]">{o.material || "—"}</span>
                          {o.materialDesc && <span className="block text-[12px] text-fg-muted">{o.materialDesc}</span>}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                          {formatQty(o.qtyRemaining)} {uomLabel(o.uom)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                          <StdTimeLeft op={o} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                          <OrderWorkLeftCell op={o} workLeft={workLeft} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {o.schedStart ? formatPlantWhen(o.schedStart, now) : "—"}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">{timing ? <TimingChip timing={timing} /> : "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">{o.controlKey || "—"}</td>
                        <td className="whitespace-nowrap px-3 py-2">{o.orderDueDate ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function StatusCell({ op, isNext, who }: { op: ShopFloorOp; isNext: boolean; who?: string }) {
  if (op.stale) return <span className="text-[11px] text-fg-muted">Old order</span>;
  const claimed = who !== undefined ? new Set([op.key]) : undefined;
  const status = shopFloorStatus(op, claimed);
  return (
    <span className="inline-flex flex-col gap-0.5">
      <ShopFloorStatusChip status={status} op={op} />
      {who && <span className="text-[11px] font-semibold text-fg">{who}</span>}
      {isNext && <span className="text-[11px] font-semibold text-fg">Next up</span>}
      {status === "sap-started" && op.sapActivity && (
        <span className="text-[11px] text-fg-muted">
          {op.lastConfirmedAt ? `Last confirmed ${formatPlantWhen(op.lastConfirmedAt, new Date())}` : "No confirmation on record"}
        </span>
      )}
      {status === "waiting" && op.waitingOnOp && (
        <span className="text-[11px] text-fg-muted">Waiting on op {op.waitingOnOp}</span>
      )}
      {status === "queued" && op.queueSeq !== null && !isNext && (
        <span className="text-[11px] text-fg-muted">#{op.queueSeq} in SAP's queue</span>
      )}
    </span>
  );
}

/**
 * This op's standard minutes left, or "No std time", quietly: the routing
 * gives it no labor time, so how long it takes is unknown, not nothing.
 */
function StdTimeLeft({ op }: { op: ShopFloorOp }) {
  if (op.noStdTime || op.stdMinRemaining === null) {
    return (
      <span
        className="text-[12px] text-fg-muted"
        title="The SAP routing gives this operation no labor time, so ARC can't say how long it takes."
      >
        {NO_STD_TIME_LABEL}
      </span>
    );
  }
  return <>{formatWorkMinutes(op.stdMinRemaining)}</>;
}

/** This op plus the order's later ops: what has to be done by the order's due date. */
function OrderWorkLeftCell({ op, workLeft }: { op: ShopFloorOp; workLeft: WorkLeftState }) {
  if (workLeft.state === "loading") return <span className="text-fg-muted">…</span>;
  if (workLeft.state === "failed") {
    return (
      <span className="text-fg-muted" title="Couldn't read the rest of the schedule to add up the order's later operations.">
        —
      </span>
    );
  }
  const w = workLeft.byKey.get(op.key);
  if (!w || w.minutes === null) return <span className="text-fg-muted">—</span>;
  return (
    <span className="inline-flex flex-col items-end">
      <span>{formatWorkMinutes(w.minutes)}</span>
      {/* Nothing under it when it's this op alone: the same figure as the column before. */}
      {w.ops > 1 && <span className="text-[11px] text-fg-muted">{orderWorkLeftNote(w)}</span>}
    </span>
  );
}

/** "3 ops", "3 ops · 1 with no std time". */
function orderWorkLeftNote(w: OrderWorkLeft): string {
  const ops = `${w.ops} ops`;
  return w.unknownOps > 0 ? `${ops} · ${w.unknownOps} with no std time` : ops;
}

/** The job to start next — yellow, or red when its order is past due (the mockup); an At risk or Behind chip otherwise. */
function NextUpCard({
  op,
  now,
  workLeft,
  risk,
}: {
  op: ShopFloorOp | null;
  now: Date;
  workLeft: WorkLeftState;
  risk: AtRiskContext | null;
}) {
  if (!op) {
    return (
      <div className="rounded-lg border border-dashed border-border p-4 text-sm text-fg-muted">
        No jobs waiting at this work center.
      </div>
    );
  }
  const timing = jobTiming(op, now, undefined, risk);
  const late = timing?.kind === "late";
  return (
    <section
      aria-label="Next up"
      className={cn(
        "flex flex-col gap-1 rounded-lg border-2 p-4",
        late ? "border-cooper-red bg-cooper-red/10" : "border-ajax-yellow bg-ajax-yellow/10",
      )}
    >
      <div className="flex items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-fg">Next up</span>
        {op.hot && <HotChip />}
        {timing && <TimingChip timing={timing} />}
      </div>
      <div className="font-display text-xl font-bold text-fg sm:text-2xl">{orderOpLabel(op)}</div>
      <div className="text-sm text-fg">
        {op.material} {op.materialDesc}
        {op.operationText && <span className="text-fg-muted"> · {op.operationText}</span>}
      </div>
      <div className="flex flex-wrap gap-x-6 text-sm font-semibold text-fg">
        <span>
          {formatQty(op.qtyRemaining)} {uomLabel(op.uom)} to run
        </span>
        {op.schedStart && <span>Scheduled start {formatPlantWhen(op.schedStart, now)}</span>}
        <span>
          {op.noStdTime || op.stdMinRemaining === null ? (
            <span className="font-normal text-fg-muted">{NO_STD_TIME_LABEL}</span>
          ) : (
            <>{formatWorkMinutes(op.stdMinRemaining)} of work</>
          )}
        </span>
        <OrderWorkLeftLine op={op} workLeft={workLeft} />
      </div>
    </section>
  );
}

/** "Order: 13 h left (2 ops)", only when the order has more after this op. */
function OrderWorkLeftLine({ op, workLeft }: { op: ShopFloorOp; workLeft: WorkLeftState }) {
  if (workLeft.state !== "ready") return null;
  const w = workLeft.byKey.get(op.key);
  if (!w || w.minutes === null || w.ops < 2) return null;
  return (
    <span>
      Order: {formatWorkMinutes(w.minutes)} left ({orderWorkLeftNote(w)})
    </span>
  );
}

function OpCard({
  op,
  now,
  who,
  workLeft,
  risk,
}: {
  op: ShopFloorOp;
  now: Date;
  who?: string;
  workLeft: WorkLeftState;
  risk: AtRiskContext | null;
}) {
  const timing = jobTiming(op, now, who !== undefined ? new Set([op.key]) : undefined, risk);
  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border border-border bg-surface p-3", op.stale && "opacity-70")}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-semibold text-fg">
          {op.orderNo} · {op.operation}
        </span>
        <StatusCell op={op} isNext={false} who={who} />
      </div>
      <div className="text-xs text-fg">
        {op.material} {op.materialDesc}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
        <span>
          {formatQty(op.qtyRemaining)} {uomLabel(op.uom)}
        </span>
        {op.schedStart && <span>· {formatPlantWhen(op.schedStart, now)}</span>}
        <OrderPriorityChips op={op} />
        {timing && <TimingChip timing={timing} />}
      </div>
      <div className="flex flex-wrap items-center gap-x-3 text-xs text-fg-muted">
        <span>
          <StdTimeLeft op={op} />
          {!op.noStdTime && op.stdMinRemaining !== null && " of work"}
        </span>
        <OrderWorkLeftLine op={op} workLeft={workLeft} />
      </div>
    </div>
  );
}

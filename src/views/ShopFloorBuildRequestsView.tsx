import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Check, ChevronDown, ChevronRight, ClipboardList } from "lucide-react";
import { describeShopFloorFailure } from "@/api/shopFloor";
import { useBuildRequestOps, usePlantClock, useShopFloorBoardStatus } from "@/hooks/useShopFloor";
import { useOpenSfbClaims, useRecentlyFinishedKeys } from "@/hooks/useShopFloorClaims";
import { useShopFloorOrderOps } from "@/hooks/useShopFloorRisk";
import { useIsPhone } from "@/hooks/useIsPhone";
import { DetailTopBar } from "@/components/DetailTopBar";
import { LoadingTasks } from "@/components/LoadingTasks";
import { SearchInput } from "@/components/SearchInput";
import { BuildRequestsGate, SapLoadStamp, ShopFloorStatusChip } from "@/components/shopFloorAtoms";
import { formatPlantWhen } from "@/lib/plantTime";
import { formatQty, orderTypeLabel, uomLabel, type ShopFloorOp } from "@/lib/shopFloor";
import {
  BUILD_REQUEST_SECTIONS,
  buildRequestTree,
  isOpDone,
  matchesBuildRequest,
  opStateLabel,
  orderStateLabel,
  progressText,
  type BuildRequestLive,
  type BuildRequestOpView,
  type BuildRequestOrder,
  type BuildRequestSection,
} from "@/lib/shopFloorBuildRequests";
import { cn } from "@/lib/cn";

// =============================================================================
// Build requests (/operations/shop-floor/build-requests) — the Manufacturing
// Engineer's page (contract §4a, 12-02). Every build-request order (priority
// B) from Fabric's build_request_ops, as order → operations: done steps,
// unreleased orders and all. Open steps of a released order show where they
// stand on the floor right now, from the schedule and the board claims —
// judged by the kiosk's own status rule. Read-only.
//
// Who opens it: ARC admins and the supervisors of a build-request area on SFB
// Areas (Tim, 2026-12-02). Which orders Fabric includes (completed ones for a
// while, every unreleased one, old ones flagged) is Fabric's to decide, so
// nothing here filters by date.
// =============================================================================

type Show = "all" | BuildRequestSection;
type SortBy = "due" | "order" | "created";

const SORT_LABEL: Record<SortBy, string> = { due: "Due date", order: "Order number", created: "Created" };

export function ShopFloorBuildRequestsView() {
  return (
    <BuildRequestsGate>
      <BuildRequestsScreen />
    </BuildRequestsGate>
  );
}

function BuildRequestsScreen() {
  const now = usePlantClock();
  const status = useShopFloorBoardStatus();
  const opsQ = useBuildRequestOps();
  const claimsQ = useOpenSfbClaims();
  const finishedKeys = useRecentlyFinishedKeys();
  const isPhone = useIsPhone();
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("due");
  const [showAllSteps, setShowAllSteps] = useState(false);
  // Opened / closed by hand; an order nobody has touched follows its default
  // (in work open, the rest closed).
  const [toggled, setToggled] = useState<Map<string, boolean>>(new Map());

  const showParam = searchParams.get("show");
  const show: Show = BUILD_REQUEST_SECTIONS.some((s) => s.id === showParam) ? (showParam as BuildRequestSection) : "all";
  const setShow = (next: Show) => {
    const params = new URLSearchParams(searchParams);
    if (next === "all") params.delete("show");
    else params.set("show", next);
    setSearchParams(params, { replace: true });
  };

  // Live status for released orders' open steps: their schedule rows.
  const releasedOrders = useMemo(
    () => [...new Set((opsQ.data ?? []).filter((o) => o.orderState === "RELEASED").map((o) => o.orderNo))],
    [opsQ.data],
  );
  const scheduleQ = useShopFloorOrderOps(releasedOrders);
  const scheduleByKey = useMemo<Map<string, ShopFloorOp> | null>(
    () => (scheduleQ.data ? new Map(scheduleQ.data.map((o) => [o.key, o])) : null),
    [scheduleQ.data],
  );

  const orders = useMemo(
    () => buildRequestTree(opsQ.data ?? [], releasedOrders.length > 0 ? scheduleByKey : new Map(), claimsQ.data ?? [], finishedKeys),
    [opsQ.data, releasedOrders.length, scheduleByKey, claimsQ.data, finishedKeys],
  );
  const counts = useMemo(() => {
    const c: Record<Show, number> = { all: orders.length, "not-released": 0, "in-work": 0, completed: 0 };
    for (const o of orders) c[o.section]++;
    return c;
  }, [orders]);
  const shown = useMemo(() => {
    const list = orders.filter((o) => (show === "all" || o.section === show) && matchesBuildRequest(o, query));
    if (sortBy === "due") return list; // the tree's own order: section, then due date
    const key = (o: BuildRequestOrder) => (sortBy === "order" ? o.orderNo : (o.createdDate ?? ""));
    return [...list].sort((a, b) => key(b).localeCompare(key(a), undefined, { numeric: true }));
  }, [orders, show, query, sortBy]);

  const isOpen = (o: BuildRequestOrder) => toggled.get(o.orderNo) ?? o.section === "in-work";
  const setAll = (open: boolean) => setToggled(new Map(shown.map((o) => [o.orderNo, open])));

  return (
    <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
      <DetailTopBar category="Shop Floor" listTo="/operations/shop-floor" />
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-superior-blue/10 text-superior-blue">
            <ClipboardList className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">Build requests</h1>
            <p className="text-xs text-fg-muted">
              Every build-request order in SAP (priority B), step by step — done steps and orders not yet released
              too. An open step of a released order shows where it is on the floor now. SAP's copy refreshes every 30
              minutes.
            </p>
          </div>
        </div>
        <SapLoadStamp
          status={status.data}
          failure={status.isError ? describeShopFloorFailure(status.error) : null}
          now={now}
        />
      </header>

      {opsQ.error && !opsQ.data ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't load the build requests: {describeShopFloorFailure(opsQ.error)}{" "}
          <button onClick={() => void opsQ.refetch()} className="font-semibold underline">
            Try again
          </button>
        </div>
      ) : opsQ.isPending ? (
        <LoadingTasks noun="the build requests" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Show">
            {(["all", ...BUILD_REQUEST_SECTIONS.map((s) => s.id)] as Show[]).map((id) => (
              <button
                key={id}
                type="button"
                aria-pressed={show === id}
                onClick={() => setShow(id)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-medium",
                  show === id ? "border-fg bg-fg text-bg" : "border-border bg-surface text-fg hover:bg-surface-2",
                )}
              >
                {id === "all" ? "All" : BUILD_REQUEST_SECTIONS.find((s) => s.id === id)?.label} · {counts[id]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="w-full sm:w-96">
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder="Search order, material, work center…"
                ariaLabel="Search build requests"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              Sort by
              <select
                className="select w-auto!"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortBy)}
                aria-label="Sort by"
              >
                {(Object.keys(SORT_LABEL) as SortBy[]).map((k) => (
                  <option key={k} value={k}>
                    {SORT_LABEL[k]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-fg-muted">
              <input type="checkbox" checked={showAllSteps} onChange={(e) => setShowAllSteps(e.target.checked)} />
              Show every step (incl. material consumption)
            </label>
            <span className="flex gap-3 text-sm sm:ml-auto">
              <button type="button" onClick={() => setAll(true)} className="font-medium text-accent hover:underline">
                Expand all
              </button>
              <button type="button" onClick={() => setAll(false)} className="font-medium text-accent hover:underline">
                Collapse all
              </button>
            </span>
          </div>

          {scheduleQ.isError && (
            <p className="text-xs text-fg-muted">
              Couldn't read the schedule, so open steps don't show where they are on the floor:{" "}
              {describeShopFloorFailure(scheduleQ.error)}
            </p>
          )}

          {shown.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-12 text-center text-fg-muted">
              {orders.length === 0 ? "No build-request orders in SAP." : "No build requests match."}
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {shown.map((o) => (
                <OrderCard
                  key={o.orderNo}
                  order={o}
                  open={isOpen(o)}
                  onToggle={() => setToggled((m) => new Map(m).set(o.orderNo, !isOpen(o)))}
                  showAllSteps={showAllSteps}
                  liveLoading={scheduleQ.isPending && o.state === "RELEASED"}
                  isPhone={isPhone}
                  now={now}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const STATE_CHIP: Record<string, string> = {
  CREATED: "border-border bg-surface-2",
  RELEASE_REJECTED: "border-cooper-red/50 bg-cooper-red/10",
  RELEASED: "border-ajax-yellow/60 bg-ajax-yellow/10",
  COMPLETED: "border-cooper-green/50 bg-cooper-green/10",
};

function Chip({ className, children, title }: { className: string; children: ReactNode; title?: string }) {
  return (
    <span
      title={title}
      className={cn("inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium text-fg", className)}
    >
      {children}
    </span>
  );
}

function OrderCard({
  order: o,
  open,
  onToggle,
  showAllSteps,
  liveLoading,
  isPhone,
  now,
}: {
  order: BuildRequestOrder;
  open: boolean;
  onToggle: () => void;
  showAllSteps: boolean;
  liveLoading: boolean;
  isPhone: boolean;
  now: Date;
}) {
  const steps = showAllSteps ? o.ops : o.ops.filter((v) => !v.op.nonWork);
  const hidden = o.ops.length - steps.length;
  const current = o.currentOp;
  return (
    <section
      aria-label={`Order ${o.orderNo}`}
      className={cn("rounded-lg border border-border bg-surface", o.section === "completed" && "opacity-90")}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-3 text-left hover:bg-surface-2 sm:p-4"
      >
        {open ? (
          <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-fg-muted" />
        ) : (
          <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-fg-muted" />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-semibold text-fg">Order {o.orderNo}</span>
            <Chip className={STATE_CHIP[o.state] ?? "border-border bg-surface-2"}>{orderStateLabel(o.state)}</Chip>
            {o.missingParts && <Chip className="border-dashed border-cooper-gray bg-surface-2">Missing parts</Chip>}
            {o.stale && (
              <Chip className="border-border bg-surface-2" title="Not completed, and scheduled to start over 90 days ago">
                Old
              </Chip>
            )}
          </span>
          <span className="text-sm text-fg">
            <span className="font-mono text-[12px]">{o.material}</span> {o.materialDesc}
            {o.orderQty !== null && (
              <span className="text-fg-muted">
                {" "}
                · {formatQty(o.orderQty)} {uomLabel(o.uom)}
              </span>
            )}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-fg-muted">
            <span>{progressText(o)}</span>
            {current && (
              <span>
                Now at op {current.operation} · {current.workCenterName || current.workCenter}
                {current.workCenterName && current.workCenter && ` (${current.workCenter})`}
              </span>
            )}
            {o.orderType && <span>Order type {orderTypeLabel(o.orderType)}</span>}
            {o.dueDate && <span>Due {o.dueDate}</span>}
            {o.completedDate && <span>Completed {o.completedDate}</span>}
            {o.createdDate && (
              <span>
                Created {o.createdDate}
                {o.createdBy && ` by ${o.createdBy}`}
              </span>
            )}
          </span>
        </span>
      </button>

      {open && (
        <div className="border-t border-border">
          {isPhone ? (
            <ul className="flex flex-col divide-y divide-border">
              {steps.map((v) => (
                <li key={v.op.key} className={cn("flex flex-col gap-1 p-3 text-xs", stepMuted(v) && "text-fg-muted")}>
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {isOpDone(v.op) && <Check className="h-4 w-4 text-cooper-green" aria-label="Done" />}
                    Op {v.op.operation} · {v.op.operationText || "—"}
                  </span>
                  <span>
                    {v.op.workCenterName || v.op.workCenter} · {opStateLabel(v.op)}
                  </span>
                  <QtyText v={v} labelled />
                  <LiveCell v={v} loading={liveLoading} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="scroll-elegant overflow-x-auto">
              <table className="w-full min-w-[980px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left text-[11px] uppercase tracking-wider text-fg-muted">
                    <th className="px-3 py-2 font-semibold">Op</th>
                    <th className="px-3 py-2 font-semibold">Operation</th>
                    <th className="px-3 py-2 font-semibold">Work center</th>
                    <th className="px-3 py-2 font-semibold">Step</th>
                    <th className="px-3 py-2 text-right font-semibold">Qty · yield · scrap</th>
                    <th className="px-3 py-2 font-semibold">Last confirmed</th>
                    <th className="px-3 py-2 font-semibold">On the floor now</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((v) => (
                    <tr key={v.op.key} className={cn("border-b border-border align-top last:border-0", stepMuted(v) && "text-fg-muted")}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">
                        <span className="inline-flex items-center gap-1.5">
                          {isOpDone(v.op) ? (
                            <Check className="h-4 w-4 text-cooper-green" aria-label="Done" />
                          ) : (
                            <span className="inline-block w-4" />
                          )}
                          {v.op.operation}
                        </span>
                      </td>
                      <td className="px-3 py-2">{v.op.operationText || "—"}</td>
                      <td className="px-3 py-2">
                        {v.op.workCenter ? (
                          <Link
                            to={`/operations/shop-floor/${encodeURIComponent(v.op.workCenter)}`}
                            className="hover:underline"
                          >
                            {v.op.workCenterName || v.op.workCenter}
                          </Link>
                        ) : (
                          "—"
                        )}
                        {v.op.workCenterName && (
                          <span className="block font-mono text-[11px] text-fg-muted">{v.op.workCenter}</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">{opStateLabel(v.op)}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        <QtyText v={v} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {v.op.lastConfirmedAt ? formatPlantWhen(v.op.lastConfirmedAt, now) : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <LiveCell v={v} loading={liveLoading} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {hidden > 0 && (
            <p className="px-3 py-2 text-[11px] text-fg-muted">
              {hidden} material consumption step{hidden === 1 ? "" : "s"} hidden.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

/** Done steps and steps of an unreleased order read quieter: they're not the work to chase. */
function stepMuted(v: BuildRequestOpView): boolean {
  return isOpDone(v.op) || v.op.opState === "NOT_RELEASED" || v.op.nonWork;
}

/**
 * "5 · 5 · 0" (qty · yield · scrap), or nothing for a step SAP closed by
 * status alone — backflushed, so it has no quantities (its Step says so).
 */
function QtyText({ v, labelled = false }: { v: BuildRequestOpView; labelled?: boolean }) {
  if (v.op.opState === "DONE" && v.op.doneSource === "STATUS") {
    return labelled ? null : (
      <span className="text-fg-muted" title="Closed by SAP status when a later milestone was confirmed — no quantities">
        —
      </span>
    );
  }
  if (labelled) {
    return (
      <span>
        Qty {formatQty(v.op.opQty)} · yield {formatQty(v.op.yieldConfirmed)} · scrap {formatQty(v.op.scrapConfirmed)}
      </span>
    );
  }
  return (
    <span>
      {formatQty(v.op.opQty)} · {formatQty(v.op.yieldConfirmed)} · {formatQty(v.op.scrapConfirmed)}
    </span>
  );
}

function LiveCell({ v, loading }: { v: BuildRequestOpView; loading: boolean }) {
  if (v.live === undefined) {
    return loading && !isOpDone(v.op) && v.op.orderState === "RELEASED" ? <span className="text-fg-muted">…</span> : null;
  }
  if (v.live === null) {
    return (
      <span className="text-fg-muted" title="The schedule is SAP's copy from the last 30-minute load">
        Not on the schedule yet
      </span>
    );
  }
  return <LiveStatus live={v.live} />;
}

function LiveStatus({ live }: { live: BuildRequestLive }) {
  if (live.finishedAtBoard) return <span>Finished at a board — waiting for SAP</span>;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <ShopFloorStatusChip status={live.status} />
      {live.operator && <span className="text-[11px] font-semibold text-fg">{live.operator}</span>}
      {live.queueSeq !== null && <span className="text-[11px] text-fg-muted">#{live.queueSeq} in SAP's queue</span>}
      {live.waitingOnOp && <span className="text-[11px] text-fg-muted">on op {live.waitingOnOp}</span>}
    </span>
  );
}

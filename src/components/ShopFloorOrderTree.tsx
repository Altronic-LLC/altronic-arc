import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronDown, ChevronRight } from "lucide-react";
import { useOrderTreeData, type ShopFloorViewMode } from "@/hooks/useShopFloor";
import { useIsPhone } from "@/hooks/useIsPhone";
import { describeShopFloorFailure } from "@/api/shopFloor";
import { SearchInput } from "./SearchInput";
import { HotChip, OrderPriorityChips, OrderTypeChip, ShopFloorStatusChip, TimingChip } from "./shopFloorAtoms";
import { formatPlantWhen } from "@/lib/plantTime";
import {
  formatQty,
  isBoardOp,
  jobTiming,
  shopFloorStatus,
  type BoardClaim,
  type ShopFloorOp,
} from "@/lib/shopFloor";
import type { AtRiskContext } from "@/lib/shopFloorRisk";
import {
  buildOrderTree,
  matchesOrderTree,
  orderProgressText,
  type OrderTreeOrder,
  type OrderTreeStep,
} from "@/lib/shopFloorOrderTree";
import { cn } from "@/lib/cn";

// =============================================================================
// The Orders view of a work center or an area (Tim, 2026-12-02): every order
// with a step open here, opened out to its whole route — where it came from,
// what's left, which other work center it waits on. The build-request page's
// tree, built from the schedule and SAP's confirmations
// (lib/shopFloorOrderTree). Read-only; Start / Finish belong to the kiosk.
// =============================================================================

/** Orders shown until asked for the rest — an area can have hundreds. */
const INITIAL_ORDERS = 100;

/** Queue | Orders, on a work center's page and an area's. */
export function ShopFloorViewToggle({
  value,
  onChange,
}: {
  value: ShopFloorViewMode;
  onChange: (next: ShopFloorViewMode) => void;
}) {
  const options: { id: ShopFloorViewMode; label: string }[] = [
    { id: "queue", label: "Queue" },
    { id: "orders", label: "Orders" },
  ];
  return (
    <div role="group" aria-label="View" className="inline-flex rounded-md border border-border bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "rounded px-3 py-1 text-sm font-medium",
            value === o.id ? "bg-fg text-bg" : "text-fg hover:bg-surface-2",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ShopFloorOrderTree({
  scopeOps,
  scope,
  now,
  claims,
  finishedKeys,
  risk,
  workCenterNames,
  includeOld = false,
  hotOnly = false,
}: {
  /** The open ops at the work centers looked at (the Queue view's rows). */
  scopeOps: ShopFloorOp[];
  /** The work centers looked at; null = every one in scopeOps. */
  scope: ReadonlySet<string> | null;
  now: Date;
  /** Open board claims (any work center: an order's other steps can be running). */
  claims: readonly BoardClaim[];
  /** Ops finished at a board in the last day. */
  finishedKeys: ReadonlySet<string>;
  risk: AtRiskContext | null;
  workCenterNames: ReadonlyMap<string, string>;
  includeOld?: boolean;
  hotOnly?: boolean;
}) {
  const isPhone = useIsPhone();
  const [query, setQuery] = useState("");
  const [showAllSteps, setShowAllSteps] = useState(false);
  const [showAll, setShowAll] = useState(false);
  // Opened / closed by hand; untouched orders follow the default (closed).
  const [toggled, setToggled] = useState<Map<string, boolean>>(new Map());

  const claimByKey = useMemo(() => new Map(claims.map((c) => [c.orderOpKey, c])), [claims]);
  const claimed = useMemo(() => new Set(claimByKey.keys()), [claimByKey]);
  const orderNos = useMemo(
    () => [
      ...new Set(
        scopeOps
          .filter((o) => isBoardOp(o) && (includeOld || !o.stale) && (!scope || scope.has(o.workCenter)))
          .map((o) => o.orderNo)
          .filter(Boolean),
      ),
    ],
    [scopeOps, includeOld, scope],
  );
  const { orderOps, confirmations } = useOrderTreeData(orderNos, true);

  const orders = useMemo(
    () =>
      buildOrderTree({
        scopeOps,
        orderOps: orderOps.data ?? null,
        confirmations: confirmations.data ?? null,
        scope,
        claimed,
        workCenterNames,
        includeOld,
      }),
    [scopeOps, orderOps.data, confirmations.data, scope, claimed, workCenterNames, includeOld],
  );
  const filtered = useMemo(
    () => orders.filter((o) => (!hotOnly || o.hot) && matchesOrderTree(o, query)),
    [orders, hotOnly, query],
  );
  useEffect(() => setShowAll(false), [query, hotOnly, scope]);
  const shown = showAll ? filtered : filtered.slice(0, INITIAL_ORDERS);
  const isOpen = (o: OrderTreeOrder) => toggled.get(o.orderNo) ?? false;
  const setAll = (open: boolean) => setToggled(new Map(shown.map((o) => [o.orderNo, open])));

  const ctx: StepContext = { now, claimed, claimByKey, finishedKeys, risk, scope };

  return (
    <section aria-label="Orders" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="w-full sm:w-96">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search order, material, work center…"
            ariaLabel="Search orders"
          />
        </div>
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
      <p className="text-[11px] text-fg-muted">
        {filtered.length.toLocaleString()} order{filtered.length === 1 ? "" : "s"} with a step open here, in queue order.
        Done steps come from SAP's confirmations, so they show the step's number and work center but not its
        description, and a step SAP closed with no confirmation isn't listed.
        {orderOps.isPending && " Reading the orders' other steps…"}
        {confirmations.isPending && " Reading what's been done…"}
      </p>
      {(orderOps.isError || confirmations.isError) && (
        <p className="text-xs text-fg-muted">
          {orderOps.isError
            ? `Couldn't read the orders' steps at other work centers: ${describeShopFloorFailure(orderOps.error)}`
            : `Couldn't read what's been done on these orders: ${describeShopFloorFailure(confirmations.error)}`}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-12 text-center text-fg-muted">
          {orders.length === 0 ? "No orders with a step open here." : hotOnly ? "No hot jobs here." : "No orders match."}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {shown.map((o) => (
            <OrderCard
              key={o.orderNo}
              order={o}
              open={isOpen(o)}
              onToggle={() => setToggled((m) => new Map(m).set(o.orderNo, !isOpen(o)))}
              showAllSteps={showAllSteps}
              ctx={ctx}
              isPhone={isPhone}
            />
          ))}
          {!showAll && filtered.length > INITIAL_ORDERS && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="w-fit text-sm font-medium text-accent hover:underline"
            >
              Show all {filtered.length.toLocaleString()} orders
            </button>
          )}
        </div>
      )}
    </section>
  );
}

interface StepContext {
  now: Date;
  claimed: ReadonlySet<string>;
  claimByKey: ReadonlyMap<string, BoardClaim>;
  finishedKeys: ReadonlySet<string>;
  risk: AtRiskContext | null;
  scope: ReadonlySet<string> | null;
}

function OrderCard({
  order: o,
  open,
  onToggle,
  showAllSteps,
  ctx,
  isPhone,
}: {
  order: OrderTreeOrder;
  open: boolean;
  onToggle: () => void;
  showAllSteps: boolean;
  ctx: StepContext;
  isPhone: boolean;
}) {
  const steps = showAllSteps ? o.steps : o.steps.filter((s) => !s.nonWork);
  const hidden = o.steps.length - steps.length;
  const here = o.hereSteps[0];
  const hereClaimed = here && ctx.claimed.has(here.key) ? ctx.claimed : undefined;
  const hereStatus = here ? shopFloorStatus(here, hereClaimed) : null;
  const hereTiming = here ? jobTiming(here, ctx.now, ctx.claimed, ctx.risk) : null;
  const current = o.currentStep;
  return (
    <section aria-label={`Order ${o.orderNo}`} className={cn("rounded-lg border border-border bg-surface", o.stale && "opacity-80")}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start gap-3 p-3 text-left hover:bg-surface-2"
      >
        {open ? (
          <ChevronDown className="mt-1 h-4 w-4 shrink-0 text-fg-muted" />
        ) : (
          <ChevronRight className="mt-1 h-4 w-4 shrink-0 text-fg-muted" />
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-display text-base font-semibold text-fg">Order {o.orderNo}</span>
            {o.hot ? (
              <>
                <HotChip />
                <OrderTypeChip op={o} />
              </>
            ) : (
              here && <OrderPriorityChips op={here} />
            )}
            {o.stale && <span className="text-[11px] text-fg-muted">Old order</span>}
          </span>
          <span className="truncate text-sm text-fg">
            <span className="font-mono text-[12px]">{o.material}</span> {o.materialDesc}
          </span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-muted">
            {here && hereStatus && (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>
                  Here: op {here.operation}
                  {here.operationText && ` · ${here.operationText}`}
                </span>
                <ShopFloorStatusChip status={hereStatus} op={here} />
                {hereStatus === "queued" && here.queueSeq !== null && <span>#{here.queueSeq} in SAP's queue</span>}
                {hereTiming && <TimingChip timing={hereTiming} />}
              </span>
            )}
            <span>{orderProgressText(o)}</span>
            {current && here && current.key !== here.key && (
              <span>
                Now at op {current.operation} · {current.workCenterName || current.workCenter}
              </span>
            )}
            {o.dueDate && <span>Due {o.dueDate}</span>}
          </span>
        </span>
      </button>

      {open && (
        <div className="border-t border-border">
          {isPhone ? (
            <ul className="flex flex-col divide-y divide-border">
              {steps.map((s) => (
                <li key={s.key} className={cn("flex flex-col gap-1 p-3 text-xs", stepRowClass(s))}>
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    {s.done && <Check className="h-4 w-4 text-cooper-green" aria-label="Done" />}
                    Op {s.operation}
                    {s.operationText && ` · ${s.operationText}`}
                    {s.here && <HereChip />}
                  </span>
                  <span>{s.workCenterName || s.workCenter}</span>
                  <StepQty step={s} labelled />
                  <StepStatus step={s} ctx={ctx} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="scroll-elegant overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left text-[11px] uppercase tracking-wider text-fg-muted">
                    <th className="px-3 py-2 font-semibold">Op</th>
                    <th className="px-3 py-2 font-semibold">Operation</th>
                    <th className="px-3 py-2 font-semibold">Work center</th>
                    <th className="px-3 py-2 font-semibold">Status</th>
                    <th className="px-3 py-2 text-right font-semibold">To run · good · scrap</th>
                    <th className="px-3 py-2 font-semibold">Last confirmed</th>
                  </tr>
                </thead>
                <tbody>
                  {steps.map((s) => (
                    <tr key={s.key} className={cn("border-b border-border align-top last:border-0", stepRowClass(s))}>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px]">
                        <span className="inline-flex items-center gap-1.5">
                          {s.done ? (
                            <Check className="h-4 w-4 text-cooper-green" aria-label="Done" />
                          ) : (
                            <span className="inline-block w-4" />
                          )}
                          {s.operation}
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        {s.operationText || <span className="text-fg-muted">—</span>}
                        {s.here && (
                          <span className="ml-2">
                            <HereChip />
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {s.workCenter ? (
                          <Link to={`/operations/shop-floor/${encodeURIComponent(s.workCenter)}`} className="hover:underline">
                            {s.workCenterName || s.workCenter}
                          </Link>
                        ) : (
                          "—"
                        )}
                        {s.workCenterName && <span className="block font-mono text-[11px] text-fg-muted">{s.workCenter}</span>}
                      </td>
                      <td className="px-3 py-2">
                        <StepStatus step={s} ctx={ctx} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                        <StepQty step={s} />
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {s.lastConfirmedAt ? formatPlantWhen(s.lastConfirmedAt, ctx.now) : "—"}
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

/** Steps here stand out; done ones read quieter. */
function stepRowClass(s: OrderTreeStep): string {
  return cn(s.here && "bg-ajax-yellow/10", (s.done || s.nonWork) && "text-fg-muted");
}

function HereChip() {
  return (
    <span className="whitespace-nowrap rounded-full border border-ajax-yellow/60 bg-ajax-yellow/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-fg">
      Here
    </span>
  );
}

/** "12 · 5 · 0" — left to run, confirmed good, scrap. A done step has nothing left to run. */
function StepQty({ step: s, labelled = false }: { step: OrderTreeStep; labelled?: boolean }) {
  const left = s.open && !s.done ? formatQty(s.open.qtyRemaining) : "0";
  const good = s.yieldQty === null ? "—" : formatQty(s.yieldQty);
  const scrap = s.scrapQty === null ? "—" : formatQty(s.scrapQty);
  return labelled ? (
    <span>
      To run {left} · good {good} · scrap {scrap}
    </span>
  ) : (
    <span>
      {left} · {good} · {scrap}
    </span>
  );
}

function StepStatus({ step: s, ctx }: { step: OrderTreeStep; ctx: StepContext }) {
  if (s.done || !s.open) return <span>{s.open?.qtyComplete ? "Done · SAP to close" : "Done"}</span>;
  const op = s.open;
  const claim = ctx.claimByKey.get(op.key);
  if (!claim && ctx.finishedKeys.has(op.key)) return <span>Finished at a board — waiting for SAP</span>;
  const status = shopFloorStatus(op, claim ? new Set([op.key]) : undefined);
  const timing = jobTiming(op, ctx.now, ctx.claimed, ctx.risk);
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <ShopFloorStatusChip status={status} op={op} />
      {claim?.employeeName && <span className="text-[11px] font-semibold text-fg">{claim.employeeName}</span>}
      {status === "queued" && op.queueSeq !== null && (
        <span className="text-[11px] text-fg-muted">#{op.queueSeq} in SAP's queue</span>
      )}
      {status === "waiting" && op.waitingOnOp && <span className="text-[11px] text-fg-muted">on op {op.waitingOnOp}</span>}
      {timing && <TimingChip timing={timing} />}
    </span>
  );
}

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ClipboardList, Clock, Lock, Warehouse } from "lucide-react";
import { useShopFloorPageAccess } from "@/hooks/useShopFloorAreas";
import { LoadingTasks } from "./LoadingTasks";
import { cn } from "@/lib/cn";
import { formatPlantDate, formatPlantTime } from "@/lib/plantTime";
import {
  atRiskDetail,
  BUILD_REQUEST_LABEL,
  HOT_LABEL,
  isLoadStale,
  minutesSinceLoad,
  PRIORITY_M_LABEL,
  timingText,
  type JobTiming,
  SHOP_FLOOR_STATUS_LABEL,
  type ShopFloorBoardStatus,
  type ShopFloorCounts,
  type ShopFloorOp,
  type ShopFloorStatus,
  orderTypeLabel,
} from "@/lib/shopFloor";
import { startedInSapLabel } from "@/lib/shopFloorSapActivity";

// =============================================================================
// Shop Floor Management — the small pieces both screens (and, next, the kiosk
// boards) share. Status colour goes on a DOT and a light tint, never on the
// text, so it reads in both themes and for a colour-blind reader.
// =============================================================================

const STATUS_DOT: Record<ShopFloorStatus, string> = {
  running: "bg-cooper-green",
  "sap-started": "bg-cooper-green/40",
  queued: "bg-fg-muted",
  waiting: "bg-superior-blue",
  "missing-parts": "bg-cooper-gray",
  other: "bg-border",
};

/**
 * A job's status. Pass the op so Started in SAP reads Active or Idle in SAP
 * once its last confirmation is known (lib/shopFloorSapActivity).
 */
export function ShopFloorStatusChip({ status, op }: { status: ShopFloorStatus; op?: ShopFloorOp }) {
  const sap = status === "sap-started" && op;
  const idle = sap && op.sapActivity === "idle";
  return (
    <span
      title={sap && op.lastConfirmedAt ? `Last confirmed in SAP ${formatPlantDate(op.lastConfirmedAt)}, ${formatPlantTime(op.lastConfirmedAt)}` : undefined}
      className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg"
    >
      <span className={cn("h-2 w-2 shrink-0 rounded-full", idle ? "border border-cooper-green/50" : STATUS_DOT[status])} />
      {sap ? startedInSapLabel(op) : SHOP_FLOOR_STATUS_LABEL[status]}
    </span>
  );
}

/**
 * "3 days late" (red — the ORDER is past due), "At risk" (red outline, a
 * hollow dot — it can't be finished by the due date; the title says why) or
 * "Behind 2 d" (amber — the op is past its start, the order isn't due yet).
 * See jobTiming.
 */
export function TimingChip({ timing }: { timing: JobTiming }) {
  const late = timing.kind === "late";
  const atRisk = timing.kind === "atRisk";
  return (
    <span
      title={timing.risk ? atRiskDetail(timing.risk) : undefined}
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium text-fg",
        late
          ? "border-cooper-red/40 bg-cooper-red/10"
          : atRisk
            ? "border-cooper-red/70 bg-surface"
            : "border-ajax-yellow/50 bg-ajax-yellow/10",
      )}
    >
      <span
        className={cn(
          "h-2 w-2 shrink-0 rounded-full",
          late ? "bg-cooper-red" : atRisk ? "border-2 border-cooper-red" : "bg-ajax-yellow",
        )}
      />
      {timingText(timing)}
    </span>
  );
}

/**
 * HOT (order priority 1) — violet, filled: it must never read as one of the
 * red Late chips (contract §4, 12-02).
 */
export function HotChip() {
  return (
    <span
      title="Order priority 1 — move to the top of the schedule"
      className="inline-flex items-center whitespace-nowrap rounded-full bg-violet-600 px-2 py-0.5 text-[11px] font-bold tracking-wider text-white"
    >
      {HOT_LABEL}
    </span>
  );
}

/**
 * The order's priority as chips, for supervisor screens: HOT, "M · parts"
 * (planners' missing-parts flag — hidden on the kiosks), "Build request", or
 * the raw code for one nobody has explained yet (0, 3) — then, when the order
 * type isn't one the kiosks show, its type (contract §4 rule 5). Nothing when
 * there's nothing to say.
 */
export function OrderPriorityChips({ op }: { op: ShopFloorOp }) {
  const type = <OrderTypeChip op={op} />;
  const priority = <PriorityChip op={op} />;
  return (
    <>
      {priority}
      {type}
    </>
  );
}

/**
 * The order type, when the kiosks don't show it (a repair, ZPD1 …): a small
 * chip saying so. Nothing for a kiosk order type (ZP01), the usual case.
 */
export function OrderTypeChip({ op }: { op: Pick<ShopFloorOp, "orderType" | "kioskOrderType"> }) {
  if (op.kioskOrderType || !op.orderType) return null;
  return (
    <span
      title={`SAP order type ${op.orderType} — the work center kiosks show production orders (ZP01) only`}
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-cooper-gray bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg"
    >
      {orderTypeLabel(op.orderType)}
      <span className="text-fg-muted">· not on kiosk</span>
    </span>
  );
}

function PriorityChip({ op }: { op: ShopFloorOp }) {
  if (op.hot) return <HotChip />;
  if (op.priorityM) {
    return (
      <span
        title="Order priority M — planners flagged it as waiting on parts. Hidden on the work center kiosks."
        className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-dashed border-cooper-gray bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg"
      >
        {PRIORITY_M_LABEL}
        <span className="text-fg-muted">· hidden on kiosk</span>
      </span>
    );
  }
  if (op.buildRequest) {
    return (
      <span
        title="Order priority B — a build request"
        className="inline-flex items-center whitespace-nowrap rounded-full border border-superior-blue/50 bg-superior-blue/10 px-2 py-0.5 text-[11px] font-medium text-fg"
      >
        {BUILD_REQUEST_LABEL}
      </span>
    );
  }
  if (op.orderPriority) {
    // 0 and 3 are in use with no known meaning: shown raw, unstyled.
    return <span className="whitespace-nowrap text-[11px] text-fg-muted">Priority {op.orderPriority}</span>;
  }
  return null;
}

/**
 * The plant clock, and how old SAP's copy of the schedule is. Amber when the
 * last good load is over an hour old — the screen keeps working on the old
 * copy, it just says so (contract §4).
 */
export function SapLoadStamp({
  status,
  failure,
  now,
}: {
  status: ShopFloorBoardStatus | undefined;
  failure: string | null;
  now: Date;
}) {
  const age = status ? minutesSinceLoad(status, now) : null;
  const stale = status ? isLoadStale(status, now) : false;
  return (
    <div className="flex shrink-0 flex-col items-start gap-0.5 sm:items-end">
      <div className="font-display text-2xl font-bold leading-none text-fg tabular-nums">{formatPlantTime(now)}</div>
      <div className="text-xs text-fg-muted">{formatPlantDate(now)} · plant time</div>
      {failure ? (
        <div className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
          <AlertTriangle className="h-3 w-3 text-ajax-yellow" />
          Couldn't check SAP's last update
        </div>
      ) : status ? (
        <div
          className={cn(
            "inline-flex items-center gap-1 rounded-sm px-1 text-[11px]",
            stale ? "bg-ajax-yellow/20 font-semibold text-fg" : "text-fg-muted",
          )}
          title={
            status.lastStatus && status.lastStatus !== "OK"
              ? `Last attempt: ${status.lastStatus}${status.lastMessage ? ` — ${status.lastMessage}` : ""}`
              : undefined
          }
        >
          <Clock className="h-3 w-3" />
          {status.lastLoad
            ? `Schedule from SAP at ${formatPlantTime(status.lastLoad)}${age !== null ? ` · ${ageText(age)}` : ""}`
            : "SAP schedule hasn't loaded yet"}
          {stale && status.lastLoad && " · SAP data delayed"}
        </div>
      ) : null}
    </div>
  );
}

function ageText(minutes: number): string {
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const h = Math.floor(minutes / 60);
  return `${h} h ${minutes % 60} min ago`;
}

interface TileSpec {
  label: string;
  value: number;
  sub?: string;
  dot: string;
}

/** The headline counts, as tiles. */
export function ShopFloorCountTiles({ counts }: { counts: ShopFloorCounts }) {
  const tiles: TileSpec[] = [
    { label: "Running", value: counts.running, sub: "started at a board", dot: "bg-cooper-green" },
    { label: "In queue", value: counts.queued, dot: "bg-fg-muted" },
    {
      label: "Late · order due",
      value: counts.late,
      sub:
        counts.late > 0
          ? `${counts.late1to3.toLocaleString()} at 1–3 d · ${counts.late4plus.toLocaleString()} at 4+ d`
          : undefined,
      dot: "bg-cooper-red",
    },
    { label: "At risk", value: counts.atRisk, sub: "more work than time before due", dot: "border-2 border-cooper-red" },
    { label: "Behind", value: counts.behind, sub: "past op start, order not due", dot: "bg-ajax-yellow" },
    {
      label: "Started in SAP",
      value: counts.sapStarted,
      // Split once every one's last confirmation is known.
      sub:
        counts.sapStarted > 0 && counts.sapActive + counts.sapIdle === counts.sapStarted
          ? `${counts.sapActive.toLocaleString()} active · ${counts.sapIdle.toLocaleString()} idle 3+ working days`
          : "nobody on it at a board",
      dot: "bg-cooper-green/40",
    },
    { label: "Missing parts", value: counts.missingParts, dot: "bg-cooper-gray" },
    { label: "Waiting", value: counts.waiting, sub: "on an earlier step", dot: "bg-superior-blue" },
    {
      label: "Hot",
      value: counts.hot,
      sub: counts.hotStuck > 0 ? `${counts.hotStuck.toLocaleString()} stuck: parts or waiting` : "order priority 1",
      dot: "bg-violet-600",
    },
    {
      // M orders (planners: waiting on parts) and order types the kiosks
      // don't show (contract §4 rules 4 and 5), counted once each.
      label: "Hidden on kiosk",
      value: counts.priorityM + counts.otherOrderType,
      sub: `M · parts ${counts.priorityM.toLocaleString()} · other order types ${counts.otherOrderType.toLocaleString()}`,
      dot: "border border-dashed border-cooper-gray",
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 2xl:grid-cols-10">
      {tiles.map((t) => (
        <div key={t.label} className="flex flex-col gap-0.5 rounded-lg border border-border bg-surface p-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
            <span className={cn("h-2 w-2 rounded-full", t.dot)} />
            {t.label}
          </span>
          <span className="font-display text-2xl font-bold tabular-nums text-fg">{t.value.toLocaleString()}</span>
          {t.sub && <span className="text-[11px] text-fg-muted">{t.sub}</span>}
        </div>
      ))}
    </div>
  );
}

/**
 * The overview and work center pages during the pilot: ARC admins, and the
 * supervisors named on SFB Areas, until SHOP_FLOOR_LIVE (Tim, 2026-11-12/13).
 * Wraps the ROUTE, so nobody else even reads the SAP schedule. The kiosk is
 * never wrapped — a kiosk PC's account isn't an admin. Navigation only:
 * Fabric's own permission decides who can read the data.
 *
 * The header and the Dashboard don't read the areas list (useShopFloorAccess),
 * so during the pilot a supervisor who isn't an admin opens it by its address.
 */
export function ShopFloorPilotGate({ children }: { children: ReactNode }) {
  const access = useShopFloorPageAccess();
  if (access.canOpen) return <>{children}</>;
  if (access.resolving) return <LoadingTasks noun="your access" />;
  return (
    <GateNotice
      icon={<Warehouse className="h-5 w-5" />}
      title="Shop Floor Management — coming soon"
      text="It's being piloted with ARC admins and area supervisors, and opens to everyone when it goes live. The work center boards on the shop floor already work."
    >
      {/* The Manufacturing Engineer's way in during the pilot: a build-request area of their own. */}
      {access.canSeeBuildRequests && (
        <Link
          to="/operations/shop-floor/build-requests"
          className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
        >
          <ClipboardList className="h-4 w-4" /> Open build requests
        </Link>
      )}
    </GateNotice>
  );
}

/**
 * The build-request page: ARC admins, and the supervisors of an SFB Areas row
 * ticked Build requests — the Manufacturing Engineer (Tim, 2026-12-02). Live
 * or not, nobody else. Navigation only: Fabric decides who can read the data.
 */
export function BuildRequestsGate({ children }: { children: ReactNode }) {
  const access = useShopFloorPageAccess();
  if (access.canSeeBuildRequests) return <>{children}</>;
  if (access.resolving) return <LoadingTasks noun="your access" />;
  return (
    <GateNotice
      icon={<Lock className="h-5 w-5" />}
      title="Build requests are for the Manufacturing Engineer"
      text="ARC admins and the supervisors of a build-request area can open this page. Ask an ARC admin to add you to that area in Shop floor settings."
    />
  );
}

/**
 * Shop floor settings & open jobs: ARC admins (everything), and area
 * supervisors (the open jobs in their areas, with Release). Live or not.
 */
export function ShopFloorSettingsGate({ children }: { children: ReactNode }) {
  const access = useShopFloorPageAccess();
  if (access.canManage || access.canRelease) return <>{children}</>;
  if (access.resolving) return <LoadingTasks noun="your access" />;
  return (
    <GateNotice
      icon={<Lock className="h-5 w-5" />}
      title="Shop floor settings are for ARC admins and area supervisors"
      text="Ask an ARC admin to change when jobs left running are closed, to release a job, or to make you the supervisor of an area."
    />
  );
}

function GateNotice({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-3 px-4 py-16 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-surface-2 text-fg-muted">{icon}</span>
      <h1 className="font-display text-lg font-semibold text-fg">{title}</h1>
      <p className="text-sm text-fg-muted">{text}</p>
      {children}
    </div>
  );
}

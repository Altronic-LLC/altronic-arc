import { AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatPlantDate, formatPlantTime } from "@/lib/plantTime";
import {
  isLoadStale,
  lateText,
  minutesSinceLoad,
  SHOP_FLOOR_STATUS_LABEL,
  type ShopFloorBoardStatus,
  type ShopFloorCounts,
  type ShopFloorStatus,
} from "@/lib/shopFloor";

// =============================================================================
// Shop Floor Management — the small pieces both screens (and, next, the kiosk
// boards) share. Status colour goes on a DOT and a light tint, never on the
// text, so it reads in both themes and for a colour-blind reader.
// =============================================================================

const STATUS_DOT: Record<ShopFloorStatus, string> = {
  running: "bg-cooper-green",
  queued: "bg-fg-muted",
  waiting: "bg-superior-blue",
  "missing-parts": "bg-cooper-gray",
  other: "bg-border",
};

export function ShopFloorStatusChip({ status, sapPartial }: { status: ShopFloorStatus; sapPartial?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg">
      <span className={cn("h-2 w-2 shrink-0 rounded-full", STATUS_DOT[status])} />
      {SHOP_FLOOR_STATUS_LABEL[status]}
      {sapPartial && <span className="text-fg-muted">· SAP partial</span>}
    </span>
  );
}

/** "Late today", "3 days late" — red dot; 4+ days solid. */
export function LateChip({ days }: { days: number }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium",
        days >= 4 ? "border-cooper-red/50 bg-cooper-red/15 text-fg" : "border-cooper-red/30 bg-cooper-red/5 text-fg",
      )}
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-cooper-red" />
      {lateText(days)}
    </span>
  );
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
    {
      label: "Running",
      value: counts.running,
      sub: counts.sapPartial > 0 ? `${counts.sapPartial.toLocaleString()} SAP partial` : undefined,
      dot: "bg-cooper-green",
    },
    { label: "In queue", value: counts.queued, dot: "bg-ajax-yellow" },
    {
      label: "Late",
      value: counts.late,
      sub:
        counts.late > 0
          ? `${counts.lateToday.toLocaleString()} today · ${counts.late1to3.toLocaleString()} 1–3 d · ${counts.late4plus.toLocaleString()} 4+ d`
          : undefined,
      dot: "bg-cooper-red",
    },
    { label: "Missing parts", value: counts.missingParts, dot: "bg-cooper-gray" },
    { label: "Waiting", value: counts.waiting, sub: "on an earlier step", dot: "bg-superior-blue" },
  ];
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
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

import { useMemo, type ReactNode } from "react";
import { describeShopFloorFailure } from "@/api/shopFloor";
import { useShopFloorConfirmations } from "@/hooks/useShopFloor";
import { useWorkdayCalendar } from "@/hooks/useShopFloorRisk";
import { formatPlantTime, plantDayKey } from "@/lib/plantTime";
import { formatQty, timingText, type ShopFloorOp } from "@/lib/shopFloor";
import { jobsNeedingAttention } from "@/lib/shopFloorAreas";
import {
  addDays,
  earnedUnknown,
  formatEarnedHours,
  formatPercent,
  PERFORMANCE_DAYS_BACK,
  weekStart,
  workCenterPerformance,
  type ConfirmedFigures,
  type DayOutput,
} from "@/lib/shopFloorPerformance";
import type { AtRiskContext } from "@/lib/shopFloorRisk";
import { KIOSK_COLORS as C, KIOSK_LABEL as label } from "./shopFloorKioskStyle";

// =============================================================================
// The kiosk's Performance tab (handoff §3.4, mockup page 3) — wired only to
// what exists today: SAP's confirmations (lib/shopFloorPerformance) and the
// board's own late / at-risk jobs. Efficiency, utilization, job performance,
// on-time % and who's on FOB need time on the job, which isn't collected yet,
// so they say so rather than show a guess. Work center level only.
// =============================================================================

/** Late, at-risk and behind jobs listed; the rest are counted. */
const WATCH_ROWS = 5;

export function ShopFloorKioskPerformance({
  workCenter,
  now,
  ops,
  claimed,
  risk,
}: {
  workCenter: string;
  now: Date;
  /** This work center's ops, less what was just finished here. */
  ops: ShopFloorOp[];
  claimed: ReadonlySet<string>;
  risk: AtRiskContext | null;
}) {
  const today = plantDayKey(now);
  // Two weeks back covers this week and the chart's working days before today.
  const since = useMemo(() => {
    const twoWeeks = addDays(today, -PERFORMANCE_DAYS_BACK);
    const monday = weekStart(today);
    return monday < twoWeeks ? monday : twoWeeks;
  }, [today]);
  const confQ = useShopFloorConfirmations(workCenter, since, true);
  const calendar = useWorkdayCalendar();
  const perf = useMemo(
    () => (confQ.data ? workCenterPerformance(confQ.data, workCenter, today, calendar.data ?? null) : null),
    [confQ.data, workCenter, today, calendar.data],
  );
  const watch = useMemo(() => jobsNeedingAttention(ops, null, now, claimed, risk), [ops, now, claimed, risk]);

  const t = perf?.today;
  const w = perf?.week;
  const waiting = confQ.isPending ? "…" : "—";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, flex: 1, minHeight: 0 }} data-testid="kiosk-performance">
      {confQ.isError && !confQ.data && (
        <div style={{ fontSize: 22, color: C.message }}>
          Can't read SAP's confirmations. {describeShopFloorFailure(confQ.error)}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0, 1fr))", gap: 16, flex: "none" }}>
        <Card title="GOOD PIECES · TODAY" value={t ? formatQty(t.good) : waiting} sub={t ? todaySub(t) : ""} />
        <Card
          title="FIRST-PASS YIELD · TODAY"
          value={t ? formatPercent(t.fpyPercent) : waiting}
          sub={t ? `Scrapped today: ${formatQty(t.scrap)}` : ""}
        />
        <Card title="EARNED HOURS · TODAY" value={t ? earnedValue(t) : waiting} sub={t ? earnedSub(t) : ""} />
        <Card
          title="FIRST-PASS YIELD · WEEK"
          value={w ? formatPercent(w.fpyPercent) : waiting}
          sub={w ? `${formatQty(w.good)} good, ${formatQty(w.scrap)} scrap since Monday` : ""}
        />
        <Card
          title="EARNED HOURS · WEEK"
          value={w ? earnedValue(w) : waiting}
          sub={w ? (earnedUnknown(w) ? earnedSub(w) : `${formatQty(w.confirmations)} confirmations since Monday`) : ""}
        />
        <Card title="EFFICIENCY" value="—" sub="After FOB data" muted />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "minmax(0,1.15fr) minmax(0,1fr) minmax(0,0.85fr)",
          gap: 20,
          flex: 1,
          minHeight: 0,
        }}
      >
        <Panel title="EARNED HOURS BY DAY">
          {!perf ? (
            <div style={{ fontSize: 24, color: C.muted }}>{waiting}</div>
          ) : perf.byDay.every((d) => d.earnedMinutes === 0) && perf.week.noStdTime > 0 ? (
            <div style={{ fontSize: 26, color: C.muted }}>
              The jobs confirmed here have no standard time in SAP, so earned hours can't be counted.
            </div>
          ) : (
            <DayBars days={perf.byDay} />
          )}
          <div style={{ fontSize: 18, color: C.muted, flex: "none", marginTop: "auto", paddingTop: 12 }}>
            Good pieces × their standard time. Today counts what's confirmed in SAP so far; work confirmed late shows on
            the day it's posted.
          </div>
        </Panel>

        <Panel title={`LATE AND AT RISK HERE · ${watch.length}`}>
          {watch.length === 0 ? (
            <div style={{ fontSize: 26, color: C.muted }}>Nothing late or at risk in the queue</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
              {watch.slice(0, WATCH_ROWS).map(({ op, timing }, i) => (
                <div
                  key={op.key}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 16,
                    padding: "14px 0",
                    borderTop: i === 0 ? "none" : `1px solid ${C.line}`,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 26, fontWeight: 700 }}>
                      {op.orderNo} · {op.operation}
                    </div>
                    <div
                      style={{ fontSize: 19, color: C.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                    >
                      {op.material} {op.materialDesc}
                    </div>
                  </div>
                  <span
                    style={{
                      flex: "none",
                      fontSize: 20,
                      fontWeight: 700,
                      padding: "6px 16px",
                      borderRadius: 999,
                      ...(timing.kind === "late"
                        ? { background: C.late, color: "#fff" }
                        : timing.kind === "atRisk"
                          ? { border: `2px solid ${C.late}`, color: "#F5C9C9" }
                          : { border: `2px solid ${C.next}`, color: "#F5DFA0" }),
                    }}
                  >
                    {timingText(timing)}
                  </span>
                </div>
              ))}
              {watch.length > WATCH_ROWS && (
                <div style={{ fontSize: 20, color: C.muted, paddingTop: 10 }}>
                  + {watch.length - WATCH_ROWS} more on the Schedule
                </div>
              )}
            </div>
          )}
        </Panel>

        <Panel title="COMING WITH FOB DATA">
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {[
              ["Efficiency", "Earned ÷ present hours"],
              ["Utilization", "On a job ÷ present"],
              ["Job performance", "Standard ÷ time on the job"],
              ["On-time operations", "Finished by their due date"],
              ["On FOB now", "Who's clocked in here"],
            ].map(([name, what]) => (
              <div key={name}>
                <div style={{ fontSize: 22, fontWeight: 700, color: C.text2 }}>{name}</div>
                <div style={{ fontSize: 18, color: C.muted }}>{what}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize: 18, color: C.muted, flex: "none", marginTop: "auto", paddingTop: 12 }}>
            These need time on the job from badge scans, which the boards don't record yet.
          </div>
        </Panel>
      </div>
    </div>
  );
}

function todaySub(t: ConfirmedFigures): string {
  if (t.confirmations === 0) return "Nothing confirmed in SAP yet today";
  const n = `${t.confirmations} confirmation${t.confirmations === 1 ? "" : "s"} so far`;
  return t.lastEnteredAt ? `${n} · last ${formatPlantTime(t.lastEnteredAt)}` : n;
}

function earnedValue(f: ConfirmedFigures): string {
  return earnedUnknown(f) ? "—" : formatEarnedHours(f.earnedMinutes);
}

function earnedSub(f: ConfirmedFigures): string {
  if (earnedUnknown(f)) return "No standard time on these jobs";
  if (f.noStdTime > 0) return `${f.noStdTime} of ${f.confirmations} with no std time`;
  return "Standard time of what's confirmed";
}

function Card({ title, value, sub, muted = false }: { title: string; value: string; sub: string; muted?: boolean }) {
  return (
    <div
      style={{
        background: C.panel,
        border: muted ? `2px dashed ${C.line}` : `1px solid ${C.line}`,
        borderRadius: 18,
        padding: "18px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 6,
        minWidth: 0,
      }}
    >
      {/* One line: a title that wraps pushes its number below the others. */}
      <div style={{ ...label, fontSize: 15, letterSpacing: "0.06em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {title}
      </div>
      <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.05, color: muted ? C.muted : C.text }}>{value}</div>
      <div style={{ fontSize: 18, color: C.text2, minHeight: 24 }}>{sub}</div>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div
      style={{
        background: C.panel,
        border: `1px solid ${C.line}`,
        borderRadius: 22,
        padding: "22px 26px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 16,
        minHeight: 0,
        minWidth: 0,
        overflow: "hidden",
      }}
    >
      <div style={label}>{title}</div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>{children}</div>
    </div>
  );
}

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayLabel(d: DayOutput): string {
  if (d.isToday) return "Today";
  const [y, m, day] = d.day.split("-").map(Number);
  return `${WEEKDAY[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]} ${day}`;
}

function DayBars({ days }: { days: DayOutput[] }) {
  const max = Math.max(...days.map((d) => d.earnedMinutes), 1);
  return (
    <div
      role="list"
      aria-label="Earned hours by day"
      style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "flex-end", gap: 16, paddingTop: 8 }}
    >
      {days.map((d) => (
        <div
          key={d.day}
          role="listitem"
          aria-label={`${dayLabel(d)}: ${formatEarnedHours(d.earnedMinutes)}, ${formatQty(d.good)} good`}
          style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", gap: 6 }}
        >
          <span style={{ fontSize: 22, fontWeight: 700 }}>{formatEarnedHours(d.earnedMinutes)}</span>
          <div
            style={{
              width: "100%",
              height: `${Math.max(2, (d.earnedMinutes / max) * 72)}%`,
              borderRadius: "8px 8px 0 0",
              boxSizing: "border-box",
              ...(d.isToday
                ? { background: "transparent", border: `2px dashed ${C.muted}`, borderBottom: "none" }
                : { background: C.runningBtn }),
            }}
          />
          <span style={{ fontSize: 18, color: C.muted }}>{dayLabel(d)}</span>
        </div>
      ))}
    </div>
  );
}

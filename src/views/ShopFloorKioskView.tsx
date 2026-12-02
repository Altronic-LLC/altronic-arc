import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { describeShopFloorFailure } from "@/api/shopFloor";
import { SFB_CLAIMS_AVAILABLE, SfbClaimTakenError } from "@/api/shopFloorClaims";
import {
  kioskDeviceId,
  useFinishSfbClaim,
  useOpenSfbClaims,
  useRecentlyFinishedKeys,
  useStartSfbClaim,
} from "@/hooks/useShopFloorClaims";
import {
  usePlantClock,
  useShopFloorBoardStatus,
  useShopFloorEmployee,
  useShopFloorWorkCenterOps,
  useShopFloorWorkCenters,
} from "@/hooks/useShopFloor";
import { useSfbSettings, useStaleClaimSweep } from "@/hooks/useShopFloorSettings";
import { useAtRiskContext, useShopFloorOrderOps, useWithSapActivity } from "@/hooks/useShopFloorRisk";
import { ACTIVE_IN_SAP_LABEL, idleInSapText } from "@/lib/shopFloorSapActivity";
import type { AtRiskContext } from "@/lib/shopFloorRisk";
import { SFB_SETTINGS_AVAILABLE } from "@/api/shopFloorSettings";
import { claimOpenHours, cleanupRuleFor, hoursText, type CleanupRule } from "@/lib/shopFloorCleanup";
import { Wordmark } from "@/components/brand/Wordmark";
import { ShopFloorKioskPerformance } from "@/components/ShopFloorKioskPerformance";
import { KIOSK_COLORS, KIOSK_FONT, KIOSK_LABEL } from "@/components/shopFloorKioskStyle";
import { formatPlantDate, formatPlantTime, formatPlantWhen } from "@/lib/plantTime";
import {
  formatQty,
  formatWorkMinutes,
  HOT_LABEL,
  isLoadStale,
  jobTiming,
  kioskOps,
  NO_STD_TIME_LABEL,
  orderWorkLeft,
  withoutRecentlyFinished,
  shopFloorStatus,
  uomLabel,
  type ShopFloorOp,
} from "@/lib/shopFloor";
import {
  boardActionProblem,
  buildKioskBoard,
  elapsedText,
  timingPill,
  normalizeBadge,
  visibleRunning,
  type BadgeState,
  type BoardAction,
  type BoardTarget,
  type RunningEntry,
} from "@/lib/shopFloorKiosk";

// =============================================================================
// The work center kiosk board — /operations/shop-floor/kiosk?wc=44120001.
//
// Its OWN route, deliberately not under /reports (Tim, 2026-11-12). Chrome-less
// (App.tsx hides the header and footer), always dark, and laid out on a fixed
// 1920×1080 stage — the handoff mockup's canvas — scaled to whatever screen
// it's on, so a TV and a small panel PC show the same board.
//
// Two tabs at the bottom right, as in the mockup: Schedule (the board) and
// Performance (SAP's confirmations — components/ShopFloorKioskPerformance).
// Left untouched, the board goes back to Schedule with the idle reset.
//
// The Schedule view is the mockup's. Start / Finish write operator
// claims to SFB Claims (api/shopFloorClaims.ts): the job and the badge are
// checked first (lib/shopFloorKiosk.ts), the badge against tbl_arc_employees,
// and SharePoint's unique columns are the lock — proven 50/50 on 2026-11-12.
//
// Every kiosk also SWEEPS: a claim open past its work center's limit (SFB Work
// Center Settings, lib/shopFloorCleanup.ts) is closed as "stale" where the
// close is on, plant-wide, and a running card past its limit turns amber.
// =============================================================================

const CLAIMS_NOT_SET_UP = "Starting and finishing jobs from the board isn't set up yet";

/** Clear the badge and selection after this long untouched, so nobody acts under the last person's badge. */
export const KIOSK_IDLE_RESET_MS = 60_000;

const STAGE_W = 1920;
const STAGE_H = 1080;

/** The mockup's palette (design sheet §3–4). The kiosk is always dark. */
const C = KIOSK_COLORS;
const FONT = KIOSK_FONT;
const label = KIOSK_LABEL;

export function ShopFloorKioskView() {
  const [params] = useSearchParams();
  const wc = (params.get("wc") ?? "").trim();
  return wc ? <KioskBoardScreen workCenter={wc} /> : <KioskPicker />;
}

// ---------------------------------------------------------------------------
// No work center in the URL: pick one (set once, when a kiosk is set up)
// ---------------------------------------------------------------------------

function KioskPicker() {
  const workCenters = useShopFloorWorkCenters();
  return (
    <div style={{ minHeight: "100vh", background: C.bg, color: C.text, fontFamily: FONT, padding: 32 }}>
      <h1 style={{ fontSize: 32, fontWeight: 800, margin: 0 }}>Shop floor board</h1>
      <p style={{ color: C.muted, fontSize: 16, maxWidth: 760 }}>
        Pick this screen's work center. The board opens with it in the address (…/kiosk?wc=44120001); bookmark that, or
        set it as the kiosk browser's start page.
      </p>
      {workCenters.isError ? (
        <p style={{ color: C.message }}>{describeShopFloorFailure(workCenters.error)}</p>
      ) : workCenters.isPending ? (
        <p style={{ color: C.muted }}>Loading work centers…</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 10, marginTop: 20 }}>
          {workCenters.data.map((w) => (
            <Link
              key={w.code}
              to={`?wc=${encodeURIComponent(w.code)}`}
              style={{
                display: "block",
                padding: "14px 18px",
                borderRadius: 12,
                background: C.panel,
                border: `1px solid ${C.line}`,
                color: C.text,
                textDecoration: "none",
              }}
            >
              <div style={{ fontSize: 18, fontWeight: 700 }}>{w.code}</div>
              <div style={{ fontSize: 14, color: C.text2 }}>{w.name}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The board
// ---------------------------------------------------------------------------

/**
 * The queue list's scroll: how many rows sit below the fold (for the "N more
 * below" hint and the fade — there's no scroll bar), whether it's scrolled
 * down (the idle reset then puts it back), and a way back to the top.
 * Rows are counted by their own boxes, so a half-shown last row counts.
 */
function useQueueScroll() {
  const ref = useRef<HTMLDivElement>(null);
  const [hiddenBelow, setHiddenBelow] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) {
      setHiddenBelow(0);
      setScrolled(false);
      return;
    }
    const fold = el.scrollTop + el.clientHeight;
    let below = 0;
    for (const child of Array.from(el.children) as HTMLElement[]) {
      if (child.offsetTop + child.offsetHeight > fold + 1) below++;
    }
    setHiddenBelow(below);
    setScrolled(el.scrollTop > 0);
  }, []);
  const toTop = useCallback(() => {
    if (ref.current) ref.current.scrollTop = 0;
    measure();
  }, [measure]);
  return { ref, hiddenBelow, scrolled, measure, toTop };
}

/** Scale the 1920×1080 stage to fit the window, centred. */
function useStageScale(): number {
  const read = () => Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H);
  const [k, setK] = useState(read);
  useEffect(() => {
    const on = () => setK(read());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return k;
}

/** Running cards always shown when there are that many; the rest open from "+ N more". */
const MAX_RUNNING = 2;

function KioskBoardScreen({ workCenter }: { workCenter: string }) {
  const k = useStageScale();
  const now = usePlantClock(15_000);
  const status = useShopFloorBoardStatus();
  const opsQ = useShopFloorWorkCenterOps(workCenter);
  // Started in SAP split into active and idle by the last confirmation.
  const wcOps = useWithSapActivity(opsQ.data, now);
  const workCenters = useShopFloorWorkCenters();

  const claimsQ = useOpenSfbClaims();
  const finishedKeys = useRecentlyFinishedKeys();
  const wcClaims = useMemo(
    () => (claimsQ.data ?? []).filter((c) => c.workCenter === workCenter),
    [claimsQ.data, workCenter],
  );
  const claimed = useMemo(() => new Set(wcClaims.map((c) => c.orderOpKey)), [wcClaims]);
  // The kiosk never shows an M order nobody is on (contract §4 rule 4) — so
  // it doesn't hold a place in the at-risk queue or count on Performance either.
  const visibleOps = useMemo(() => (wcOps ? kioskOps(wcOps, claimed) : wcOps), [wcOps, claimed]);
  // At risk needs each order's later ops, wherever they're done: read just
  // this work center's orders, not the whole plant.
  const orderNos = useMemo(() => (opsQ.data ?? []).map((o) => o.orderNo), [opsQ.data]);
  const orderOpsQ = useShopFloorOrderOps(orderNos);
  const workLeft = useMemo(() => (orderOpsQ.data ? orderWorkLeft(orderOpsQ.data) : null), [orderOpsQ.data]);
  // The jobs ahead of each one: this work center's queue (less what was just
  // finished here) and who's running now.
  const queue = useMemo(
    () => ({ ops: withoutRecentlyFinished(visibleOps ?? [], finishedKeys, claimed), claims: wcClaims }),
    [visibleOps, finishedKeys, claimed, wcClaims],
  );
  const risk = useAtRiskContext(workLeft, now, queue).ctx;
  const board = useMemo(
    () => buildKioskBoard(wcOps ?? [], now, wcClaims, finishedKeys, risk),
    [wcOps, now, wcClaims, finishedKeys, risk],
  );
  // Jobs left running: close them past their work center's limit (only with
  // the settings list read — useStaleClaimSweep), and mark this work center's
  // amber. Without the list the built-in 16 h still marks, but closes nothing.
  const settingsQ = useSfbSettings();
  const deviceId = useMemo(() => kioskDeviceId(), []);
  useStaleClaimSweep({
    claims: claimsQ.data,
    settings: SFB_SETTINGS_AVAILABLE ? settingsQ.data : null,
    deviceId,
    enabled: SFB_CLAIMS_AVAILABLE,
  });
  const cleanupRule = useMemo(() => cleanupRuleFor(settingsQ.data ?? [], workCenter), [settingsQ.data, workCenter]);

  const startClaim = useStartSfbClaim();
  const finishClaim = useFinishSfbClaim();
  const busy = startClaim.isPending || finishClaim.isPending;
  const name =
    workCenters.data?.find((w) => w.code === workCenter)?.name ||
    opsQ.data?.find((o) => o.workCenterName)?.workCenterName ||
    "";

  // --- selection, badge, message ---------------------------------------------
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [badgeText, setBadgeText] = useState("");
  const [badgeNumber, setBadgeNumber] = useState<string | null>(null);
  const [badgeInvalid, setBadgeInvalid] = useState(false);
  const [message, setMessage] = useState("");
  const [messageOk, setMessageOk] = useState(false);
  const [runningListOpen, setRunningListOpen] = useState(false);
  const [view, setView] = useState<KioskView>("schedule");
  const list = useQueueScroll();
  const badgeRef = useRef<HTMLInputElement>(null);
  const employee = useShopFloorEmployee(badgeNumber);

  const scheduled = useMemo(
    () => [
      ...(board.nextUp ? [board.nextUp] : []),
      ...board.queue,
      ...board.sapStarted,
      ...board.waiting,
      ...board.missingParts,
      ...board.other,
      ...board.sapIdle,
    ],
    [board],
  );
  // A job that left the board (finished, reloaded) can't stay selected.
  const selectedEntry = board.running.find((e) => e.key === selectedKey) ?? null;
  const selectedOp = scheduled.find((o) => o.key === selectedKey) ?? null;
  const target: BoardTarget | null =
    selectedEntry || selectedOp ? { op: selectedEntry?.op ?? selectedOp, claim: selectedEntry?.claim ?? null } : null;
  const selected = selectedEntry ?? selectedOp;

  const badge: BadgeState = badgeInvalid
    ? { kind: "unknown", number: badgeText.trim() }
    : badgeNumber === null
      ? { kind: "none" }
      : employee.isPending
        ? { kind: "checking", number: badgeNumber }
        : employee.isError
          ? { kind: "failed", number: badgeNumber }
          : employee.data
            ? { kind: "known", number: badgeNumber, name: employee.data.name }
            : { kind: "unknown", number: badgeNumber };

  function clearAll() {
    setBadgeText("");
    setBadgeNumber(null);
    setBadgeInvalid(false);
    setMessage("");
    badgeRef.current?.focus();
  }

  function say(text: string, ok = false) {
    setMessage(text);
    setMessageOk(ok);
  }

  // Anything untouched for a minute is cleared — the next person must never
  // act under the previous badge (handoff open item 2).
  // The list scrolled down counts as untouched work too: it goes back to the top.
  useEffect(() => {
    if (!badgeText && !badgeNumber && !selectedKey && !message && !runningListOpen && view === "schedule" && !list.scrolled) {
      return;
    }
    const t = setTimeout(() => {
      setRunningListOpen(false);
      setSelectedKey(null);
      setView("schedule");
      list.toTop();
      clearAll();
    }, KIOSK_IDLE_RESET_MS);
    return () => clearTimeout(t);
  }, [badgeText, badgeNumber, selectedKey, message, runningListOpen, view, list.scrolled, list.toTop]);

  function select(op: { key: string }) {
    setSelectedKey(op.key);
    setMessage("");
    // Keep the scanner's keystrokes landing in the badge box.
    badgeRef.current?.focus();
  }

  function submitBadge() {
    const n = normalizeBadge(badgeText);
    setMessage("");
    if (n === null) {
      setBadgeNumber(null);
      setBadgeInvalid(badgeText.trim() !== "");
      return;
    }
    setBadgeInvalid(false);
    setBadgeNumber(n);
  }

  async function act(action: BoardAction) {
    if (busy) return;
    const problem = boardActionProblem(action, target, badge, claimed);
    if (problem) return say(problem);
    if (!SFB_CLAIMS_AVAILABLE) return say(CLAIMS_NOT_SET_UP);
    if (badge.kind !== "known" || !target) return;
    const label = `Order ${selected?.orderNo} · Op ${selected?.operation}`;
    try {
      if (action === "start" && target.op) {
        const op = target.op;
        const { switchedFrom } = await startClaim.mutateAsync({
          orderOpKey: op.key,
          orderNo: op.orderNo,
          operation: op.operation,
          workCenter,
          badge: badge.number,
          employeeName: badge.name,
          deviceId,
        });
        done(
          `Started ${label} · ${badge.name}` +
            (switchedFrom ? ` (Order ${switchedFrom.orderNo} · Op ${switchedFrom.operation} closed as switched)` : ""),
        );
      } else if (action === "finish") {
        const claim = wcClaims.find((c) => c.orderOpKey === target.claim?.orderOpKey);
        if (!claim) return say("Only a running job can be finished");
        await finishClaim.mutateAsync(claim);
        done(`Finished ${label} · ${badge.name}`);
      }
    } catch (err) {
      say(err instanceof SfbClaimTakenError ? err.message : `Couldn't ${action} the job. Try again`);
    }
  }

  /** After a Start or Finish: the next person starts clean (handoff open item 2). */
  function done(text: string) {
    setSelectedKey(null);
    setBadgeText("");
    setBadgeNumber(null);
    setBadgeInvalid(false);
    say(text, true);
    badgeRef.current?.focus();
  }

  const stale = status.data ? isLoadStale(status.data, now) : false;
  // Idle in SAP last: the jobs least likely to be picked up.
  const rows = [
    ...board.queue,
    ...board.sapStarted,
    ...board.waiting,
    ...board.missingParts,
    ...board.other,
    ...board.sapIdle,
  ];
  const { shown: shownRunning, more: moreRunning } = visibleRunning(board.running, selectedKey, MAX_RUNNING);
  // What's below the fold changes with the rows (a new SAP load, a Start).
  const measureList = list.measure;
  useLayoutEffect(() => measureList(), [measureList, rows.length, view, opsQ.isPending]);

  return (
    <div
      style={{ position: "fixed", inset: 0, background: "#000", overflow: "hidden" }}
      data-testid="shop-floor-kiosk"
    >
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          width: STAGE_W,
          height: STAGE_H,
          transform: `translate(-50%, -50%) scale(${k})`,
          transformOrigin: "center",
        }}
      >
        <div
          style={{
            width: STAGE_W,
            height: STAGE_H,
            boxSizing: "border-box",
            padding: "48px 56px 40px",
            background: C.bg,
            color: C.text,
            fontFamily: FONT,
            display: "flex",
            flexDirection: "column",
            // 20, not the mockup's 28: the tab row at the bottom is taller than
            // the legend alone, and the queue column is exactly full.
            gap: 20,
          }}
        >
          {/* Header ------------------------------------------------------- */}
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 40, flex: "none" }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={label}>WORK CENTER</div>
              <h1
                style={{
                  // ARC's global h1 rule sets the display font; the board is Manrope.
                  fontFamily: FONT,
                  fontSize: 52,
                  fontWeight: 800,
                  lineHeight: 1,
                  margin: "4px 0 0",
                }}
                aria-label={name && name !== workCenter ? `${workCenter} · ${name}` : workCenter}
              >
                {workCenter}
                {/* The name has its own line, so a long one shows far more of
                    itself (Tim, 2026-11-12). The aria-label keeps the heading
                    read as "<number> · <name>". */}
                {name && name !== workCenter && (
                  <>
                    <span
                      title={name}
                      style={{
                        display: "block",
                        fontSize: 30,
                        fontWeight: 700,
                        lineHeight: 1.15,
                        marginTop: 6,
                        color: C.text2,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {name}
                    </span>
                  </>
                )}
              </h1>
            </div>
            <div style={{ display: "flex", gap: 12, flex: "none" }}>
              <Tile n={board.counts.running} label="Running" bg="#163B24" border="#2C6B43" fg="#D5E8DB" />
              <Tile n={board.counts.queued} label="In queue" bg="#3A2E08" border="#7A5F10" fg="#F5DFA0" />
              <Tile n={board.counts.late} label="Late" bg="#4A1717" border="#8E2F2F" fg="#F5C9C9" />
              <Tile n={board.counts.missingParts} label="Missing parts" bg={C.tile} border="#3D3D40" fg="#C8C8CB" />
            </div>
            <div style={{ textAlign: "right", flex: "none", minWidth: 360 }}>
              <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1 }}>{formatPlantTime(now)}</div>
              <div style={{ fontSize: 24, color: "#C8C8CB", marginTop: 4 }}>{formatPlantDate(now)}</div>
              <div
                style={{
                  fontSize: 18,
                  marginTop: 2,
                  color: stale ? "#1A1300" : C.muted,
                  background: stale ? C.next : "transparent",
                  borderRadius: 6,
                  padding: stale ? "2px 8px" : 0,
                  display: "inline-block",
                  fontWeight: stale ? 700 : 400,
                }}
              >
                {status.isError
                  ? "Can't check SAP's last update"
                  : status.data?.lastLoad
                    ? `Schedule from SAP at ${formatPlantTime(status.data.lastLoad)}${stale ? " · SAP data delayed" : ""}`
                    : status.data
                      ? "SAP schedule hasn't loaded"
                      : ""}
              </div>
            </div>
          </div>

          {/* Main ----------------------------------------------------------- */}
          {view === "performance" ? (
            <ShopFloorKioskPerformance
              workCenter={workCenter}
              now={now}
              ops={queue.ops}
              claimed={claimed}
              risk={risk}
            />
          ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0,1.35fr) minmax(0,1fr)",
              gap: 48,
              flex: 1,
              minHeight: 0,
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 14, minHeight: 0, overflow: "hidden" }}>
              {opsQ.isError && !opsQ.data ? (
                <Notice>Can't read this work center's schedule. {describeShopFloorFailure(opsQ.error)}</Notice>
              ) : opsQ.isPending ? (
                <Notice>Loading the schedule from SAP…</Notice>
              ) : (
                <>
                  {board.nextUp ? (
                    <NextUp
                      op={board.nextUp}
                      now={now}
                      claimed={claimed}
                      risk={risk}
                      selected={selectedKey === board.nextUp.key}
                      onSelect={select}
                    />
                  ) : (
                    <Notice>No jobs waiting at this work center</Notice>
                  )}
                  {rows.length > 0 && (
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
                      <span style={label}>THEN</span>
                      {list.hiddenBelow > 0 ? (
                        <span style={{ ...label, color: C.text2 }}>
                          {list.hiddenBelow.toLocaleString()} MORE BELOW · SWIPE UP
                        </span>
                      ) : (
                        list.scrolled && (
                          <button
                            type="button"
                            onClick={list.toTop}
                            style={{ ...label, color: C.text2, background: "transparent", border: "none", padding: 0, cursor: "pointer", fontFamily: FONT }}
                          >
                            ▲ BACK TO TOP
                          </button>
                        )
                      )}
                    </div>
                  )}
                  {/* EVERY job, touch-scrolled with no scroll bar (Tim, 2026-12-01):
                      very late jobs that need cleaning up in SAP sit at the top,
                      and the newer jobs behind them must still be reachable. */}
                  <div style={{ position: "relative", flex: 1, minHeight: 0 }}>
                    <div
                      ref={list.ref}
                      onScroll={list.measure}
                      data-testid="kiosk-queue-list"
                      className="scroll-hidden"
                      style={{
                        position: "relative",
                        height: "100%",
                        overflowY: "auto",
                        overscrollBehavior: "contain",
                        touchAction: "pan-y",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                    {rows.map((op, i) => (
                      <QueueRow
                        key={op.key}
                        op={op}
                        rank={board.queue.includes(op) ? String(i + 2) : "–"}
                        now={now}
                        claimed={claimed}
                        risk={risk}
                        selected={selectedKey === op.key}
                        onSelect={select}
                      />
                    ))}
                    </div>
                    {/* A fade over the last row says there's more, with no scroll bar. */}
                    {list.hiddenBelow > 0 && (
                      <div
                        aria-hidden
                        style={{
                          position: "absolute",
                          left: 0,
                          right: 0,
                          bottom: 0,
                          height: 56,
                          pointerEvents: "none",
                          background: `linear-gradient(to bottom, transparent, ${C.bg})`,
                        }}
                      />
                    )}
                  </div>
                </>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 20, minHeight: 0 }}>
              {/* The claims warning sits beside the label, not in the header: an extra
                  header line pushed the whole board down (Tim, 2026-11-12). */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 }}>
                <span style={label}>RUNNING NOW</span>
                {claimsQ.isError && (
                  <span style={{ fontSize: 18, fontWeight: 600, color: C.message }}>
                    Can't read who's working right now
                  </span>
                )}
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12, flex: 1, minHeight: 0, overflow: "hidden" }}>
                {board.running.length === 0 ? (
                  <div
                    style={{
                      borderRadius: 18,
                      border: "2px dashed #3D3D40",
                      padding: 28,
                      fontSize: 28,
                      color: C.muted,
                    }}
                  >
                    Nothing running
                  </div>
                ) : (
                  shownRunning.map((e) => (
                    <RunningCard
                      key={e.key}
                      entry={e}
                      now={now}
                      rule={cleanupRule}
                      selected={selectedKey === e.key}
                      onSelect={select}
                    />
                  ))
                )}
                {moreRunning > 0 && (
                  <button
                    type="button"
                    onClick={() => setRunningListOpen(true)}
                    style={{
                      flex: "none",
                      height: 56,
                      borderRadius: 14,
                      border: "2px dashed #2C6B43",
                      background: "transparent",
                      color: "#D5E8DB",
                      fontSize: 24,
                      fontWeight: 700,
                      fontFamily: FONT,
                      cursor: "pointer",
                    }}
                  >
                    + {moreRunning.toLocaleString()} more running · tap to see all
                  </button>
                )}
              </div>

              {/* Badge panel */}
              <div
                style={{
                  background: C.panel,
                  border: `1px solid ${C.line}`,
                  borderRadius: 22,
                  padding: "22px 28px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 14,
                  flex: "none",
                }}
              >
                <div style={{ fontSize: 30, fontWeight: 600 }}>
                  {selected ? `Selected: Order ${selected.orderNo} · Op ${selected.operation}` : "Tap a job to select it"}
                </div>
                <label htmlFor="sfb-badge" style={label}>
                  SCAN BADGE
                </label>
                <input
                  id="sfb-badge"
                  ref={badgeRef}
                  autoFocus
                  autoComplete="off"
                  inputMode="numeric"
                  value={badgeText}
                  placeholder="Scan your badge"
                  onChange={(e) => {
                    setBadgeText(e.target.value);
                    setBadgeNumber(null);
                    setBadgeInvalid(false);
                    setMessage("");
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      submitBadge();
                    }
                  }}
                  onBlur={() => {
                    if (badgeText.trim() && badgeNumber === null && !badgeInvalid) submitBadge();
                  }}
                  style={{
                    height: 68,
                    boxSizing: "border-box",
                    borderRadius: 12,
                    border: `2px solid ${C.lineStrong}`,
                    background: C.bg,
                    color: C.text,
                    fontSize: 30,
                    padding: "0 20px",
                    fontFamily: FONT,
                  }}
                />
                <div style={{ minHeight: 30, fontSize: 22, fontWeight: 500 }} aria-live="polite">
                  {message ? (
                    <span style={{ color: messageOk ? "#BFE3C9" : C.message }}>{message}</span>
                  ) : badge.kind === "known" ? (
                    <span style={{ color: "#BFE3C9" }}>
                      Badge {badge.number} · {badge.name}
                    </span>
                  ) : badge.kind === "checking" ? (
                    <span style={{ color: C.muted }}>Checking badge…</span>
                  ) : badge.kind === "unknown" ? (
                    <span style={{ color: C.message }}>Badge {badge.number} isn't recognised</span>
                  ) : badge.kind === "failed" ? (
                    <span style={{ color: C.message }}>Couldn't check the badge. Scan it again</span>
                  ) : null}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16 }}>
                  <BigButton
                    onClick={() => void act("start")}
                    disabled={busy}
                    style={{ border: "none", background: C.runningBtn, color: "#fff" }}
                  >
                    START
                  </BigButton>
                  <BigButton
                    onClick={() => void act("finish")}
                    disabled={busy}
                    style={{ border: "none", background: C.text, color: C.bg }}
                  >
                    FINISH
                  </BigButton>
                  <BigButton
                    onClick={() => {
                      setSelectedKey(null);
                      clearAll();
                    }}
                    style={{ border: "2px solid #8E8E93", background: "transparent", color: C.text }}
                  >
                    CLEAR
                  </BigButton>
                </div>
              </div>
            </div>
          </div>
          )}

          {runningListOpen && (
            <RunningListDialog
              running={board.running}
              now={now}
              rule={cleanupRule}
              selectedKey={selectedKey}
              onPick={(e) => {
                setRunningListOpen(false);
                select(e);
              }}
              onClose={() => {
                setRunningListOpen(false);
                badgeRef.current?.focus();
              }}
            />
          )}

          {/* Legend and tabs -------------------------------------------------- */}
          <div style={{ flex: "none", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 24, fontSize: 20, color: "#C8C8CB" }}>
            {view === "performance" ? (
              <span>Work center figures only, from SAP confirmations, refreshed with the schedule.</span>
            ) : (
            /* Each item on one line: ten of them only just fit the 1920 stage — "Late", not "Late (order due)", made room for Hot. */
            <div style={{ display: "flex", gap: 20, alignItems: "center", whiteSpace: "nowrap" }}>
              <LegendItem color={C.runningBtn}>Running</LegendItem>
              <LegendItem color={C.next}>Next up</LegendItem>
              <LegendItem color={C.hot}>Hot</LegendItem>
              <LegendItem color="#C62828">Late</LegendItem>
              <LegendItem color="transparent" ring={C.late}>
                At risk
              </LegendItem>
              <LegendItem color="transparent" ring={C.next}>
                Behind
              </LegendItem>
              <LegendItem color={C.sapStarted}>Started in SAP</LegendItem>
              <LegendItem color={C.mspt}>Missing parts</LegendItem>
              <LegendItem color={C.waiting}>Waiting</LegendItem>
            </div>
            )}
            <div style={{ display: "flex", alignItems: "center", gap: 24, whiteSpace: "nowrap" }}>
              <div role="group" aria-label="Board view" style={{ display: "flex", gap: 10 }}>
                <ViewTab current={view} value="schedule" onPick={setView}>
                  SCHEDULE
                </ViewTab>
                <ViewTab current={view} value="performance" onPick={setView}>
                  PERFORMANCE
                </ViewTab>
              </div>
              <Wordmark className="h-[26px] w-auto" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

type KioskView = "schedule" | "performance";

/** A Schedule / Performance tab — a toggle button, the pressed one filled. */
function ViewTab({
  current,
  value,
  onPick,
  children,
}: {
  current: KioskView;
  value: KioskView;
  onPick: (v: KioskView) => void;
  children: ReactNode;
}) {
  const on = current === value;
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onPick(value)}
      style={{
        height: 46,
        padding: "0 22px",
        borderRadius: 12,
        border: `2px solid ${on ? C.text : C.lineStrong}`,
        background: on ? C.text : "transparent",
        color: on ? C.bg : C.text,
        fontSize: 18,
        fontWeight: 800,
        letterSpacing: "0.1em",
        fontFamily: FONT,
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function Tile({ n, label: text, bg, border, fg }: { n: number; label: string; bg: string; border: string; fg: string }) {
  return (
    <div
      style={{
        width: 168,
        height: 92,
        boxSizing: "border-box",
        borderRadius: 14,
        background: bg,
        border: `1px solid ${border}`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <b style={{ fontSize: 44, fontWeight: 800, lineHeight: 1 }}>{n.toLocaleString()}</b>
      <span style={{ fontSize: 20, fontWeight: 500, color: fg }}>{text}</span>
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return (
    <div
      style={{
        borderRadius: 22,
        border: "2px dashed #3D3D40",
        padding: 48,
        fontSize: 40,
        fontWeight: 600,
        color: C.muted,
      }}
    >
      {children}
    </div>
  );
}

function NextUp({
  op,
  now,
  claimed,
  risk,
  selected,
  onSelect,
}: {
  op: ShopFloorOp;
  now: Date;
  claimed: ReadonlySet<string>;
  risk: AtRiskContext | null;
  selected: boolean;
  onSelect: (op: ShopFloorOp) => void;
}) {
  const timing = jobTiming(op, now, claimed, risk);
  const late = timing?.kind === "late";
  const atRisk = timing?.kind === "atRisk";
  const days = timing?.days ?? 0;
  return (
    <button
      type="button"
      onClick={() => onSelect(op)}
      aria-pressed={selected}
      aria-label={`Next up: order ${op.orderNo} op ${op.operation}${late ? ", late" : atRisk ? ", at risk" : timing ? ", behind" : ""}`}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        // 7, not 10, and the sizes below: the operation description has its own
        // line now (Tim, 2026-12-02) and the card keeps its 290 px — every
        // pixel it grows comes off the queue under it.
        gap: 7,
        textAlign: "left",
        borderRadius: 22,
        padding: "24px 36px",
        border: selected ? "5px solid #fff" : `3px solid ${late ? "#FF8A80" : "#FFD54F"}`,
        background: late ? C.late : C.next,
        color: late ? "#fff" : "#1A1300",
        fontFamily: FONT,
        cursor: "pointer",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ fontSize: 30, fontWeight: 700, letterSpacing: "0.14em" }}>NEXT UP</span>
        {op.hot && <HotBadge size={22} />}
        {timing && (
          <span
            style={{
              // At risk on the yellow card: a red pill, so it reads as a warning about the date.
              background: late ? "#fff" : atRisk ? C.late : "#1A1300",
              color: late ? C.late : atRisk ? "#fff" : C.next,
              borderRadius: 999,
              padding: "4px 18px",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: "0.08em",
            }}
          >
            {late
              ? `LATE · ORDER DUE ${days} ${days === 1 ? "DAY" : "DAYS"} AGO`
              : atRisk
                ? "AT RISK · NOT ENOUGH TIME BEFORE DUE"
                : days <= 0
                ? "BEHIND"
                : `BEHIND · ${days} ${days === 1 ? "DAY" : "DAYS"}`}
          </span>
        )}
      </div>
      <div style={{ fontSize: 56, fontWeight: 800, lineHeight: 1.1 }}>
        Order {op.orderNo} · Op {op.operation}
      </div>
      {/* What to do first, then what it's for — each on its own line
          (suggested from the floor, then Tim, 2026-12-02). */}
      {op.operationText && <div style={{ ...ONE_LINE, fontSize: 30, fontWeight: 800 }}>{op.operationText}</div>}
      <div style={{ ...ONE_LINE, fontSize: 26, fontWeight: 500 }}>
        {op.material} {op.materialDesc}
      </div>
      {/* One line, never wrapping: a second line pushes the queue's last row
          off the 1080 stage. "Start", not "Scheduled start", for the room the
          work figure needs beside an old date like "Nov 9, 12:44 PM". */}
      <div style={{ display: "flex", gap: 36, fontSize: 28, fontWeight: 600, lineHeight: 1.2, whiteSpace: "nowrap", maxWidth: "100%", overflow: "hidden" }}>
        <span>
          {formatQty(op.qtyRemaining)} {uomLabel(op.uom)} to run
        </span>
        {op.schedStart && <span>Start {formatPlantWhen(op.schedStart, now)}</span>}
        {/* The routing's labor time for this op. None is "No std time", in a
            lighter weight — unknown, never "no work". */}
        {op.noStdTime || op.stdMinRemaining === null ? (
          <span style={{ fontWeight: 500, opacity: 0.75 }}>{NO_STD_TIME_LABEL}</span>
        ) : (
          <span>{formatWorkMinutes(op.stdMinRemaining)} of work</span>
        )}
      </div>
    </button>
  );
}

/** A card line that never wraps: a long one ends in "…". */
const ONE_LINE: CSSProperties = {
  lineHeight: 1.2,
  maxWidth: "100%",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

function QueueRow({
  op,
  rank,
  now,
  claimed,
  risk,
  selected,
  onSelect,
}: {
  op: ShopFloorOp;
  rank: string;
  now: Date;
  claimed: ReadonlySet<string>;
  risk: AtRiskContext | null;
  selected: boolean;
  onSelect: (op: ShopFloorOp) => void;
}) {
  const status = shopFloorStatus(op, claimed);
  const timing = timingPill(op, now, claimed, risk);
  const neutral: CSSProperties = { background: C.tile, color: "#E6E6E8", border: `1px solid ${C.lineStrong}` };
  const pill: { text: string; style: CSSProperties } =
    status === "missing-parts"
      ? { text: "Missing parts", style: { fontSize: 19, background: C.mspt, color: "#fff" } }
      : status === "waiting"
        ? { text: "Waiting", style: { background: C.waiting, color: "#fff" } }
        : status === "sap-started" && op.sapActivity === "idle"
          ? { text: idleInSapText(op, now), style: { ...neutral, fontSize: 17, color: C.muted } }
          : status === "sap-started"
            ? {
                text: op.sapActivity === "active" ? ACTIVE_IN_SAP_LABEL : "Started in SAP",
                style: { fontSize: 18, background: C.sapStarted, color: "#D5E8DB" },
              }
          : status === "other"
            ? { text: "No date", style: neutral }
            : timing?.kind === "late"
              ? { text: timing.text, style: { background: C.late, color: "#fff" } }
              : timing?.kind === "atRisk"
                ? { text: timing.text, style: { background: "transparent", color: "#FFB4AB", border: `2px solid ${C.late}` } }
                : timing
                ? { text: timing.text, style: { background: "transparent", color: "#F5DFA0", border: `2px solid ${C.next}` } }
                : { text: "Queued", style: neutral };
  const dimmed =
    status === "missing-parts" ||
    status === "waiting" ||
    status === "other" ||
    (status === "sap-started" && op.sapActivity === "idle");
  return (
    <button
      type="button"
      onClick={() => onSelect(op)}
      aria-pressed={selected}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 16,
        height: 76,
        // Inside the scrolling list: a row keeps its height and the list scrolls.
        flexShrink: 0,
        boxSizing: "border-box",
        padding: "0 24px",
        borderRadius: 14,
        background: C.panel,
        color: dimmed ? "#C8C8CB" : C.text,
        border: selected ? "3px solid #fff" : dimmed ? `1px dashed ${C.lineStrong}` : `1px solid ${C.line}`,
        fontFamily: FONT,
        cursor: "pointer",
        textAlign: "left",
      }}
    >
      <span style={{ width: 44, fontSize: 28, fontWeight: 700, color: C.muted }}>{rank}</span>
      {/* The job: its number, then HOT and what the step is (the operation
          description, 2026-12-02). Each on one line — a second line overflows
          the 76 px row. */}
      <span style={{ width: 300, flex: "none", minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontSize: 28, fontWeight: 700, whiteSpace: "nowrap" }}>
          {op.orderNo} · {op.operation}
        </span>
        {(op.hot || op.operationText) && (
          <span style={{ fontSize: 20, color: C.text2, display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            {/* HOT on any row — a stuck hot job (missing parts, waiting) is the one a supervisor most needs to see. */}
            {op.hot && <HotBadge size={15} />}
            <span title={op.operationText} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {op.operationText}
            </span>
          </span>
        )}
      </span>
      <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontSize: 26, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {op.material}
        </span>
        <span style={{ fontSize: 22, color: C.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {status === "waiting" ? `Waits on op ${op.waitingOnOp ?? "—"} · ` : ""}
          {op.materialDesc}
        </span>
      </span>
      <span style={{ width: 190, display: "flex", flexDirection: "column", gap: 2 }}>
        <span style={{ fontSize: 24, fontWeight: 600 }}>
          {formatQty(op.qtyRemaining)} {uomLabel(op.uom)}
        </span>
        <span style={{ fontSize: 22, color: C.text2, whiteSpace: "nowrap" }}>
          {op.schedStart ? formatPlantWhen(op.schedStart, now) : "—"}
        </span>
      </span>
      <span
        style={{
          width: 160,
          boxSizing: "border-box",
          textAlign: "center",
          borderRadius: 999,
          padding: "8px 0",
          fontSize: 22,
          fontWeight: 600,
          ...pill.style,
        }}
      >
        {pill.text}
      </span>
    </button>
  );
}

/**
 * Open past this work center's limit: amber, saying how long against what.
 * The same rule the sweep and the settings screen use (lib/shopFloorCleanup).
 */
function overLimitText(entry: RunningEntry, rule: CleanupRule, now: Date): string | null {
  if (!entry.claim) return null;
  const hours = claimOpenHours(entry.claim, now);
  if (hours === null || hours < rule.closeAfterHours) return null;
  return `Open ${hoursText(hours)} · limit ${hoursText(rule.closeAfterHours)}`;
}

function OverLimitPill({ text, size }: { text: string; size: number }) {
  return (
    <span
      style={{
        background: C.next,
        color: "#1A1300",
        borderRadius: 999,
        padding: "2px 12px",
        fontSize: size,
        fontWeight: 800,
        whiteSpace: "nowrap",
      }}
    >
      {text}
    </span>
  );
}

const AMBER_BORDER = `4px solid ${C.next}`;

function RunningCard({
  entry,
  now,
  rule,
  selected,
  onSelect,
}: {
  entry: RunningEntry;
  now: Date;
  rule: CleanupRule;
  selected: boolean;
  onSelect: (e: RunningEntry) => void;
}) {
  const over = overLimitText(entry, rule, now);
  return (
    <button
      type="button"
      onClick={() => onSelect(entry)}
      aria-pressed={selected}
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 4,
        textAlign: "left",
        width: "100%",
        boxSizing: "border-box",
        borderRadius: 18,
        padding: "14px 28px",
        background: C.running,
        color: "#fff",
        border: selected ? "4px solid #fff" : over ? AMBER_BORDER : "1px solid #2C6B43",
        fontFamily: FONT,
        lineHeight: 1.1,
        cursor: "pointer",
        flex: "none",
      }}
    >
      <span style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", width: "100%" }}>
        {/* No claim = running because SAP has a partial confirmation: no name, no start time. */}
        <span style={{ fontSize: 36, fontWeight: 700 }}>{entry.claim ? entry.claim.employeeName : "SAP partial"}</span>
        {over ? (
          <OverLimitPill text={over} size={22} />
        ) : (
          entry.claim && (
            <span style={{ fontSize: 26, fontWeight: 500, color: "#E3EFE7" }}>{elapsedText(entry.claim.startedAt, now)}</span>
          )
        )}
      </span>
      <span style={{ fontSize: 30, fontWeight: 800, display: "flex", alignItems: "center", gap: 12 }}>
        Order {entry.orderNo} · Op {entry.operation}
        {entry.op?.hot && <HotBadge size={18} />}
      </span>
      <span
        style={{
          fontSize: 24,
          color: "#E3EFE7",
          maxWidth: "100%",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {entry.op?.operationText && <span style={{ fontWeight: 700 }}>{entry.op.operationText} · </span>}
        {entry.material} {entry.materialDesc}
      </span>
    </button>
  );
}

/**
 * Every running job, for when there are more than the board shows. Tapping
 * one selects it (for Finish) and closes the list. Drawn on the stage, so it
 * scales with the board.
 */
function RunningListDialog({
  running,
  now,
  rule,
  selectedKey,
  onPick,
  onClose,
}: {
  running: RunningEntry[];
  now: Date;
  rule: CleanupRule;
  selectedKey: string | null;
  onPick: (e: RunningEntry) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: "rgba(0,0,0,0.7)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Running now"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 1400,
          maxHeight: 900,
          boxSizing: "border-box",
          background: C.panel,
          border: `1px solid ${C.lineStrong}`,
          borderRadius: 22,
          padding: "28px 32px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ fontSize: 36, fontWeight: 800 }}>Running now · {running.length.toLocaleString()}</div>
          <BigButton
            onClick={onClose}
            style={{ border: "2px solid #8E8E93", background: "transparent", color: C.text, width: 220 }}
          >
            CLOSE
          </BigButton>
        </div>
        <div style={{ fontSize: 22, color: C.muted }}>Tap a job to select it, then scan your badge and press Finish.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, overflowY: "auto", minHeight: 0 }}>
          {running.map((e) => (
            <button
              key={e.key}
              type="button"
              onClick={() => onPick(e)}
              aria-pressed={selectedKey === e.key}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 24,
                minHeight: 76,
                flex: "none",
                boxSizing: "border-box",
                padding: "10px 24px",
                borderRadius: 14,
                background: C.running,
                color: "#fff",
                border:
                  selectedKey === e.key ? "4px solid #fff" : overLimitText(e, rule, now) ? AMBER_BORDER : "1px solid #2C6B43",
                fontFamily: FONT,
                cursor: "pointer",
                textAlign: "left",
              }}
            >
              <span style={{ width: 240, flex: "none", fontSize: 24, fontWeight: 700 }}>
                {e.claim ? e.claim.employeeName : "SAP partial"}
                {e.claim &&
                  (overLimitText(e, rule, now) ? (
                    <span style={{ display: "block", marginTop: 4 }}>
                      <OverLimitPill text={overLimitText(e, rule, now) ?? ""} size={18} />
                    </span>
                  ) : (
                    <span style={{ display: "block", fontSize: 20, fontWeight: 500, color: "#E3EFE7" }}>
                      {elapsedText(e.claim.startedAt, now)}
                    </span>
                  ))}
              </span>
              <span style={{ width: 430, flex: "none", fontSize: 28, fontWeight: 800, whiteSpace: "nowrap" }}>
                Order {e.orderNo} · Op {e.operation}
                {e.op?.hot && (
                  <span style={{ marginLeft: 10 }}>
                    <HotBadge size={16} />
                  </span>
                )}
              </span>
              <span
                style={{
                  flex: 1,
                  minWidth: 0,
                  fontSize: 22,
                  color: "#E3EFE7",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {e.material} {e.materialDesc}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function BigButton({
  children,
  onClick,
  style,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  style: CSSProperties;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        opacity: disabled ? 0.6 : 1,
        height: 76,
        borderRadius: 12,
        fontSize: 34,
        fontWeight: 700,
        letterSpacing: "0.08em",
        fontFamily: FONT,
        cursor: "pointer",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

/** HOT — order priority 1. Violet with white text: never mistaken for a red Late chip. */
function HotBadge({ size }: { size: number }) {
  return (
    <span
      style={{
        display: "inline-block",
        background: C.hot,
        color: C.hotText,
        borderRadius: 999,
        padding: `2px ${Math.round(size * 0.55)}px`,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: "0.1em",
        lineHeight: 1.25,
        whiteSpace: "nowrap",
        flex: "none",
      }}
    >
      {HOT_LABEL}
    </span>
  );
}

function LegendItem({
  color,
  outline,
  ring,
  children,
}: {
  color: string;
  outline?: boolean;
  ring?: string;
  children: ReactNode;
}) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center" }}>
      <i
        style={{
          display: "inline-block",
          width: 22,
          height: 22,
          borderRadius: 5,
          marginRight: 10,
          background: color,
          border: ring ? `3px solid ${ring}` : outline ? `1px solid ${C.lineStrong}` : undefined,
          boxSizing: "border-box",
        }}
      />
      {children}
    </span>
  );
}

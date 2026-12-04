import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Clock, MapPinned, Pencil, Plus, Settings, Trash2 } from "lucide-react";
import { SFB_CLAIMS_AVAILABLE, type SfbClaim } from "@/api/shopFloorClaims";
import {
  SFB_SETTINGS_AVAILABLE,
  sfbJobsAtOnceColumnAvailable,
  sfbShiftsColumnAvailable,
  sfbShiftTimesColumnAvailable,
} from "@/api/shopFloorSettings";
import { SFB_AREAS_AVAILABLE } from "@/api/shopFloorAreas";
import { useOpenSfbClaims } from "@/hooks/useShopFloorClaims";
import { usePlantClock, useShopFloorWorkCenters } from "@/hooks/useShopFloor";
import { useWorkCenterCapacity } from "@/hooks/useShopFloorRisk";
import {
  useReleaseSfbClaim,
  useRemoveSfbSetting,
  useSaveSfbSetting,
  useSfbSettings,
} from "@/hooks/useShopFloorSettings";
import { useRemoveSfbArea, useSaveSfbArea, useShopFloorPageAccess, useSfbAreas } from "@/hooks/useShopFloorAreas";
import { useDirectoryPeople } from "@/hooks/useDirectory";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useSortableTable } from "@/hooks/useSortableTable";
import { ChoicePills } from "@/components/ChoicePills";
import { LoadingTasks } from "@/components/LoadingTasks";
import { ShopFloorSettingsGate } from "@/components/shopFloorAtoms";
import { PersonMultiField } from "@/components/PersonMultiField";
import { RichTextWarningDialog } from "@/components/RichTextWarningDialog";
import { MultiSelect, SingleSelect } from "@/components/SearchableSelect";
import { SortableHeader } from "@/components/SortableTableHeader";
import { pushToast } from "@/components/Toast";
import { formatPlantWhen } from "@/lib/plantTime";
import {
  claimOpenHours,
  cleanupRuleFor,
  cleanupRuleText,
  closeAfterHoursProblem,
  DEFAULT_CLOSE_AFTER_HOURS,
  DEFAULT_SETTING_KEY,
  defaultSettingRow,
  hoursText,
  isClaimOverLimit,
  isDefaultSetting,
  type WorkCenterCleanupSetting,
} from "@/lib/shopFloorCleanup";
import {
  BUILT_IN_JOBS_AT_ONCE,
  BUILT_IN_SHIFTS_PER_DAY,
  clockValue,
  jobsAtOnceProblem,
  jobsAtOnceRuleFor,
  jobsAtOnceText,
  MAX_JOBS_AT_ONCE,
  parseClock,
  plantShiftTimes,
  serializeShiftTimes,
  SHIFTS_PER_DAY_OPTIONS,
  shiftsRuleFor,
  shiftsText,
  shiftTimeProblem,
  shiftTimeText,
  workCenterHoursFor,
  workCenterHoursText,
  type JobsAtOnceRule,
  type SapCapacity,
  type SapWorkCenterCapacity,
  type ShiftTime,
  type WorkCenterHours,
} from "@/lib/shopFloorShifts";
import {
  areaDraftProblem,
  areaNamesFor,
  canReleaseClaim,
  workCentersOf,
  type AreaDraft,
  type ShopFloorArea,
} from "@/lib/shopFloorAreas";
import { mergePeople, personKey } from "@/lib/people";
import type { Person } from "@/types/task";
import type { SortColumn } from "@/lib/tableSort";
import { cn } from "@/lib/cn";

// =============================================================================
// Shop floor settings — /operations/shop-floor/settings (Tim, 2026-11-12/13).
// ARC admins see everything; an area SUPERVISOR sees the open jobs in their
// areas and can release them. Every write asks again inside its mutationFn.
//
//   1. Work center settings: when a job left running is closed — the
//      DEFAULT (on, 16 h) and each work center that differs, since a few run
//      jobs longer than 16 hours — and how many shifts a day each runs (for
//      the at-risk rule). SFB Work Center Settings; the kiosks re-read it
//      every few minutes. Beside it, SAP's own shift per work center
//      (wc_capacity) and which hours at risk uses for each.
//   2. Areas: groups of work centers and their supervisors (SFB Areas).
//   3. Every open job, how long it has been open against its limit, and a
//      Release button (supervisor release).
// =============================================================================

/** ARC admins and area supervisors (ShopFloorSettingsGate), live or not. */
export function ShopFloorSettingsView() {
  return (
    <ShopFloorSettingsGate>
      <SettingsScreen />
    </ShopFloorSettingsGate>
  );
}

function SettingsScreen() {
  const access = useShopFloorPageAccess();
  if (!access.canManage) {
    // A supervisor who isn't an ARC admin: their areas' open jobs, and Release.
    return (
      <div className="mx-auto flex max-w-[1300px] flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
        <header className="flex flex-col gap-2">
          <Link
            to="/operations/shop-floor"
            className="inline-flex w-fit items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Shop Floor Management
          </Link>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cooper-green/10 text-cooper-green">
              <MapPinned className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">Open jobs in your areas</h1>
              <p className="text-xs text-fg-muted">
                {access.supervised.map((a) => a.name).join(", ")}. Release a job somebody left running to put it
                back in the queue and free their badge. ARC admins change the areas and when jobs close
                automatically.
              </p>
            </div>
          </div>
        </header>
        <OpenJobsSection areas={access.areas} scope={workCentersOf(access.supervised)} />
      </div>
    );
  }
  return (
    <div className="mx-auto flex max-w-[1300px] flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6">
      <header className="flex flex-col gap-2">
        <Link
          to="/operations/shop-floor"
          className="inline-flex w-fit items-center gap-1 text-xs font-medium text-fg-muted hover:text-fg"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Shop Floor Management
        </Link>
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cooper-green/10 text-cooper-green">
            <Settings className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">Shop floor settings</h1>
            <p className="text-xs text-fg-muted">
              When the work center boards close a job somebody left running, how many shifts each work center runs,
              the areas supervisors look after, and every job open right now. Only ARC admins can change these; a supervisor can release a job in their
              areas.
            </p>
          </div>
        </div>
      </header>
      <CleanupSettingsSection />
      <SapShiftHoursSection />
      <AreasSection />
      <OpenJobsSection areas={access.areas} scope={null} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Cleanup settings
// ---------------------------------------------------------------------------

/** "2", "2 (default)", "SAP shift 6:00 AM – 3:30 PM, 50 min breaks" — the hours at risk uses. */
function hoursCellText(h: WorkCenterHours): string {
  if (h.source === "sap") return workCenterHoursText(h);
  const n = String(h.shiftsPerDay);
  return h.source === "workCenter" ? n : `${n} (default)`;
}

/** "4", "4 (SAP)", "1 (default)". */
function jobsCellText(j: JobsAtOnceRule): string {
  const n = String(j.jobsAtOnce);
  if (j.source === "workCenter") return n;
  return j.source === "sap" ? `${n} (SAP)` : `${n} (default)`;
}

/** SAP's shift for the table: its times, or why there are none to use. */
function sapShiftCellText(c: SapWorkCenterCapacity | null): string {
  if (c?.shift) return shiftTimeText(c.shift.window);
  return c?.unusableShift ? "Under an hour's work — not used" : "No shift in SAP";
}

/** "8 h 40 min" for SAP's working minutes a day. */
function workMinutesText(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return m === 0 ? `${h} h` : h === 0 ? `${m} min` : `${h} h ${m} min`;
}

/** What at risk judges on, in words: whose hours, and which. */
function hoursUsedText(h: WorkCenterHours): string {
  if (h.source === "sap") return "SAP's shift";
  const shifts = shiftsText(h.shiftsPerDay ?? BUILT_IN_SHIFTS_PER_DAY);
  return h.source === "workCenter" ? `Set here: ${shifts}` : `Default: ${shifts}`;
}

interface SapHoursRow {
  /** Position in the work center list — the table's tie-break key. */
  id: number;
  workCenter: string;
  name: string;
  hours: WorkCenterHours;
  jobs: JobsAtOnceRule;
  shift: SapWorkCenterCapacity | null;
}

/**
 * SAP's shift per work center (Fabric wc_capacity) beside the hours at risk
 * actually uses — so an admin can see which work centers SAP has no shift for,
 * or an odd one (under an hour's work), and set those here. Read-only: SAP's
 * capacity is changed in SAP (CR02).
 */
function SapShiftHoursSection() {
  const capacityQ = useWorkCenterCapacity();
  const settingsQ = useSfbSettings();
  const workCenters = useShopFloorWorkCenters();
  const settings = useMemo(() => settingsQ.data ?? [], [settingsQ.data]);
  const capacity = capacityQ.data ?? null;
  const rows = useMemo<SapHoursRow[]>(
    () =>
      (workCenters.data ?? []).map((w, id) => ({
        id,
        workCenter: w.code,
        name: w.name,
        hours: workCenterHoursFor(settings, capacity, w.code),
        jobs: jobsAtOnceRuleFor(settings, w.code, capacity),
        shift: capacity?.get(w.code) ?? null,
      })),
    [workCenters.data, settings, capacity],
  );
  const columns = useMemo<SortColumn<SapHoursRow>[]>(
    () => [
      { key: "workCenter", label: "Work center", value: (r) => r.workCenter, noFilter: true },
      { key: "name", label: "Name", value: (r) => r.name, noFilter: true },
      {
        key: "sap",
        label: "SAP shift",
        value: (r) => sapShiftCellText(r.shift),
      },
      {
        key: "breaks",
        label: "Breaks",
        kind: "number",
        value: (r) => (r.shift?.shift ? `${Math.round(r.shift.shift.breakMinutes)} min` : ""),
        sortValue: (r) => r.shift?.shift?.breakMinutes ?? null,
        noFilter: true,
      },
      {
        key: "work",
        label: "Working time a day",
        kind: "number",
        value: (r) => (r.shift?.shift ? workMinutesText(r.shift.shift.workMinutesPerDay) : ""),
        sortValue: (r) => r.shift?.shift?.workMinutesPerDay ?? null,
        noFilter: true,
      },
      {
        key: "people",
        label: "People",
        kind: "number",
        value: (r) => (r.shift?.people != null ? String(r.shift.people) : ""),
        sortValue: (r) => r.shift?.people ?? null,
      },
      { key: "used", label: "At risk uses", value: (r) => hoursUsedText(r.hours) },
      {
        key: "jobs",
        label: "Jobs at once",
        kind: "number",
        value: (r) => jobsCellText(r.jobs),
        sortValue: (r) => r.jobs.jobsAtOnce,
      },
    ],
    [],
  );
  const table = useSortableTable({ rows, columns, stableKey: (r) => r.id, initialKey: "workCenter" });
  const withShift = rows.filter((r) => r.shift?.shift).length;

  return (
    <section className="flex flex-col gap-3" data-testid="sap-shift-hours">
      <div>
        <h2 className="font-display text-base font-semibold text-fg">Shift hours from SAP</h2>
        <p className="text-xs text-fg-muted">
          Each work center's shift, breaks and people from its labor capacity in SAP (CR02), refreshed with SAP's
          schedule. At risk uses SAP's shift unless the work center has its own shifts a day above; where SAP has
          none — or one giving under an hour's work a day — it uses the default. Change SAP's hours in SAP.
        </p>
      </div>
      {capacityQ.isError ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't read SAP's shift hours, so at risk uses the plant shift times.{" "}
          <button className="font-semibold underline" onClick={() => void capacityQ.refetch()}>
            Try again
          </button>
        </div>
      ) : capacityQ.isPending || workCenters.isPending ? (
        <LoadingTasks noun="SAP's shift hours" />
      ) : (
        <details className="rounded-lg border border-border bg-surface">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-fg">
            {withShift} of {rows.length} work centers have a shift in SAP — show all
          </summary>
          <div className="scroll-elegant overflow-x-auto border-t border-border">
            <table className="w-full min-w-[900px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-border bg-surface-2 text-left">
                  {columns.map((c) => (
                    <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                  ))}
                </tr>
              </thead>
              <tbody>
                {table.rows.map((r) => (
                  <tr key={r.workCenter} className="border-b border-border last:border-0">
                    <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px] font-semibold">{r.workCenter}</td>
                    <td className="px-3 py-2">{r.name || <span className="text-fg-muted">—</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {r.shift?.shift ? (
                        shiftTimeText(r.shift.shift.window)
                      ) : (
                        <span className="text-fg-muted">{sapShiftCellText(r.shift)}</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {r.shift?.shift ? `${Math.round(r.shift.shift.breakMinutes)} min` : ""}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                      {r.shift?.shift ? workMinutesText(r.shift.shift.workMinutesPerDay) : ""}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">{r.shift?.people ?? ""}</td>
                    <td className="whitespace-nowrap px-3 py-2">{hoursUsedText(r.hours)}</td>
                    <td className="whitespace-nowrap px-3 py-2 tabular-nums">{jobsCellText(r.jobs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

interface EditorState {
  /** The row being edited; null = adding (a work center, or a missing default). */
  row: WorkCenterCleanupSetting | null;
  /** Editing the default — which may not have a row yet. */
  isDefault: boolean;
}

function CleanupSettingsSection() {
  const settingsQ = useSfbSettings();
  const workCenters = useShopFloorWorkCenters();
  const capacity = useWorkCenterCapacity().data ?? null;
  const remove = useRemoveSfbSetting();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editingTimes, setEditingTimes] = useState(false);
  const settings = useMemo(() => settingsQ.data ?? [], [settingsQ.data]);
  const def = defaultSettingRow(settings);
  const defaultRule = cleanupRuleFor(settings, "");
  const defaultShifts = shiftsRuleFor(settings, "");
  const defaultJobs = jobsAtOnceRuleFor(settings, "");
  // Before scripts/create-shop-floor-lists.ps1 adds the columns (real mode only).
  const shiftsMissing = sfbShiftsColumnAvailable() === false;
  const jobsMissing = sfbJobsAtOnceColumnAvailable() === false;
  const timesMissing = sfbShiftTimesColumnAvailable() === false;
  const plantTimes = plantShiftTimes(settings);
  const nameOf = useMemo(() => {
    const m = new Map((workCenters.data ?? []).map((w) => [w.code, w.name]));
    return (code: string) => m.get(code) ?? "";
  }, [workCenters.data]);
  const rows = useMemo(() => settings.filter((s) => !isDefaultSetting(s)), [settings]);

  const columns = useMemo<SortColumn<WorkCenterCleanupSetting>[]>(
    () => [
      { key: "workCenter", label: "Work center", value: (s) => s.workCenter, noFilter: true },
      { key: "name", label: "Name", value: (s) => nameOf(s.workCenter) },
      { key: "cleanup", label: "Close automatically", value: (s) => (s.cleanupOn ? "Yes" : "No") },
      {
        key: "hours",
        label: "After",
        kind: "number",
        value: (s) => hoursText(cleanupRuleFor(settings, s.workCenter).closeAfterHours),
        sortValue: (s) => cleanupRuleFor(settings, s.workCenter).closeAfterHours,
        noFilter: true,
      },
      {
        key: "shifts",
        label: "Shifts",
        value: (s) => hoursCellText(workCenterHoursFor(settings, capacity, s.workCenter)),
      },
      {
        key: "jobs",
        label: "Jobs at once",
        kind: "number",
        value: (s) => jobsCellText(jobsAtOnceRuleFor(settings, s.workCenter, capacity)),
        sortValue: (s) => jobsAtOnceRuleFor(settings, s.workCenter, capacity).jobsAtOnce,
      },
      { key: "note", label: "Note", value: (s) => s.note, noFilter: true },
    ],
    [nameOf, settings, capacity],
  );
  const table = useSortableTable({ rows, columns, stableKey: (s) => s.id, initialKey: "workCenter" });

  if (!SFB_SETTINGS_AVAILABLE) {
    return (
      <section className="rounded-lg border border-ajax-yellow/40 bg-ajax-yellow/10 p-4 text-sm text-fg">
        <h2 className="font-display text-base font-semibold">Work center settings</h2>
        <p className="mt-1 text-fg-muted">
          SFB Work Center Settings isn't set up yet (VITE_SP_SFB_SETTINGS_LIST_ID), so the boards close nothing
          automatically and every work center counts as running {shiftsText(BUILT_IN_SHIFTS_PER_DAY)}. They still mark a job open longer than {DEFAULT_CLOSE_AFTER_HOURS} hours in amber, and you
          can release a job below. Run scripts/create-shop-floor-lists.ps1 to create the list.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-base font-semibold text-fg">Work center settings</h2>
        <p className="text-xs text-fg-muted">
          Jobs left running: a job open longer than its work center's limit is closed by the boards and goes back in
          the queue, which frees the operator's badge. Where closing is off, the job turns amber on the board and stays
          until it's finished or released. Changes reach the boards within five minutes.
        </p>
        <p className="mt-1 text-xs text-fg-muted">
          Shifts: with SAP's factory calendar they give the working time left before an order is due, which the boards
          use to flag jobs at risk. A work center uses its own shifts a day here if it has one (1 to 3, at the plant's
          shift times), else SAP's shift for it, breaks taken off, else the default below.
        </p>
        <p className="mt-1 text-xs text-fg-muted">
          Jobs at once: how many jobs the work center works on side by side — 1 for a machine, 5 for a bench area with
          five technicians; SAP's number of people is used where it isn't set here. One job is always one person, so
          this doesn't make a job faster; it sets how quickly the queue in front of a job clears, which also counts
          towards at risk.
        </p>
        {shiftsMissing && (
          <p role="status" className="mt-1 text-xs font-medium text-fg">
            Shifts per day isn't on the SharePoint list yet, so every work center counts as running{" "}
            {shiftsText(BUILT_IN_SHIFTS_PER_DAY)}. Run scripts/create-shop-floor-lists.ps1 to add it.
          </p>
        )}
        {jobsMissing && (
          <p role="status" className="mt-1 text-xs font-medium text-fg">
            Jobs at once isn't on the SharePoint list yet, so every work center counts as running{" "}
            {jobsAtOnceText(BUILT_IN_JOBS_AT_ONCE)}. Run scripts/create-shop-floor-lists.ps1 to add it.
          </p>
        )}
      </div>

      {settingsQ.isError ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't read the settings: {settingsQ.error instanceof Error ? settingsQ.error.message : "unknown error"}.{" "}
          <button className="font-semibold underline" onClick={() => void settingsQ.refetch()}>
            Try again
          </button>
        </div>
      ) : settingsQ.isPending ? (
        <LoadingTasks noun="the shop floor settings" />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-surface p-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-fg">Every other work center</div>
              <div className="text-xs text-fg-muted">
                {cleanupRuleText(defaultRule)}
                {!def && " — no default row in the list, so the built-in default applies"}
              </div>
              <div className="text-xs text-fg-muted">
                {shiftsText(defaultShifts.shiftsPerDay)}
                {defaultShifts.source === "builtIn" && " (not set yet — assumed)"} where SAP has no shift for the work
                center
              </div>
              <div className="text-xs text-fg-muted">
                {jobsAtOnceText(defaultJobs.jobsAtOnce)}
                {defaultJobs.source === "builtIn" && " (not set yet — assumed)"} where SAP has no number of people
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEditor({ row: def, isDefault: true })}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
            >
              <Pencil className="h-3.5 w-3.5" /> Change default
            </button>
          </div>

          <div
            data-testid="shift-times"
            className="flex flex-wrap items-start gap-3 rounded-lg border border-border bg-surface p-4"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-fg">Shift times</div>
              <p className="text-xs text-fg-muted">
                Every work center, plant-wide. One running 2 shifts works shifts 1 and 2; time two shifts overlap counts
                once.
              </p>
              <ul className="mt-1 flex flex-col gap-0.5 text-xs text-fg">
                {plantTimes.times.map((t, i) => (
                  <li key={i}>
                    <span className="font-medium">Shift {i + 1}:</span> {shiftTimeText(t)}
                    {plantTimes.source[i] === "builtIn" && <span className="text-fg-muted"> (not set yet — assumed)</span>}
                  </li>
                ))}
              </ul>
              {timesMissing && (
                <p role="status" className="mt-1 text-xs font-medium text-fg">
                  Shift times aren't on the SharePoint list yet, so these are assumed. Run
                  scripts/create-shop-floor-lists.ps1 to add them.
                </p>
              )}
            </div>
            {!timesMissing && (
              <button
                type="button"
                onClick={() => setEditingTimes(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
              >
                <Pencil className="h-3.5 w-3.5" /> Change shift times
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-fg">Work centers that differ</h3>
            <button
              type="button"
              onClick={() => setEditor({ row: null, isDefault: false })}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:bg-accent/90"
            >
              <Plus className="h-4 w-4" /> Add work center
            </button>
          </div>
          {rows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-fg-muted">
              Every work center follows the default.
            </div>
          ) : (
            <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
              <table className="w-full min-w-[900px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2 text-left">
                    {columns.map((c) => (
                      <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                    ))}
                    <th className="px-3 py-2" aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((s) => {
                    const rule = cleanupRuleFor(settings, s.workCenter);
                    const shifts = workCenterHoursFor(settings, capacity, s.workCenter);
                    const jobs = jobsAtOnceRuleFor(settings, s.workCenter, capacity);
                    return (
                      <tr key={s.id} className="border-b border-border last:border-0">
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px] font-semibold">{s.workCenter}</td>
                        <td className="px-3 py-2">{nameOf(s.workCenter) || <span className="text-fg-muted">—</span>}</td>
                        <td className="px-3 py-2">{s.cleanupOn ? "Yes" : "No"}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {hoursText(rule.closeAfterHours)}
                          {s.closeAfterHours === null && <span className="text-fg-muted"> (default)</span>}
                        </td>
                        <td className="px-3 py-2 tabular-nums">
                          {shifts.source === "sap" ? (
                            <span className="text-fg-muted">{workCenterHoursText(shifts)}</span>
                          ) : (
                            <>
                              {shifts.shiftsPerDay}
                              {shifts.source !== "workCenter" && <span className="text-fg-muted"> (default)</span>}
                            </>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {jobs.jobsAtOnce}
                          {jobs.source === "sap" ? (
                            <span className="text-fg-muted"> (SAP)</span>
                          ) : (
                            jobs.source !== "workCenter" && <span className="text-fg-muted"> (default)</span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-fg-muted">{s.note}</td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setEditor({ row: s, isDefault: false })}
                            aria-label={`Edit ${s.workCenter}`}
                            className="rounded p-1 text-fg-muted hover:bg-surface-2 hover:text-fg"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={remove.isPending}
                            onClick={() =>
                              remove.mutate(s.id, {
                                onSuccess: () =>
                                  pushToast({ message: `${s.workCenter} follows the default again` }),
                                onError: (err) =>
                                  pushToast({ message: err instanceof Error ? err.message : String(err), variant: "error" }),
                              })
                            }
                            aria-label={`Use the default for ${s.workCenter}`}
                            title="Use the default"
                            className="rounded p-1 text-fg-muted hover:bg-surface-2 hover:text-cooper-red"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {editor && (
        <SettingEditor
          row={editor.row}
          isDefault={editor.isDefault}
          settings={settings}
          capacity={capacity}
          shiftsMissing={shiftsMissing}
          jobsMissing={jobsMissing}
          workCenterOptions={(workCenters.data ?? []).map((w) => ({ value: w.code, label: `${w.code} · ${w.name}` }))}
          onClose={() => setEditor(null)}
        />
      )}
      {editingTimes && (
        <ShiftTimesEditor
          settings={settings}
          times={plantTimes.times}
          onClose={() => setEditingTimes(false)}
        />
      )}
    </section>
  );
}

/**
 * The plant's three shift times, saved on the DEFAULT row (created with the
 * built-in close rule if there isn't one). Native time boxes: a time has no
 * half-typed state worth guarding the way a date does.
 */
function ShiftTimesEditor({
  settings,
  times,
  onClose,
}: {
  settings: WorkCenterCleanupSetting[];
  times: ShiftTime[];
  onClose: () => void;
}) {
  const save = useSaveSfbSetting();
  const def = defaultSettingRow(settings);
  const defaultRule = cleanupRuleFor(settings, "");
  const [draft, setDraft] = useState(() => times.map((t) => ({ start: clockValue(t.start), end: clockValue(t.end) })));
  const [tried, setTried] = useState(false);
  const problems = draft.map((d) => shiftTimeProblem(d.start, d.end));
  const problemAt = problems.findIndex((p) => p !== null);

  function set(i: number, key: "start" | "end", value: string) {
    setDraft((d) => d.map((row, j) => (j === i ? { ...row, [key]: value } : row)));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problemAt >= 0) return;
    const shiftTimes = serializeShiftTimes(draft.map((d) => ({ start: parseClock(d.start)!, end: parseClock(d.end)! })));
    save.mutate(
      {
        id: def?.id,
        workCenter: DEFAULT_SETTING_KEY,
        cleanupOn: def ? def.cleanupOn : defaultRule.cleanupOn,
        closeAfterHours: def ? def.closeAfterHours : defaultRule.closeAfterHours,
        shiftTimes,
        note: def?.note ?? "",
      },
      {
        onSuccess: () => {
          pushToast({ message: "Shift times saved" });
          onClose();
        },
        onError: (err) => pushToast({ message: err instanceof Error ? err.message : String(err), variant: "error" }),
      },
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[12vh]">
      <form
        role="dialog"
        aria-modal="true"
        aria-label="Shift times"
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-fg">Shift times</h2>
          <p className="text-xs text-fg-muted">
            Plant time. A shift that ends before it starts runs past midnight.
          </p>
        </div>
        {draft.map((d, i) => (
          <fieldset key={i} className="flex flex-col gap-1">
            <legend className="text-xs font-medium text-fg-muted">Shift {i + 1}</legend>
            <div className="flex items-center gap-2">
              <input
                type="time"
                className="input w-32!"
                aria-label={`Shift ${i + 1} starts`}
                value={d.start}
                onChange={(e) => set(i, "start", e.target.value)}
              />
              <span className="text-xs text-fg-muted">to</span>
              <input
                type="time"
                className="input w-32!"
                aria-label={`Shift ${i + 1} ends`}
                value={d.end}
                onChange={(e) => set(i, "end", e.target.value)}
              />
            </div>
            {tried && problems[i] && <span className="text-[11px] font-medium text-cooper-red">{problems[i]}</span>}
          </fieldset>
        ))}
        {tried && problemAt >= 0 && (
          <p role="alert" className="text-xs font-medium text-cooper-red">
            Shift {problemAt + 1}: {problems[problemAt]}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:bg-accent/90 disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Add a work center, or change one (or the default). Blank hours on a work
 * center row means "the default's hours"; the default itself needs a number.
 * Shifts a day the same: a work center row may follow the default; the
 * default row says 1, 2 or 3.
 */
function SettingEditor({
  row,
  isDefault: editingDefault,
  settings,
  capacity,
  shiftsMissing,
  jobsMissing,
  workCenterOptions,
  onClose,
}: {
  row: WorkCenterCleanupSetting | null;
  isDefault: boolean;
  settings: WorkCenterCleanupSetting[];
  capacity: SapCapacity | null;
  shiftsMissing: boolean;
  jobsMissing: boolean;
  workCenterOptions: { value: string; label: string }[];
  onClose: () => void;
}) {
  const save = useSaveSfbSetting();
  const defaultHours = cleanupRuleFor(settings, "").closeAfterHours;
  const [workCenter, setWorkCenter] = useState<string | null>(row?.workCenter ?? null);
  const [cleanupOn, setCleanupOn] = useState(row ? row.cleanupOn : true);
  const [hours, setHours] = useState(row?.closeAfterHours != null ? String(row.closeAfterHours) : editingDefault ? String(defaultHours) : "");
  const [note, setNote] = useState(row?.note ?? "");
  const defaultShifts = shiftsRuleFor(settings, "").shiftsPerDay;
  // "" = follow the default (work center rows only). The default row always says.
  const [shifts, setShifts] = useState(
    row?.shiftsPerDay != null && SHIFTS_PER_DAY_OPTIONS.includes(row.shiftsPerDay as 1 | 2 | 3)
      ? String(row.shiftsPerDay)
      : editingDefault
        ? String(defaultShifts)
        : "",
  );
  const defaultJobs = jobsAtOnceRuleFor(settings, "").jobsAtOnce;
  // "" = follow the default (work center rows only). The default row always says.
  const [jobs, setJobs] = useState(
    row?.jobsAtOnce != null ? String(row.jobsAtOnce) : editingDefault ? String(defaultJobs) : "",
  );
  const [tried, setTried] = useState(false);
  // What a blank follows for THIS work center: SAP's value where it has one, else the default.
  const sap = !editingDefault && workCenter ? (capacity?.get(workCenter) ?? null) : null;
  const inheritedShifts = sap?.shift ? `SAP (${shiftTimeText(sap.shift.window)})` : `Default (${defaultShifts})`;
  const inheritedJobs = sap?.people != null ? { n: sap.people, from: "SAP" } : { n: defaultJobs, from: "default" };

  const taken = new Set(settings.filter((s) => s.id !== row?.id).map((s) => s.workCenter));
  const options = workCenterOptions.filter((o) => !taken.has(o.value));
  const hoursProblem = closeAfterHoursProblem(hours, { allowBlank: !editingDefault });
  const wcProblem = !editingDefault && !workCenter ? "Pick a work center" : null;
  const jobsProblem = jobsMissing ? null : jobsAtOnceProblem(jobs, { allowBlank: !editingDefault });
  const problem = hoursProblem ?? jobsProblem ?? wcProblem;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    save.mutate(
      {
        id: row?.id,
        workCenter: editingDefault ? DEFAULT_SETTING_KEY : (workCenter ?? ""),
        cleanupOn,
        closeAfterHours: hours.trim() ? Number(hours.trim()) : null,
        // Left out when the list hasn't the column: the rest of the row still saves.
        ...(shiftsMissing ? {} : { shiftsPerDay: shifts ? Number(shifts) : null }),
        ...(jobsMissing ? {} : { jobsAtOnce: jobs.trim() ? Number(jobs.trim()) : null }),
        note,
      },
      {
        onSuccess: () => {
          pushToast({ message: editingDefault ? "Default saved" : `${workCenter} saved` });
          onClose();
        },
        onError: (err) => pushToast({ message: err instanceof Error ? err.message : String(err), variant: "error" }),
      },
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[12vh]">
      <form
        role="dialog"
        aria-modal="true"
        aria-label={editingDefault ? "Default for every other work center" : row ? `Edit ${row.workCenter}` : "Add work center"}
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        className="flex w-full max-w-md flex-col gap-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <h2 className="font-display text-base font-semibold text-fg">
          {editingDefault ? "Every other work center" : row ? `Work center ${row.workCenter}` : "Add a work center"}
        </h2>
        {!editingDefault && !row && (
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-fg-muted">Work center</span>
            <SingleSelect
              options={options}
              selected={workCenter}
              onChange={setWorkCenter}
              allLabel="Pick a work center"
              searchPlaceholder="Search work centers…"
              ariaLabel="Work center"
            />
          </div>
        )}
        {/* ChoicePills names its group for screen readers only; the caption is for everyone. */}
        <div className="flex flex-col gap-1">
          <span aria-hidden className="text-xs font-medium text-fg-muted">
            Close jobs left running automatically
          </span>
          <ChoicePills
            label="Close jobs left running automatically"
            name="sfb-cleanup-on"
            options={["Yes", "No"]}
            value={cleanupOn ? "Yes" : "No"}
            onChange={(v) => setCleanupOn(v === "Yes")}
          />
        </div>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-fg-muted">
            {cleanupOn ? "Close after (hours)" : "Turn amber after (hours)"}
          </span>
          <input
            className="input w-32!"
            inputMode="numeric"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder={editingDefault ? "" : `${defaultHours} (default)`}
          />
          <span className="text-[11px] text-fg-muted">
            {editingDefault ? "Whole hours, 1 to 720." : `Leave blank to use the default (${hoursText(defaultHours)}).`}
          </span>
        </label>
        {shiftsMissing ? (
          <p className="text-[11px] text-fg-muted">
            Shifts a day can be set once scripts/create-shop-floor-lists.ps1 has added it to the list.
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            <span aria-hidden className="text-xs font-medium text-fg-muted">
              Shifts a day
            </span>
            <ChoicePills
              label="Shifts a day"
              name="sfb-shifts-per-day"
              options={SHIFTS_PER_DAY_OPTIONS.map((n) => String(n))}
              value={shifts}
              onChange={setShifts}
              allowUnset={!editingDefault}
              unsetLabel={inheritedShifts}
            />
            <span className="text-[11px] text-fg-muted">
              {editingDefault
                ? "At the plant's shift times. Used where a work center has no shifts of its own here and no shift in SAP."
                : "At the plant's shift times. Not set follows SAP's shift for this work center, or the default."}
            </span>
          </div>
        )}
        {jobsMissing ? (
          <p className="text-[11px] text-fg-muted">
            Jobs at once can be set once scripts/create-shop-floor-lists.ps1 has added it to the list.
          </p>
        ) : (
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-fg-muted">Jobs at once</span>
            <input
              className="input w-32!"
              inputMode="numeric"
              value={jobs}
              onChange={(e) => setJobs(e.target.value)}
              placeholder={editingDefault ? "" : `${inheritedJobs.n} (${inheritedJobs.from})`}
            />
            <span className="text-[11px] text-fg-muted">
              How many jobs run side by side: 1 for a machine, the number of technicians for a bench area. Whole
              number, 1 to {MAX_JOBS_AT_ONCE}
              {editingDefault
                ? ". Used where SAP has no number of people."
                : `; leave blank to use ${inheritedJobs.from === "SAP" ? "SAP's" : "the default"} (${inheritedJobs.n}).`}
            </span>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-fg-muted">Note (optional)</span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why it differs" />
        </label>
        {tried && problem && (
          <p role="alert" className="text-xs font-medium text-cooper-red">
            {problem}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:bg-accent/90 disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 2. Areas — groups of work centers and their supervisors
// ---------------------------------------------------------------------------

function AreasSection() {
  const areasQ = useSfbAreas();
  const workCenters = useShopFloorWorkCenters();
  const remove = useRemoveSfbArea();
  const [editing, setEditing] = useState<ShopFloorArea | "new" | null>(null);
  const [removing, setRemoving] = useState<ShopFloorArea | null>(null);
  const areas = useMemo(() => areasQ.data ?? [], [areasQ.data]);
  const known = useMemo(() => new Set((workCenters.data ?? []).map((w) => w.code)), [workCenters.data]);
  const unassigned = useMemo(() => {
    const assigned = workCentersOf(areas);
    return (workCenters.data ?? []).filter((w) => !assigned.has(w.code));
  }, [areas, workCenters.data]);

  const columns = useMemo<SortColumn<ShopFloorArea>[]>(
    () => [
      {
        key: "order",
        label: "Order",
        kind: "number",
        value: (a) => (a.sortOrder === null ? "" : String(a.sortOrder)),
        sortValue: (a) => a.sortOrder,
        noFilter: true,
      },
      { key: "name", label: "Area", value: (a) => a.name, noFilter: true },
      {
        key: "workCenters",
        label: "Work centers",
        kind: "number",
        value: (a) => String(a.workCenters.length),
        sortValue: (a) => a.workCenters.length,
        noFilter: true,
      },
      {
        key: "supervisors",
        label: "Supervisors",
        value: (a) => a.supervisors.map((p) => p.displayName || p.email).join(", "),
      },
      { key: "buildRequests", label: "Build requests", value: (a) => (a.buildRequests ? "Yes" : "") },
    ],
    [],
  );
  const table = useSortableTable({ rows: areas, columns, stableKey: (a) => a.id, initialKey: "order" });

  if (!SFB_AREAS_AVAILABLE) {
    return (
      <section className="rounded-lg border border-ajax-yellow/40 bg-ajax-yellow/10 p-4 text-sm text-fg">
        <h2 className="font-display text-base font-semibold">Areas</h2>
        <p className="mt-1 text-fg-muted">
          SFB Areas isn't set up yet (VITE_SP_SFB_AREAS_LIST_ID), so the overview shows the whole plant to everyone
          and only ARC admins can release a job. Run scripts/create-shop-floor-lists.ps1 to create the list.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-display text-base font-semibold text-fg">Areas</h2>
          <p className="text-xs text-fg-muted">
            Groups of work centers and the supervisors who look after them. A supervisor's overview opens on their
            areas, and they can release a job left running in one. A work center can be in more than one area. Tick
            Build requests on an area and its supervisors (the Manufacturing Engineer) can open the build-request
            page, as can ARC admins; nobody else.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing("new")}
          className="inline-flex items-center gap-1.5 rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:bg-accent/90"
        >
          <Plus className="h-4 w-4" /> Add area
        </button>
      </div>

      {areasQ.isError ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't read the areas: {areasQ.error instanceof Error ? areasQ.error.message : "unknown error"}.{" "}
          <button className="font-semibold underline" onClick={() => void areasQ.refetch()}>
            Try again
          </button>
        </div>
      ) : areasQ.isPending ? (
        <LoadingTasks noun="the areas" />
      ) : areas.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-fg-muted">
          No areas yet — everyone sees the whole plant.
        </div>
      ) : (
        <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-left">
                {columns.map((c) => (
                  <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                ))}
                <th className="px-3 py-2" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {table.rows.map((a) => {
                const unknown = a.workCenters.filter((c) => known.size > 0 && !known.has(c));
                return (
                  <tr key={a.id} className="border-b border-border align-top last:border-0">
                    <td className="px-3 py-2 tabular-nums text-fg-muted">{a.sortOrder ?? "—"}</td>
                    <td className="px-3 py-2 font-semibold text-fg">{a.name}</td>
                    <td className="px-3 py-2">
                      <span className="font-mono text-[12px]">
                        {a.workCenters.length > 0 ? a.workCenters.join(", ") : <span className="font-sans text-fg-muted">None</span>}
                      </span>
                      {unknown.length > 0 && (
                        <span className="block text-[11px] text-cooper-red">
                          Not in SAP's list: {unknown.join(", ")}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {a.supervisors.length > 0 ? (
                        a.supervisors.map((p) => p.displayName || p.email).join(", ")
                      ) : (
                        <span className="text-fg-muted">Nobody yet</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[12px]">{a.buildRequests ? "Yes" : <span className="text-fg-muted">—</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => setEditing(a)}
                        aria-label={`Edit ${a.name}`}
                        className="rounded p-1 text-fg-muted hover:bg-surface-2 hover:text-fg"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={remove.isPending}
                        onClick={() => setRemoving(a)}
                        aria-label={`Remove ${a.name}`}
                        className="rounded p-1 text-fg-muted hover:bg-surface-2 hover:text-cooper-red"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {areas.length > 0 && unassigned.length > 0 && (
        <p className="text-[11px] text-fg-muted">
          {unassigned.length.toLocaleString()} work center{unassigned.length === 1 ? " is" : "s are"} in no area —
          they show under "Work centers in no area" on the overview.
        </p>
      )}

      {editing && (
        <AreaEditor
          area={editing === "new" ? null : editing}
          areas={areas}
          workCenterOptions={(workCenters.data ?? []).map((w) => ({ value: w.code, label: `${w.code} · ${w.name}` }))}
          onClose={() => setEditing(null)}
        />
      )}
      {removing && (
        <RichTextWarningDialog
          title={`Remove the ${removing.name} area?`}
          detail={`Its ${removing.workCenters.length} work center${removing.workCenters.length === 1 ? "" : "s"} stay as they are in SAP.`}
          notifyNote="Its supervisors' overview stops opening on it, and they can no longer release jobs there unless another of their areas has the work center."
          trailing=""
          confirmLabel="Remove"
          cancelLabel="Keep it"
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const area = removing;
            setRemoving(null);
            remove.mutate(area.id, {
              onSuccess: () => pushToast({ message: `Removed ${area.name}` }),
              onError: (err) => pushToast({ message: err instanceof Error ? err.message : String(err), variant: "error" }),
            });
          }}
        />
      )}
    </section>
  );
}

/** Add or change an area. People are PICKED from the directory, never typed. */
function AreaEditor({
  area,
  areas,
  workCenterOptions,
  onClose,
}: {
  area: ShopFloorArea | null;
  areas: ShopFloorArea[];
  workCenterOptions: { value: string; label: string }[];
  onClose: () => void;
}) {
  const save = useSaveSfbArea();
  const directory = useDirectoryPeople();
  const me = useCurrentUser();
  const people = useMemo(() => mergePeople(directory, [me]), [directory, me]);
  const [draft, setDraft] = useState<AreaDraft>({
    name: area?.name ?? "",
    workCenters: area?.workCenters ?? [],
    supervisors: area?.supervisors ?? [],
    sortOrder: area?.sortOrder != null ? String(area.sortOrder) : "",
    buildRequests: area?.buildRequests ?? false,
  });
  const [tried, setTried] = useState(false);
  // A stored code SAP no longer lists stays pickable, so a save can't drop it unseen.
  const options = useMemo(() => {
    const listed = new Set(workCenterOptions.map((o) => o.value));
    const extra = draft.workCenters
      .filter((c) => !listed.has(c))
      .map((c) => ({ value: c, label: `${c} · not in SAP's list` }));
    return [...workCenterOptions, ...extra];
  }, [workCenterOptions, draft.workCenters]);
  const problem = areaDraftProblem(
    draft,
    areas.filter((a) => a.id !== area?.id),
  );

  function toggleSupervisor(p: Person) {
    const key = personKey(p);
    setDraft((d) => ({
      ...d,
      supervisors: d.supervisors.some((x) => personKey(x) === key)
        ? d.supervisors.filter((x) => personKey(x) !== key)
        : [...d.supervisors, p],
    }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (problem) return;
    save.mutate(
      {
        id: area?.id,
        name: draft.name,
        workCenters: draft.workCenters,
        supervisors: draft.supervisors,
        sortOrder: draft.sortOrder.trim() ? Number(draft.sortOrder.trim()) : null,
        buildRequests: draft.buildRequests ?? false,
      },
      {
        onSuccess: (saved) => {
          pushToast({ message: `${saved.name} saved` });
          onClose();
        },
        onError: (err) => pushToast({ message: err instanceof Error ? err.message : String(err), variant: "error" }),
      },
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-[10vh]">
      <form
        role="dialog"
        aria-modal="true"
        aria-label={area ? `Edit ${area.name}` : "Add area"}
        onSubmit={submit}
        onKeyDown={(e) => {
          if (e.key === "Escape") onClose();
        }}
        className="flex w-full max-w-lg flex-col gap-4 rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <h2 className="font-display text-base font-semibold text-fg">{area ? `Area ${area.name}` : "Add an area"}</h2>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-fg-muted">Name</span>
          <input
            className="input"
            value={draft.name}
            onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
            placeholder="e.g. Electronics"
            autoFocus
          />
        </label>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-fg-muted">Work centers</span>
          <MultiSelect
            variant="chips"
            options={options}
            selected={draft.workCenters}
            onChange={(next) => setDraft((d) => ({ ...d, workCenters: next }))}
            allLabel="Pick work centers"
            searchPlaceholder="Search work centers…"
          />
          <span className="text-[11px] text-fg-muted">
            A work center can be in more than one area.{draft.buildRequests && " Optional on a build-request area."}
          </span>
        </div>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-medium text-fg-muted">Supervisors</span>
          <PersonMultiField
            value={draft.supervisors}
            allPeople={people}
            onToggle={toggleSupervisor}
            emptyLabel="Nobody yet — add someone"
            searchPlaceholder="Add a supervisor…"
          />
          <span className="text-[11px] text-fg-muted">
            Their overview opens on this area, and they can release a job left running in it.
          </span>
        </div>
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={draft.buildRequests ?? false}
            onChange={(e) => setDraft((d) => ({ ...d, buildRequests: e.target.checked }))}
          />
          <span className="flex flex-col">
            <span className="text-sm font-medium text-fg">Build requests</span>
            <span className="text-[11px] text-fg-muted">
              Its supervisors (the Manufacturing Engineer) can open the build-request page. ARC admins always can;
              nobody else.
            </span>
          </span>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium text-fg-muted">Order on the picker (optional)</span>
          <input
            className="input w-24!"
            inputMode="numeric"
            value={draft.sortOrder}
            onChange={(e) => setDraft((d) => ({ ...d, sortOrder: e.target.value }))}
          />
        </label>
        {tried && problem && (
          <p role="alert" className="text-xs font-medium text-cooper-red">
            {problem}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={save.isPending}
            className="rounded-md bg-accent px-3 py-1.5 text-sm font-semibold text-white hover:bg-accent/90 disabled:opacity-60"
          >
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 3. Open jobs + release
// ---------------------------------------------------------------------------

/**
 * Every open job (scope null — an ARC admin), or only those on the work
 * centers given (a supervisor's areas). Release is offered where the signed-in
 * person may release THAT job; the hook asks again.
 */
function OpenJobsSection({ areas, scope }: { areas: ShopFloorArea[]; scope: Set<string> | null }) {
  const now = usePlantClock(60_000);
  const access = useShopFloorPageAccess();
  const claimsQ = useOpenSfbClaims();
  const settingsQ = useSfbSettings();
  const workCenters = useShopFloorWorkCenters();
  const release = useReleaseSfbClaim();
  const [confirming, setConfirming] = useState<SfbClaim | null>(null);
  const settings = useMemo(() => settingsQ.data ?? [], [settingsQ.data]);
  const nameOf = useMemo(() => {
    const m = new Map((workCenters.data ?? []).map((w) => [w.code, w.name]));
    return (code: string) => m.get(code) ?? "";
  }, [workCenters.data]);
  const claims = useMemo(
    () => (claimsQ.data ?? []).filter((c) => !scope || scope.has(c.workCenter)),
    [claimsQ.data, scope],
  );
  const showArea = areas.length > 0;

  const columns = useMemo<SortColumn<SfbClaim>[]>(
    () => [
      { key: "operator", label: "Operator", value: (c) => c.employeeName },
      { key: "workCenter", label: "Work center", value: (c) => c.workCenter },
      ...(showArea
        ? [{ key: "area", label: "Area", value: (c: SfbClaim) => areaNamesFor(c.workCenter, areas).join(", ") }]
        : []),
      { key: "job", label: "Order · Op", value: (c) => `${c.orderNo} · ${c.operation}`, noFilter: true },
      {
        key: "open",
        label: "Open for",
        kind: "number",
        value: (c) => {
          const h = claimOpenHours(c, now);
          return h === null ? "" : hoursText(h);
        },
        sortValue: (c) => claimOpenHours(c, now),
        noFilter: true,
      },
      {
        key: "rule",
        label: "Limit",
        value: (c) => cleanupRuleText(cleanupRuleFor(settings, c.workCenter)),
      },
    ],
    [now, settings, showArea, areas],
  );
  const table = useSortableTable({
    rows: claims,
    columns,
    stableKey: (c) => c.id,
    initialKey: "open",
    initialDirection: "desc",
  });

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-base font-semibold text-fg">Open jobs</h2>
        <p className="text-xs text-fg-muted">
          Every job started at a board and not yet finished. Releasing one puts it back in the queue and frees the
          operator's badge; the record is kept, marked released by you.
        </p>
      </div>
      {!SFB_CLAIMS_AVAILABLE ? (
        <div className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-fg-muted">
          Starting jobs from the boards isn't set up yet (VITE_SP_SFB_CLAIMS_LIST_ID).
        </div>
      ) : claimsQ.isError ? (
        <div className="rounded-lg border border-cooper-red/40 bg-cooper-red/10 p-3 text-xs text-fg">
          Couldn't read the open jobs: {claimsQ.error instanceof Error ? claimsQ.error.message : "unknown error"}.{" "}
          <button className="font-semibold underline" onClick={() => void claimsQ.refetch()}>
            Try again
          </button>
        </div>
      ) : claimsQ.isPending ? (
        <LoadingTasks noun="the open jobs" />
      ) : claims.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border py-8 text-center text-sm text-fg-muted">
          {scope
            ? "Nobody has a job open at a board in your areas right now."
            : "Nobody has a job open at a board right now."}
        </div>
      ) : (
        <div className="scroll-elegant overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2 text-left">
                {columns.map((c) => (
                  <SortableHeader key={c.key} label={c.label} {...table.headerProps(c.key)} />
                ))}
                <th className="px-3 py-2" aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {table.rows.map((c) => {
                const rule = cleanupRuleFor(settings, c.workCenter);
                const over = isClaimOverLimit(c, rule, now);
                const h = claimOpenHours(c, now);
                return (
                  <tr key={c.id} className={cn("border-b border-border last:border-0", over && "bg-ajax-yellow/10")}>
                    <td className="px-3 py-2">
                      <span className="font-medium text-fg">{c.employeeName || "—"}</span>
                      <span className="block font-mono text-[11px] text-fg-muted">{c.badgeId}</span>
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        to={`/operations/shop-floor/${encodeURIComponent(c.workCenter)}`}
                        className="font-mono text-[12px] font-semibold text-fg hover:underline"
                      >
                        {c.workCenter}
                      </Link>
                      <span className="block text-[11px] text-fg-muted">{nameOf(c.workCenter)}</span>
                    </td>
                    {showArea && (
                      <td className="px-3 py-2 text-[12px]">
                        {areaNamesFor(c.workCenter, areas).join(", ") || <span className="text-fg-muted">—</span>}
                      </td>
                    )}
                    <td className="whitespace-nowrap px-3 py-2">
                      {c.orderNo} · {c.operation}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      {h === null ? (
                        "—"
                      ) : over ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-ajax-yellow/60 bg-ajax-yellow/15 px-2 py-0.5 text-[12px] font-semibold text-fg">
                          <span className="h-2 w-2 rounded-full bg-ajax-yellow" />
                          {hoursText(h)}
                        </span>
                      ) : (
                        <span className="tabular-nums">{hoursText(h)}</span>
                      )}
                      {c.startedAt && (
                        <span className="block text-[11px] text-fg-muted">since {formatPlantWhen(c.startedAt, now)}</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-[12px] text-fg-muted">{cleanupRuleText(rule)}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      {canReleaseClaim(c, access) ? (
                        <button
                          type="button"
                          onClick={() => setConfirming(c)}
                          disabled={release.isPending}
                          className="rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-fg hover:bg-surface-2 disabled:opacity-60"
                        >
                          Release
                        </button>
                      ) : (
                        <span className="text-[11px] text-fg-muted">Not your area</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {confirming && (
        <RichTextWarningDialog
          title={`Release Order ${confirming.orderNo} · Op ${confirming.operation}?`}
          detail={`${confirming.employeeName || "The operator"} started it${
            confirming.startedAt ? ` ${hoursText(claimOpenHours(confirming, now) ?? 0)} ago` : ""
          } at work center ${confirming.workCenter}.`}
          notifyNote="Releasing puts the job back in the queue and frees their badge. The record is kept, marked released by you."
          trailing=""
          confirmLabel="Release"
          cancelLabel="Keep it"
          onCancel={() => setConfirming(null)}
          onConfirm={() => {
            const claim = confirming;
            setConfirming(null);
            release.mutate(claim, {
              onSuccess: () => pushToast({ message: `Released Order ${claim.orderNo} · Op ${claim.operation}` }),
              onError: (err) => pushToast({ message: err instanceof Error ? err.message : String(err), variant: "error" }),
            });
          }}
        />
      )}
    </section>
  );
}

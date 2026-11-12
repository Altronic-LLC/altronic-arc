import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Pencil, Plus, Settings, Trash2 } from "lucide-react";
import { SFB_CLAIMS_AVAILABLE, type SfbClaim } from "@/api/shopFloorClaims";
import { SFB_SETTINGS_AVAILABLE } from "@/api/shopFloorSettings";
import { useOpenSfbClaims } from "@/hooks/useShopFloorClaims";
import { usePlantClock, useShopFloorWorkCenters } from "@/hooks/useShopFloor";
import {
  useReleaseSfbClaim,
  useRemoveSfbSetting,
  useSaveSfbSetting,
  useSfbSettings,
} from "@/hooks/useShopFloorSettings";
import { useSortableTable } from "@/hooks/useSortableTable";
import { ChoicePills } from "@/components/ChoicePills";
import { LoadingTasks } from "@/components/LoadingTasks";
import { ShopFloorAdminGate } from "@/components/shopFloorAtoms";
import { RichTextWarningDialog } from "@/components/RichTextWarningDialog";
import { SingleSelect } from "@/components/SearchableSelect";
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
import type { SortColumn } from "@/lib/tableSort";
import { cn } from "@/lib/cn";

// =============================================================================
// Shop floor settings — /operations/shop-floor/settings, ARC admins only
// (Tim, 2026-11-12; App.tsx wraps the route in ShopFloorAdminGate, and every
// write asks again inside its mutationFn).
//
//   1. When a job left running is closed: the DEFAULT (on, 16 h) and each
//      work center that differs — a few run jobs longer than 16 hours.
//      SFB Work Center Settings; the kiosks re-read it every few minutes.
//   2. Every open job, how long it has been open against its limit, and a
//      Release button (supervisor release).
// =============================================================================

/** ARC admins only (ShopFloorAdminGate), live or not. */
export function ShopFloorSettingsView() {
  return (
    <ShopFloorAdminGate>
      <SettingsScreen />
    </ShopFloorAdminGate>
  );
}

function SettingsScreen() {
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
              When the work center boards close a job somebody left running, and every job open right now. Only ARC
              admins can change these.
            </p>
          </div>
        </div>
      </header>
      <CleanupSettingsSection />
      <OpenJobsSection />
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Cleanup settings
// ---------------------------------------------------------------------------

interface EditorState {
  /** The row being edited; null = adding (a work center, or a missing default). */
  row: WorkCenterCleanupSetting | null;
  /** Editing the default — which may not have a row yet. */
  isDefault: boolean;
}

function CleanupSettingsSection() {
  const settingsQ = useSfbSettings();
  const workCenters = useShopFloorWorkCenters();
  const remove = useRemoveSfbSetting();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const settings = useMemo(() => settingsQ.data ?? [], [settingsQ.data]);
  const def = defaultSettingRow(settings);
  const defaultRule = cleanupRuleFor(settings, "");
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
      { key: "note", label: "Note", value: (s) => s.note, noFilter: true },
    ],
    [nameOf, settings],
  );
  const table = useSortableTable({ rows, columns, stableKey: (s) => s.id, initialKey: "workCenter" });

  if (!SFB_SETTINGS_AVAILABLE) {
    return (
      <section className="rounded-lg border border-ajax-yellow/40 bg-ajax-yellow/10 p-4 text-sm text-fg">
        <h2 className="font-display text-base font-semibold">Jobs left running</h2>
        <p className="mt-1 text-fg-muted">
          SFB Work Center Settings isn't set up yet (VITE_SP_SFB_SETTINGS_LIST_ID), so the boards close nothing
          automatically. They still mark a job open longer than {DEFAULT_CLOSE_AFTER_HOURS} hours in amber, and you
          can release a job below. Run scripts/create-shop-floor-lists.ps1 to create the list.
        </p>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-base font-semibold text-fg">Jobs left running</h2>
        <p className="text-xs text-fg-muted">
          A job open longer than its work center's limit is closed by the boards and goes back in the queue, which
          frees the operator's badge. Where closing is off, the job turns amber on the board and stays until it's
          finished or released. Changes reach the boards within five minutes.
        </p>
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
            </div>
            <button
              type="button"
              onClick={() => setEditor({ row: def, isDefault: true })}
              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
            >
              <Pencil className="h-3.5 w-3.5" /> Change default
            </button>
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
              <table className="w-full min-w-[720px] border-collapse text-sm">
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
                    return (
                      <tr key={s.id} className="border-b border-border last:border-0">
                        <td className="whitespace-nowrap px-3 py-2 font-mono text-[12px] font-semibold">{s.workCenter}</td>
                        <td className="px-3 py-2">{nameOf(s.workCenter) || <span className="text-fg-muted">—</span>}</td>
                        <td className="px-3 py-2">{s.cleanupOn ? "Yes" : "No"}</td>
                        <td className="whitespace-nowrap px-3 py-2 tabular-nums">
                          {hoursText(rule.closeAfterHours)}
                          {s.closeAfterHours === null && <span className="text-fg-muted"> (default)</span>}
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
          workCenterOptions={(workCenters.data ?? []).map((w) => ({ value: w.code, label: `${w.code} · ${w.name}` }))}
          onClose={() => setEditor(null)}
        />
      )}
    </section>
  );
}

/**
 * Add a work center, or change one (or the default). Blank hours on a work
 * center row means "the default's hours"; the default itself needs a number.
 */
function SettingEditor({
  row,
  isDefault: editingDefault,
  settings,
  workCenterOptions,
  onClose,
}: {
  row: WorkCenterCleanupSetting | null;
  isDefault: boolean;
  settings: WorkCenterCleanupSetting[];
  workCenterOptions: { value: string; label: string }[];
  onClose: () => void;
}) {
  const save = useSaveSfbSetting();
  const defaultHours = cleanupRuleFor(settings, "").closeAfterHours;
  const [workCenter, setWorkCenter] = useState<string | null>(row?.workCenter ?? null);
  const [cleanupOn, setCleanupOn] = useState(row ? row.cleanupOn : true);
  const [hours, setHours] = useState(row?.closeAfterHours != null ? String(row.closeAfterHours) : editingDefault ? String(defaultHours) : "");
  const [note, setNote] = useState(row?.note ?? "");
  const [tried, setTried] = useState(false);

  const taken = new Set(settings.filter((s) => s.id !== row?.id).map((s) => s.workCenter));
  const options = workCenterOptions.filter((o) => !taken.has(o.value));
  const hoursProblem = closeAfterHoursProblem(hours, { allowBlank: !editingDefault });
  const wcProblem = !editingDefault && !workCenter ? "Pick a work center" : null;
  const problem = hoursProblem ?? wcProblem;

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
        <ChoicePills
          label="Close jobs left running automatically"
          name="sfb-cleanup-on"
          options={["Yes", "No"]}
          value={cleanupOn ? "Yes" : "No"}
          onChange={(v) => setCleanupOn(v === "Yes")}
        />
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
// 2. Open jobs + release
// ---------------------------------------------------------------------------

function OpenJobsSection() {
  const now = usePlantClock(60_000);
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
  const claims = useMemo(() => claimsQ.data ?? [], [claimsQ.data]);

  const columns = useMemo<SortColumn<SfbClaim>[]>(
    () => [
      { key: "operator", label: "Operator", value: (c) => c.employeeName },
      { key: "workCenter", label: "Work center", value: (c) => c.workCenter },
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
    [now, settings],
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
          Nobody has a job open at a board right now.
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
                      <button
                        type="button"
                        onClick={() => setConfirming(c)}
                        disabled={release.isPending}
                        className="rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-fg hover:bg-surface-2 disabled:opacity-60"
                      >
                        Release
                      </button>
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

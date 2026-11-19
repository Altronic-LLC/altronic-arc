import { SITES, SP_SFB_SETTINGS_LIST_ID, USE_MOCK } from "./config";
import { graphFetch, graphFetchAll, GraphError } from "./graph";
import { mockDelay } from "./mockLatency";
import {
  DEFAULT_CLOSE_AFTER_HOURS,
  DEFAULT_SETTING_KEY,
  isDefaultSetting,
  type WorkCenterCleanupSetting,
} from "@/lib/shopFloorCleanup";
import { BUILT_IN_SHIFT_TIMES, isJobsAtOnce, isShiftsPerDay, MAX_JOBS_AT_ONCE, serializeShiftTimes } from "@/lib/shopFloorShifts";

// =============================================================================
// SFB Work Center Settings (Altronic_PMO) — when the kiosks close a job left
// running, and how many shifts a day each work center runs (2026-11-18). A
// DEFAULT row (seeded on, 16 h, one shift) plus a row per work center that
// differs. ~70 rows at most, so it is read whole. Created by
// scripts/create-shop-floor-lists.ps1; managed by ARC admins on
// /operations/shop-floor/settings. The rules are lib/shopFloorCleanup.ts.
//
// A settings row has a delete (a work center going back to the default) —
// except the DEFAULT row, which every work center without one follows.
// =============================================================================

export const SFB_SETTINGS_CONFIGURED = !!SP_SFB_SETTINGS_LIST_ID;

/** Readable and editable: always in the demo, in real mode once the id is set. */
export const SFB_SETTINGS_AVAILABLE = USE_MOCK || SFB_SETTINGS_CONFIGURED;

const BASE_FIELDS = "Title,CleanupEnabled,CloseAfterHours,Note";

/**
 * ShiftsPerDay (added 2026-11-18) and ShiftTimes (2026-11-19) —
 * scripts/create-shop-floor-lists.ps1 adds them, and that runs separately
 * from a deploy. Selecting a column a list hasn't got 400s the WHOLE read,
 * which would stop every kiosk closing jobs left running. So the read asks
 * for them, and on a 400 drops the NEWEST one not yet seen and tries again,
 * remembering for the session — the MRB Watchers arrangement, in tiers. A
 * column is only concluded missing once a read without it SUCCEEDS; a
 * failure with every column known to be there propagates.
 */
export const SHIFTS_COLUMN = "ShiftsPerDay";
export const SHIFT_TIMES_COLUMN = "ShiftTimes";
/** JobsAtOnce (2026-11-19): how many jobs a work center runs at once. */
export const JOBS_AT_ONCE_COLUMN = "JobsAtOnce";
/** Oldest first: a 400 drops from the end. */
const OPTIONAL_COLUMNS = [SHIFTS_COLUMN, SHIFT_TIMES_COLUMN, JOBS_AT_ONCE_COLUMN] as const;
type OptionalColumn = (typeof OPTIONAL_COLUMNS)[number];
const columnAvailable: Record<OptionalColumn, boolean | null> = { ShiftsPerDay: null, ShiftTimes: null, JobsAtOnce: null };

/** Whether the list has the ShiftsPerDay column — null until the first read. */
export function sfbShiftsColumnAvailable(): boolean | null {
  return USE_MOCK ? true : columnAvailable.ShiftsPerDay;
}

/** Whether the list has the ShiftTimes column — null until the first read. */
export function sfbShiftTimesColumnAvailable(): boolean | null {
  return USE_MOCK ? true : columnAvailable.ShiftTimes;
}

/** Whether the list has the JobsAtOnce column — null until the first read. */
export function sfbJobsAtOnceColumnAvailable(): boolean | null {
  return USE_MOCK ? true : columnAvailable.JobsAtOnce;
}

export const JOBS_AT_ONCE_COLUMN_MISSING =
  "Jobs at once isn't on SFB Work Center Settings yet — run scripts/create-shop-floor-lists.ps1 to add it.";
export const SHIFTS_COLUMN_MISSING =
  "Shifts per day isn't on SFB Work Center Settings yet — run scripts/create-shop-floor-lists.ps1 to add it.";
export const SHIFT_TIMES_COLUMN_MISSING =
  "Shift times aren't on SFB Work Center Settings yet — run scripts/create-shop-floor-lists.ps1 to add them.";

interface SettingItem {
  id: string;
  fields?: Record<string, unknown>;
}

function toHours(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function toWorkCenterSetting(item: SettingItem): WorkCenterCleanupSetting {
  const f = item.fields ?? {};
  return {
    id: Number(item.id),
    workCenter: String(f.Title ?? "").trim(),
    // A missing boolean is false in SharePoint — off, never guessed on.
    cleanupOn: f.CleanupEnabled === true || f.CleanupEnabled === "true",
    closeAfterHours: toHours(f.CloseAfterHours),
    // Kept as stored; shiftsRuleFor decides what an out-of-range value means.
    shiftsPerDay: toHours(f.ShiftsPerDay),
    shiftTimes: typeof f.ShiftTimes === "string" ? f.ShiftTimes : "",
    // Kept as stored; jobsAtOnceRuleFor decides what an out-of-range value means.
    jobsAtOnce: toHours(f.JobsAtOnce),
    note: typeof f.Note === "string" ? f.Note : "",
  };
}

function listPath(): string {
  if (!SFB_SETTINGS_CONFIGURED) throw new Error("VITE_SP_SFB_SETTINGS_LIST_ID isn't set.");
  return `/sites/${SITES.pmo}/lists/${SP_SFB_SETTINGS_LIST_ID}/items`;
}

// ---------------------------------------------------------------------------
// Demo store — invented. COIL WINDING (90400001) runs overnight cures, so its
// close is off; FINAL ASSEMBLY's limit is longer than the default.
// ---------------------------------------------------------------------------

let mockRows: WorkCenterCleanupSetting[] | null = null;
let mockNextId = 1;

function mockStore(): WorkCenterCleanupSetting[] {
  if (!mockRows) {
    mockRows = [
      {
        id: mockNextId++,
        workCenter: DEFAULT_SETTING_KEY,
        cleanupOn: true,
        closeAfterHours: DEFAULT_CLOSE_AFTER_HOURS,
        shiftsPerDay: 1,
        shiftTimes: serializeShiftTimes(BUILT_IN_SHIFT_TIMES),
        jobsAtOnce: 1,
        note: "Every work center without a row of its own.",
      },
      {
        id: mockNextId++,
        workCenter: "90400001",
        cleanupOn: false,
        closeAfterHours: 40,
        shiftsPerDay: 3,
        shiftTimes: "",
        jobsAtOnce: null,
        note: "Overnight cures.",
      },
      { id: mockNextId++, workCenter: "90200001", cleanupOn: true, closeAfterHours: 24, shiftsPerDay: null, shiftTimes: "", jobsAtOnce: null, note: "" },
      {
        id: mockNextId++,
        workCenter: "90300001",
        cleanupOn: true,
        closeAfterHours: null,
        shiftsPerDay: null,
        shiftTimes: "",
        jobsAtOnce: 5,
        note: "Eight benches, five technicians.",
      },
    ];
  }
  return mockRows;
}

/** Tests: back to the seeded rows. */
export function __resetSfbSettingsMock(): void {
  mockRows = null;
  mockNextId = 1;
  for (const c of OPTIONAL_COLUMNS) columnAvailable[c] = null;
}

// ---------------------------------------------------------------------------

export async function listSfbSettings(): Promise<WorkCenterCleanupSetting[]> {
  if (USE_MOCK) return mockDelay(mockStore().map((r) => ({ ...r })));
  if (!SFB_SETTINGS_CONFIGURED) return [];
  const read = (fields: string) =>
    graphFetchAll<SettingItem>(`${listPath()}?$expand=fields($select=${fields})&$top=999`);
  const asking: OptionalColumn[] = OPTIONAL_COLUMNS.filter((c) => columnAvailable[c] !== false);
  const dropped: OptionalColumn[] = [];
  for (;;) {
    try {
      const rows = await read([BASE_FIELDS, ...asking].join(","));
      for (const c of asking) columnAvailable[c] = true;
      // Only now — a read without them worked — are the dropped ones missing.
      for (const c of dropped) columnAvailable[c] = false;
      return rows.map(toWorkCenterSetting);
    } catch (err) {
      // Not a 400, or every column asked for is known to be there: a real failure.
      const unknown = asking.filter((c) => columnAvailable[c] !== true);
      if (!(err instanceof GraphError && err.status === 400) || unknown.length === 0) throw err;
      const drop = unknown[unknown.length - 1];
      asking.splice(asking.indexOf(drop), 1);
      dropped.push(drop);
    }
  }
}

export interface SaveSfbSettingInput {
  /** The row being changed; absent = a new work center row. */
  id?: number;
  workCenter: string;
  cleanupOn: boolean;
  closeAfterHours: number | null;
  /** 1–3, or null for the default's. Left out = keep what the row has. */
  shiftsPerDay?: number | null;
  /** The DEFAULT row's shift times (serializeShiftTimes). Left out = keep what the row has. */
  shiftTimes?: string;
  /** 1–50, or null for the default's. Left out = keep what the row has. */
  jobsAtOnce?: number | null;
  note: string;
}

/**
 * Add or change a row. Read FRESH first: two admins adding the same work
 * center would otherwise make two rows, and which one a kiosk follows would
 * be luck. The DEFAULT row's name can't change and it can't be added twice.
 */
export async function saveSfbSetting(input: SaveSfbSettingInput): Promise<WorkCenterCleanupSetting> {
  const workCenter = input.workCenter.trim();
  if (!workCenter) throw new Error("Pick a work center.");
  const current = await listSfbSettings();
  const existing = input.id ? current.find((r) => r.id === input.id) : undefined;
  if (input.id && !existing) throw new Error("That setting was removed by somebody else. Reload and try again.");
  if (existing && isDefaultSetting(existing) && workCenter.toUpperCase() !== DEFAULT_SETTING_KEY) {
    throw new Error("The default row can't be renamed.");
  }
  const clash = current.find(
    (r) => r.id !== input.id && r.workCenter.trim().toUpperCase() === workCenter.toUpperCase(),
  );
  if (clash) throw new Error(`${workCenter} already has a setting — change that one instead.`);
  if (input.shiftsPerDay != null && !isShiftsPerDay(input.shiftsPerDay)) {
    throw new Error("Shifts per day is 1, 2 or 3.");
  }
  if (input.jobsAtOnce != null && !isJobsAtOnce(input.jobsAtOnce)) {
    throw new Error(`Jobs at once is a whole number from 1 to ${MAX_JOBS_AT_ONCE}.`);
  }
  const jobsAtOnce = input.jobsAtOnce === undefined ? (existing?.jobsAtOnce ?? null) : input.jobsAtOnce;
  const shiftsPerDay = input.shiftsPerDay === undefined ? (existing?.shiftsPerDay ?? null) : input.shiftsPerDay;
  const shiftTimes = input.shiftTimes === undefined ? (existing?.shiftTimes ?? "") : input.shiftTimes.trim();
  // Without a column (the script hasn't run), a change to it can't be saved —
  // say so rather than dropping it. The rest of the row still saves.
  const shiftsWritable = USE_MOCK || columnAvailable.ShiftsPerDay !== false;
  if (!shiftsWritable && shiftsPerDay !== (existing?.shiftsPerDay ?? null)) throw new Error(SHIFTS_COLUMN_MISSING);
  const timesWritable = USE_MOCK || columnAvailable.ShiftTimes !== false;
  if (!timesWritable && shiftTimes !== (existing?.shiftTimes ?? "")) throw new Error(SHIFT_TIMES_COLUMN_MISSING);
  const jobsWritable = USE_MOCK || columnAvailable.JobsAtOnce !== false;
  if (!jobsWritable && jobsAtOnce !== (existing?.jobsAtOnce ?? null)) throw new Error(JOBS_AT_ONCE_COLUMN_MISSING);

  const row: WorkCenterCleanupSetting = {
    id: input.id ?? 0,
    workCenter: existing && isDefaultSetting(existing) ? DEFAULT_SETTING_KEY : workCenter,
    cleanupOn: input.cleanupOn,
    closeAfterHours: input.closeAfterHours,
    shiftsPerDay,
    shiftTimes,
    jobsAtOnce,
    note: input.note.trim(),
  };

  if (USE_MOCK) {
    const rows = mockStore();
    if (existing) {
      const i = rows.findIndex((r) => r.id === existing.id);
      rows[i] = { ...row, id: existing.id };
      return mockDelay({ ...rows[i] });
    }
    const created = { ...row, id: mockNextId++ };
    rows.push(created);
    return mockDelay({ ...created });
  }

  const fields: Record<string, unknown> = {
    Title: row.workCenter,
    CleanupEnabled: row.cleanupOn,
    CloseAfterHours: row.closeAfterHours,
    Note: row.note,
  };
  // Never name a column the list hasn't got: that 400s the whole write.
  if (shiftsWritable) fields[SHIFTS_COLUMN] = row.shiftsPerDay;
  if (timesWritable) fields[SHIFT_TIMES_COLUMN] = row.shiftTimes;
  if (jobsWritable) fields[JOBS_AT_ONCE_COLUMN] = row.jobsAtOnce;
  if (existing) {
    await graphFetch(`${listPath()}/${existing.id}/fields`, { method: "PATCH", body: JSON.stringify(fields) });
    return { ...row, id: existing.id };
  }
  const created = await graphFetch<SettingItem>(listPath(), { method: "POST", body: JSON.stringify({ fields }) });
  return { ...row, id: Number(created.id) };
}

/** A work center goes back to the default. The DEFAULT row itself can't be removed. */
export async function removeSfbSetting(id: number): Promise<void> {
  const current = await listSfbSettings();
  const row = current.find((r) => r.id === id);
  if (!row) return; // already gone — what was asked for
  if (isDefaultSetting(row)) throw new Error("The default row can't be removed — change it instead.");
  if (USE_MOCK) {
    mockRows = mockStore().filter((r) => r.id !== id);
    return mockDelay(undefined);
  }
  try {
    await graphFetch(`${listPath()}/${id}`, { method: "DELETE" });
  } catch (err) {
    if (err instanceof GraphError && err.status === 404) return;
    throw err;
  }
}

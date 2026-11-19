// =============================================================================
// When a job left running on a board is closed automatically (Tim, 2026-11-12).
//
// An operator who goes home without pressing Finish keeps the job — and their
// badge — locked. The kiosks close such a claim once it has been open longer
// than its work center allows. Most work centers use the DEFAULT (on, 16
// hours); a few run jobs longer than that, so ARC admins can set each one's
// own limit or turn the close off (SFB Work Center Settings, managed on
// /operations/shop-floor/settings).
//
// Pure: no clock (callers pass `now`), no API. The kiosk's sweep, its amber
// running cards and the settings screen all ask these functions, so they
// can't disagree about which claim is over its limit.
// =============================================================================

/** The settings row every work center without a row of its own follows. */
export const DEFAULT_SETTING_KEY = "DEFAULT";

/** What the DEFAULT row was seeded with — also the rule when it's missing. */
export const DEFAULT_CLOSE_AFTER_HOURS = 16;

export const MIN_CLOSE_AFTER_HOURS = 1;
/** Thirty days: past that, a limit is "never" in all but name — turn the close off. */
export const MAX_CLOSE_AFTER_HOURS = 720;

/** One row of SFB Work Center Settings. */
export interface WorkCenterCleanupSetting {
  id: number;
  /** A work center number, or DEFAULT_SETTING_KEY. */
  workCenter: string;
  cleanupOn: boolean;
  /** null = the DEFAULT row's hours (on a work center row) / 16 (on DEFAULT). */
  closeAfterHours: number | null;
  /** Shifts a day, 1–3 (lib/shopFloorShifts). null = the DEFAULT row's / one shift. */
  shiftsPerDay: number | null;
  /**
   * Shift times, one line per shift ("06:00-15:00"), read from the DEFAULT row
   * only — plant-wide for now (lib/shopFloorShifts). "" = the built-in times.
   */
  shiftTimes: string;
  /**
   * How many jobs the work center runs at once — 1 for a machine, 5 for a
   * bench area with five technicians (lib/shopFloorShifts). null = the
   * DEFAULT row's / one.
   */
  jobsAtOnce: number | null;
  note: string;
}

/** The rule one work center follows, and where it came from. */
export interface CleanupRule {
  cleanupOn: boolean;
  closeAfterHours: number;
  /** "workCenter" = its own row; "default" = the DEFAULT row; "builtIn" = no DEFAULT row at all. */
  source: "workCenter" | "default" | "builtIn";
}

/** The minimum a claim needs for these rules. SfbClaim and BoardClaim both fit. */
export interface AgingClaim {
  workCenter: string;
  startedAt: Date | null;
}

const isDefaultKey = (wc: string) => wc.trim().toUpperCase() === DEFAULT_SETTING_KEY;

export function isDefaultSetting(row: Pick<WorkCenterCleanupSetting, "workCenter">): boolean {
  return isDefaultKey(row.workCenter);
}

export function defaultSettingRow(settings: WorkCenterCleanupSetting[]): WorkCenterCleanupSetting | null {
  return settings.find(isDefaultSetting) ?? null;
}

/** A work center's own row, matched on the trimmed number. Never the DEFAULT row. */
export function settingForWorkCenter(
  settings: WorkCenterCleanupSetting[],
  workCenter: string,
): WorkCenterCleanupSetting | null {
  const wc = workCenter.trim();
  if (!wc || isDefaultKey(wc)) return null;
  return settings.find((s) => !isDefaultSetting(s) && s.workCenter.trim() === wc) ?? null;
}

const validHours = (h: number | null | undefined): h is number =>
  typeof h === "number" && Number.isFinite(h) && h >= MIN_CLOSE_AFTER_HOURS && h <= MAX_CLOSE_AFTER_HOURS;

/**
 * The rule for one work center: its own row, else the DEFAULT row, else the
 * built-in on / 16 h. A row with no (or an out-of-range) hours borrows the
 * DEFAULT's — a blank must never read as "close at once".
 */
export function cleanupRuleFor(settings: WorkCenterCleanupSetting[], workCenter: string): CleanupRule {
  const def = defaultSettingRow(settings);
  const defaultHours = validHours(def?.closeAfterHours) ? def.closeAfterHours : DEFAULT_CLOSE_AFTER_HOURS;
  const own = settingForWorkCenter(settings, workCenter);
  if (own) {
    return {
      cleanupOn: own.cleanupOn,
      closeAfterHours: validHours(own.closeAfterHours) ? own.closeAfterHours : defaultHours,
      source: "workCenter",
    };
  }
  if (def) return { cleanupOn: def.cleanupOn, closeAfterHours: defaultHours, source: "default" };
  return { cleanupOn: true, closeAfterHours: DEFAULT_CLOSE_AFTER_HOURS, source: "builtIn" };
}

/** Hours a claim has been open, or null when its start isn't known. */
export function claimOpenHours(claim: AgingClaim, now: Date): number | null {
  if (!claim.startedAt) return null;
  return Math.max(0, (now.getTime() - claim.startedAt.getTime()) / 3_600_000);
}

/** Open at least as long as its work center allows — whether or not the close is on. */
export function isClaimOverLimit(claim: AgingClaim, rule: CleanupRule, now: Date): boolean {
  const hours = claimOpenHours(claim, now);
  return hours !== null && hours >= rule.closeAfterHours;
}

/**
 * The claims a kiosk should close now: over their work center's limit, where
 * the close is ON. A claim with no start time is never closed — "how long has
 * it been open" has no answer.
 */
export function claimsToClose<T extends AgingClaim>(
  claims: T[],
  settings: WorkCenterCleanupSetting[],
  now: Date,
): T[] {
  return claims.filter((c) => {
    const rule = cleanupRuleFor(settings, c.workCenter);
    return rule.cleanupOn && isClaimOverLimit(c, rule, now);
  });
}

/** What's wrong with a typed limit, or null. Blank is allowed on a work center row (= the default's). */
export function closeAfterHoursProblem(raw: string, { allowBlank }: { allowBlank: boolean }): string | null {
  const t = raw.trim();
  if (!t) return allowBlank ? null : "Enter how many hours";
  if (!/^\d+$/.test(t)) return "Whole hours only";
  const n = Number(t);
  if (n < MIN_CLOSE_AFTER_HOURS || n > MAX_CLOSE_AFTER_HOURS) {
    return `Between ${MIN_CLOSE_AFTER_HOURS} and ${MAX_CLOSE_AFTER_HOURS} hours (turn cleanup off for longer)`;
  }
  return null;
}

/** "16 h", "2 d 4 h" — how long a claim has been open, or a limit. */
export function hoursText(hours: number): string {
  const h = Math.floor(hours);
  if (h < 48) return `${h} h`;
  const d = Math.floor(h / 24);
  const rest = h % 24;
  return rest ? `${d} d ${rest} h` : `${d} d`;
}

/** One line for a rule: "Closes after 16 h", "Not closed automatically (limit 40 h)". */
export function cleanupRuleText(rule: CleanupRule): string {
  return rule.cleanupOn
    ? `Closes after ${hoursText(rule.closeAfterHours)}`
    : `Not closed automatically (amber after ${hoursText(rule.closeAfterHours)})`;
}

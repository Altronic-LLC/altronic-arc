import { supplierBpKey } from "./supplierPerformance";
import { formatSapPartNumber } from "./sapPartNumber";

// =============================================================================
// SAP quality notifications on a supplier's page (Altronic-LLC/BusinessIT#84,
// the second half of Alex's request) — pure.
//
// The Fabric table `tbl_arc_vendor_qm_notifications` (Tim, 2026-12-01) holds
// one row per QM notification raised against a vendor. On 2026-12-01: 246
// rows, 75 vendors, every one NOTIF_TYPE "HV" (vendor complaint) and a
// scorecard claim, created 2020 to 2026, 153 open and 111 overdue. VENDOR is
// the supplier's BP number, so it matches the Suppliers List the way the
// performance table does — no names involved.
//
// Dates arrive as "2020-01-07T00:00:00Z": DATE columns with a stray Z, so they
// are read as the calendar day they name, never as an instant.
// =============================================================================

/** The columns ARC reads, exactly as the warehouse names them. */
export const SAP_QM_NOTIFICATION_FIELDS = [
  "NOTIFICATION",
  "NOTIF_TYPE_TEXT",
  "SHORT_TEXT",
  "PRIORITY",
  "CREATED_ON",
  "CREATED_BY",
  "REQUIRED_END",
  "COMPLETED_ON",
  "STATUS",
  "IS_OPEN",
  "DAYS_OPEN",
  "IS_OVERDUE",
  "VENDOR",
  "VENDOR_NAME",
  "PLANT",
  "MATERIAL",
  "BATCH",
  "PO",
  "PO_ITEM",
  "COMPLAINT_QTY",
  "RETURN_QTY",
  "QTY_UOM",
  "LOADED_AT",
] as const;

/** One row as GraphQL hands it back — every field nullable. */
export type SapQmNotificationRow = Partial<
  Record<(typeof SAP_QM_NOTIFICATION_FIELDS)[number], string | number | null>
>;

export interface SapQmNotification {
  notification: string;
  typeText: string;
  shortText: string;
  priority: string;
  /** Calendar days, held at midday UTC. null when blank. */
  createdOn: Date | null;
  createdBy: string;
  requiredEnd: Date | null;
  completedOn: Date | null;
  status: string;
  isOpen: boolean;
  daysOpen: number | null;
  isOverdue: boolean;
  /** The BP number, as a match key. */
  vendorKey: string;
  vendorName: string;
  plant: string;
  /** SAP material number, dashed ("1000-2763-00") when it is a 10-digit one. */
  material: string;
  batch: string;
  po: string;
  poItem: string;
  complaintQty: number | null;
  returnQty: number | null;
  unit: string;
  /** The day the warehouse last loaded this row — it reloads nightly at 12:30 AM. */
  loadedOn: Date | null;
}

function text(v: unknown): string {
  return v === null || v === undefined ? "" : String(v).trim();
}

function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

/** A DATE column's day ("2020-01-07T00:00:00Z" → 7 Jan 2020, midday UTC). */
export function qmDate(v: unknown): Date | null {
  const m = text(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
}

/** SAP's unit codes as people say them — ST is SAP's (German) piece. */
export function qmUnit(code: string): string {
  const c = code.trim().toUpperCase();
  if (c === "ST" || c === "PC" || c === "EA") return "pc";
  return code.trim();
}

/** SAP holds the material number undashed; ten digits are shown as ####-####-##. */
function material(v: unknown): string {
  const raw = text(v);
  return /^\d{10}$/.test(raw) ? formatSapPartNumber(raw) : raw;
}

export function toSapQmNotification(row: SapQmNotificationRow): SapQmNotification {
  return {
    notification: text(row.NOTIFICATION),
    typeText: text(row.NOTIF_TYPE_TEXT),
    shortText: text(row.SHORT_TEXT),
    priority: text(row.PRIORITY),
    createdOn: qmDate(row.CREATED_ON),
    createdBy: text(row.CREATED_BY),
    requiredEnd: qmDate(row.REQUIRED_END),
    completedOn: qmDate(row.COMPLETED_ON),
    status: text(row.STATUS),
    isOpen: num(row.IS_OPEN) === 1,
    daysOpen: num(row.DAYS_OPEN),
    isOverdue: num(row.IS_OVERDUE) === 1,
    vendorKey: supplierBpKey(text(row.VENDOR)),
    vendorName: text(row.VENDOR_NAME),
    plant: text(row.PLANT),
    material: material(row.MATERIAL),
    batch: text(row.BATCH),
    po: text(row.PO),
    poItem: text(row.PO_ITEM),
    complaintQty: num(row.COMPLAINT_QTY),
    returnQty: num(row.RETURN_QTY),
    unit: qmUnit(text(row.QTY_UOM)),
    loadedOn: qmDate(row.LOADED_AT),
  };
}

/** Notifications grouped by BP number, newest first within each. */
export function indexSapQmNotifications(rows: SapQmNotification[]): Map<string, SapQmNotification[]> {
  const index = new Map<string, SapQmNotification[]>();
  for (const r of rows) {
    if (!r.vendorKey) continue;
    index.set(r.vendorKey, [...(index.get(r.vendorKey) ?? []), r]);
  }
  for (const list of index.values()) list.sort(compareQmNotifications);
  return index;
}

/** A supplier's notifications, by its BP number. Empty for a blank number. */
export function qmNotificationsFor(
  index: Map<string, SapQmNotification[]>,
  businessPartnerNumber: string,
): SapQmNotification[] {
  const key = supplierBpKey(businessPartnerNumber);
  return key ? (index.get(key) ?? []) : [];
}

/** 0 overdue, 1 open, 2 closed — the order a buyer works them in. */
export function qmStateRank(n: Pick<SapQmNotification, "isOpen" | "isOverdue">): number {
  if (n.isOpen && n.isOverdue) return 0;
  if (n.isOpen) return 1;
  return 2;
}

/** Overdue, then open, then closed; newest first within each. */
export function compareQmNotifications(a: SapQmNotification, b: SapQmNotification): number {
  return (
    qmStateRank(a) - qmStateRank(b) ||
    (b.createdOn?.getTime() ?? 0) - (a.createdOn?.getTime() ?? 0) ||
    b.notification.localeCompare(a.notification)
  );
}

export interface QmSummary {
  total: number;
  open: number;
  overdue: number;
}

export function summarizeQm(list: SapQmNotification[]): QmSummary {
  return {
    total: list.length,
    open: list.filter((n) => n.isOpen).length,
    overdue: list.filter((n) => n.isOpen && n.isOverdue).length,
  };
}

/** The latest load day across the table, for "From SAP · loaded …". */
export function latestQmLoad(rows: SapQmNotification[]): Date | null {
  let latest: Date | null = null;
  for (const r of rows) if (r.loadedOn && (!latest || r.loadedOn > latest)) latest = r.loadedOn;
  return latest;
}

/** A calendar day as people read it, whatever the reader's zone. */
export function formatQmDate(d: Date | null): string {
  return d ? d.toLocaleDateString(undefined, { timeZone: "UTC", year: "numeric", month: "short", day: "numeric" }) : "";
}

/** The status cell's words: "Overdue · 210 days open", "Open · 12 days", "Completed 3 Mar 2026". */
export function qmStatusLabel(n: SapQmNotification): string {
  if (!n.isOpen) {
    const done = formatQmDate(n.completedOn);
    return done ? `${n.status || "Completed"} ${done}` : n.status || "Completed";
  }
  const days = n.daysOpen !== null ? ` · ${n.daysOpen} day${n.daysOpen === 1 ? "" : "s"} open` : "";
  return `${n.isOverdue ? "Overdue" : n.status || "Open"}${days}`;
}

/** The state alone, for a narrow chip: "Overdue", "In process", "Completed". */
export function qmStateWord(n: SapQmNotification): string {
  if (!n.isOpen) return n.status || "Completed";
  return n.isOverdue ? "Overdue" : n.status || "Open";
}

/** What goes under the chip: "266 days open", or "on Jun 20, 2025" when done. */
export function qmStatusDetail(n: SapQmNotification): string {
  if (!n.isOpen) {
    const done = formatQmDate(n.completedOn);
    return done ? `on ${done}` : "";
  }
  return n.daysOpen !== null ? `${n.daysOpen} day${n.daysOpen === 1 ? "" : "s"} open` : "";
}

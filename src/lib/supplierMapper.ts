import type {
  GraphListItem,
  Person,
  Supplier,
  SupplierCoreCompetency,
  SupplierInput,
  SupplierLogoRef,
  SupplierStatus,
} from "@/types/task";
import { SUPPLIER_STATUSES } from "@/types/task";
import { parseCommunication } from "./communicationParser";
import { parseSpDate } from "./spDates";
import { parsePersonField, parseSinglePersonField } from "./taskMapper";
import { multiPersonField } from "./graphFields";

// =============================================================================
// Graph item → Supplier, and back.
//
// The naming trap in this list: the column labelled "Logistical Performance"
// is internally `QualityPeformance` (missing the second R — a typo baked in
// at creation), and the one labelled "Quality Performance" is
// `QualityPerformance` (correctly spelled). Both are read/written here by
// their REAL internal names — verified against live sample rows, 2026-08-26.
//
// `Logo` is a modern SharePoint "Image" column — its Graph column type is
// unrecoverable from the /columns endpoint (no type key at all comes back),
// but the ITEM data tells the real story: the value is a JSON string
// describing a reserved (hidden) attachment on the same item —
//   {"fileName":"Reserved_ImageAttachment_...jpg","originalImageName":"..."}
// `parseSupplierLogo` reads that JSON; resolving it to an actual <img> src
// means matching `fileName` against the item's attachment list (see
// `SupplierLogo.tsx` and CLAUDE.md — unverified against a live real-mode
// tenant, since this parsing is inferred from the item payload's shape
// rather than any documented Graph/REST contract for Image columns).
// =============================================================================

/**
 * A SINGLE-value person column, from either shape Graph might send.
 *
 * Graph routinely returns a single-value person column as a bare
 * `<Name>LookupId` — no name, no email — even with the friendly name in the
 * `$select`. Reading only the expanded object made every saved Assigned Buyer
 * read back as nobody, so the picker snapped back to "No buyer assigned" and
 * the save looked like it never happened (reported 2026-11-03). A bare id
 * becomes a NAMELESS Person that `attachSupplierPeople` names from the PMO
 * site's user directory. Same shape as `personOrLookup` in faitMapper.ts.
 */
function personOrLookup(expanded: unknown, rawLookupId: unknown): Person | null {
  const person = parseSinglePersonField(expanded);
  if (person) return person;
  if (rawLookupId === null || rawLookupId === undefined || rawLookupId === "") return null;
  const id = typeof rawLookupId === "number" ? rawLookupId : parseInt(String(rawLookupId), 10);
  return Number.isFinite(id) && id > 0 ? { displayName: "", lookupId: id } : null;
}

/**
 * Fill in the Assigned Buyer's name when it arrived as a bare lookupId.
 * Mutates in place. **An unresolvable id renders as `User #46`, never as
 * nobody** — a buyer who IS set must not look unset, or the next person to
 * open the supplier reassigns it without knowing.
 */
export function attachSupplierPeople(suppliers: Supplier[], siteUsers: Map<number, Person>): void {
  for (const supplier of suppliers) {
    const buyer = supplier.assignedBuyer;
    if (!buyer || buyer.displayName) continue;
    const known = buyer.lookupId ? siteUsers.get(buyer.lookupId) : undefined;
    supplier.assignedBuyer = known
      ? { ...known }
      : { ...buyer, displayName: `User #${buyer.lookupId ?? "?"}` };
  }
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function toInt(raw: unknown, fallback: number): number {
  const n = typeof raw === "number" ? raw : parseInt(String(raw ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

function toNumberOrNull(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = typeof raw === "number" ? raw : parseFloat(String(raw));
  return Number.isFinite(n) ? n : null;
}

function toSupplierStatus(raw: unknown): SupplierStatus | null {
  const v = text(raw).trim();
  return (SUPPLIER_STATUSES as readonly string[]).includes(v) ? (v as SupplierStatus) : null;
}

/**
 * Every value the row holds — NOT clamped to SUPPLIER_CORE_COMPETENCIES. A
 * choice added in SharePoint must show, and must survive the next edit, which
 * writes the whole array back.
 */
function toCoreCompetencies(raw: unknown): SupplierCoreCompetency[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const v of raw) {
    const s = text(v).trim();
    if (s && !out.includes(s)) out.push(s);
  }
  return out;
}

/**
 * `Logo` arrives as a JSON-encoded string (or already-parsed object, in mock
 * mode's fixtures). Malformed or missing values are a supplier with no logo,
 * not an error — a column no one has filled in yet is the common case.
 */
export function parseSupplierLogo(raw: unknown): SupplierLogoRef | null {
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (typeof obj.fileName === "string" && obj.fileName) {
      return { fileName: obj.fileName, originalImageName: text(obj.originalImageName) };
    }
    return null;
  }
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (typeof parsed.fileName !== "string" || !parsed.fileName) return null;
    return { fileName: parsed.fileName, originalImageName: text(parsed.originalImageName) };
  } catch {
    return null;
  }
}

export function toSupplier(item: GraphListItem): Supplier {
  const f = item.fields ?? {};
  return {
    id: parseInt(item.id, 10),
    title: text(f.Title).trim(),
    companyName: text(f.CompanyName).trim(),
    businessPartnerNumber: text(f.BusinessPartnerNumber).trim(),
    address: text(f.Address).trim(),
    website: text(f.Website).trim(),
    supplierScore: text(f.SupplierScore).trim(),
    coreCompetencies: toCoreCompetencies(f.CoreCompetency),
    // Unclamped, like Sub-Category: a Category added in SharePoint must show.
    category: text(f.Category).trim() || null,
    status: toSupplierStatus(f.Status),
    // Unclamped on purpose — the column's choice list is still the literal
    // placeholder "Choice", so clamping would discard any real value the day
    // Supply Chain configures it. See SUPPLIER_PRIMARY_SUPPLY_FOCUSES.
    primarySupplyFocus: text(f.PrimarySupplyFocus).trim(),
    // A real boolean column: blank means No, not "unanswered".
    panelsOnly: f.PanelsOnly === true,
    notes: text(f.Notes),
    assignedBuyer: personOrLookup(f.AssignedBuyer, f.AssignedBuyerLookupId),
    supplierIdentifier: text(f.SupplierIdentifier).trim(),
    watchers: parsePersonField(f.Watchers),
    pointOfContactId: f.PointofContactLookupId ? toInt(f.PointofContactLookupId, 0) || null : null,
    allDeliveries: toNumberOrNull(f.AllDeliveries),
    supplierPerformanceRate: toNumberOrNull(f.SupplierPerformanceRate),
    logisticalPerformance: toNumberOrNull(f.QualityPeformance),
    qualityPerformance: toNumberOrNull(f.QualityPerformance),
    logo: parseSupplierLogo(f.Logo),
    comments: parseCommunication(text(f.Communication)),
    hasAttachments: f.Attachments === true,
    createdAt: parseSpDate(f.Created) ?? new Date(0),
    modifiedAt: parseSpDate(f.Modified) ?? new Date(0),
  };
}

/** Title is app-derived, mirroring the convention the live data already uses: "{BP#}-{CompanyName}". */
function computedTitle(companyName: string, businessPartnerNumber: string): string {
  const name = companyName.trim();
  const bp = businessPartnerNumber.trim();
  if (bp && name) return `${bp}-${name}`;
  return name || bp;
}

export function buildSupplierCreateFields(
  input: SupplierInput,
  resolved: { assignedBuyer: Person | null; watchers: Person[] },
): Record<string, unknown> {
  return {
    Title: computedTitle(input.companyName, input.businessPartnerNumber),
    CompanyName: input.companyName.trim(),
    BusinessPartnerNumber: input.businessPartnerNumber.trim(),
    Address: input.address.trim(),
    Website: input.website.trim(),
    Status: input.status ?? null,
    PrimarySupplyFocus: input.primarySupplyFocus.trim() || null,
    // Always sent, even when false: leaving a boolean column null makes
    // SharePoint's own views read it as blank rather than No — the same rule
    // the ECN boolean columns follow on create.
    PanelsOnly: input.panelsOnly,
    // Left out when blank: the column may not exist yet, and naming a column a
    // list hasn't got refuses the whole create.
    ...(input.category?.trim() ? { Category: input.category.trim() } : {}),
    AssignedBuyerLookupId: resolved.assignedBuyer?.lookupId ?? null,
    ...multiPersonField("Watchers", resolved.watchers),
  };
}

/**
 * Patch for the Details card — only the changed keys, PLUS a recomputed
 * Title whenever company name or BP number moves (Title tracks both, so
 * it's derived against the CURRENT supplier's other half rather than the
 * patch alone — patching just the BP number must not blank the name out of
 * Title).
 */
export function supplierDetailsPatch(
  current: Supplier,
  changed: Partial<
    Pick<
      SupplierInput,
      | "companyName"
      | "businessPartnerNumber"
      | "address"
      | "website"
      | "status"
      | "primarySupplyFocus"
      | "panelsOnly"
    >
  > & {
    supplierScore?: string;
    notes?: string;
    supplierIdentifier?: string;
    coreCompetencies?: SupplierCoreCompetency[];
    /** `null` clears it. */
    category?: string | null;
    // The four performance numbers. `null` clears the column — a score that
    // has never been recorded is genuinely different from a zero.
    allDeliveries?: number | null;
    supplierPerformanceRate?: number | null;
    logisticalPerformance?: number | null;
    qualityPerformance?: number | null;
  },
): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  if (changed.companyName !== undefined) fields.CompanyName = changed.companyName.trim();
  if (changed.businessPartnerNumber !== undefined)
    fields.BusinessPartnerNumber = changed.businessPartnerNumber.trim();
  if (changed.companyName !== undefined || changed.businessPartnerNumber !== undefined) {
    fields.Title = computedTitle(
      changed.companyName ?? current.companyName,
      changed.businessPartnerNumber ?? current.businessPartnerNumber,
    );
  }
  if (changed.address !== undefined) fields.Address = changed.address.trim();
  if (changed.website !== undefined) fields.Website = changed.website.trim();
  if (changed.status !== undefined) fields.Status = changed.status ?? null;
  if (changed.supplierScore !== undefined) fields.SupplierScore = changed.supplierScore.trim();
  if (changed.notes !== undefined) fields.Notes = changed.notes.trim();
  if (changed.supplierIdentifier !== undefined)
    fields.SupplierIdentifier = changed.supplierIdentifier.trim();
  if (changed.coreCompetencies !== undefined) fields.CoreCompetency = changed.coreCompetencies;
  if (changed.category !== undefined) fields.Category = changed.category?.trim() || null;
  if (changed.primarySupplyFocus !== undefined)
    fields.PrimarySupplyFocus = changed.primarySupplyFocus.trim() || null;
  if (changed.panelsOnly !== undefined) fields.PanelsOnly = changed.panelsOnly;
  // The performance numbers. NOTE the deliberate name/column mismatch:
  // "Logistical Performance" is internally `QualityPeformance` (missing the
  // second R, a typo baked in at creation) and "Quality Performance" is
  // `QualityPerformance`. Getting these two backwards silently writes the
  // wrong number to the wrong line — see the note at the top of this file.
  if (changed.allDeliveries !== undefined) fields.AllDeliveries = changed.allDeliveries;
  if (changed.supplierPerformanceRate !== undefined)
    fields.SupplierPerformanceRate = changed.supplierPerformanceRate;
  if (changed.logisticalPerformance !== undefined)
    fields.QualityPeformance = changed.logisticalPerformance;
  if (changed.qualityPerformance !== undefined)
    fields.QualityPerformance = changed.qualityPerformance;
  return fields;
}

/** What to call a supplier in a toast, an email subject or a page title. */
export function supplierLabel(supplier: Supplier): string {
  return supplier.title || supplier.companyName || `Supplier #${supplier.id}`;
}

/**
 * How a supplier is NAMED on screen: "Pulp Packaging – 103124", company name
 * first so the list reads (and sorts) alphabetically (Teresa Yurcich-Shannon,
 * 2026-12-01). SharePoint's Title stays "{BP}-{Company}" — the Medius flow
 * and SharePoint's own views use it — so this is display only. Emails keep
 * `supplierLabel`, because an email's subject IS its Outlook conversation
 * and changing it would split every open supplier thread.
 */
export function supplierDisplayName(supplier: Supplier): string {
  const name = supplier.companyName.trim();
  const bp = supplier.businessPartnerNumber.trim();
  if (name && bp) return `${name} – ${bp}`;
  return name || supplier.title || bp || `Supplier #${supplier.id}`;
}

/**
 * Alphabetical by company name — this is a maintained register, not a work
 * queue. Case-insensitive, then the BP number for two of the same name.
 */
export function compareSuppliers(a: Supplier, b: Supplier): number {
  return (
    supplierDisplayName(a).localeCompare(supplierDisplayName(b), undefined, { sensitivity: "base" }) ||
    a.id - b.id
  );
}

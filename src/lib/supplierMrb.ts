import type { MrbEntry, Supplier } from "@/types/task";
import { supplierBpKey } from "@/lib/supplierPerformance";
import { isArchivedMrbEntry, needsDisposition } from "@/lib/mrbMapper";

// =============================================================================
// MRB entries on a supplier's page (Altronic-LLC/BusinessIT#84).
//
// MRB Data has NO link to the Suppliers List — `field_8` (Vendor Name) is
// free text. So an entry is matched to a supplier by what that text says,
// two ways, measured live on 2026-12-01 (3,030 entries, 531 suppliers):
//
//  1. **A leading SAP vendor number.** The legacy rows were imported as
//     "103536 Heartland Castings, Inc.", and that number IS the supplier's
//     BP number: 1,233 of the 1,320 rows that start with one match a
//     supplier exactly. When it matches, it decides — a name never overrides
//     a number.
//  2. **The name.** The live rows carry a typed name ("Service Stamping",
//     "Aplus"). Names are compared as a KEY: upper case, punctuation and
//     company suffixes (Inc, LLC, Co, Corp…) dropped, "Mfg" read as
//     "Manufacturing", spaces removed — so "A Plus" and "APlus" agree. An
//     exact key wins; otherwise ONE supplier whose key starts with the
//     typed one, or that the typed one starts with, at least four characters
//     long ("Hobart" → "Hobart Electronics-Noratel US"). Two candidates match
//     NOTHING: guessing between suppliers is worse than leaving it off.
//     109 of the 128 live entries with a vendor matched; 11 of the 19 that
//     didn't are "Altronic LLC", which is right.
//
// A misspelt vendor ("McCloone", "Thysennkrupp") still won't match. The MRB
// form now offers the suppliers' names as suggestions, so new entries are
// typed the way the Suppliers List spells them.
// =============================================================================

/** Words a company name carries that don't tell one company from another. */
const IGNORED_WORDS = new Set([
  "INC",
  "INCORPORATED",
  "LLC",
  "CO",
  "CORP",
  "CORPORATION",
  "COMPANY",
  "LTD",
  "LIMITED",
  "LP",
  "PLC",
  "GMBH",
  "THE",
  "OF",
  "AND",
  "COM",
]);

/** Shortest key a prefix match is allowed on — "C" must not find C-Mac. */
const MIN_PREFIX_KEY = 4;

/**
 * A company name as a comparison key: "Seven Ranges Mfg." and "Seven Ranges
 * Manufacturing" both become "SEVENRANGESMANUFACTURING". "" for a name with
 * nothing left in it ("-", "Inc.").
 */
export function vendorNameKey(name: string | null | undefined): string {
  return (name ?? "")
    .toUpperCase()
    .replace(/&/g, " ")
    .replace(/\bMFG\b/g, "MANUFACTURING")
    .split(/[^A-Z0-9]+/)
    .filter((w) => w && !IGNORED_WORDS.has(w))
    .join("");
}

/**
 * The SAP vendor number a legacy vendor name starts with, and the name after
 * it: "103536 Heartland Castings, Inc." → { bp: "103536", rest: "Heartland
 * Castings, Inc." }. Five to seven digits, then a space or the end — so a
 * name that merely starts with a digit ("3M") isn't read as a number.
 */
export function splitLeadingVendorNumber(name: string): { bp: string | null; rest: string } {
  const match = name.trim().match(/^(\d{5,7})(?:\s+(.*))?$/s);
  if (!match) return { bp: null, rest: name.trim() };
  return { bp: match[1], rest: (match[2] ?? "").trim() };
}

/**
 * Builds `vendorName → supplier id (or null)` for one list of suppliers.
 * Answers are cached per vendor name — the register holds ~300 distinct
 * spellings across 3,000 entries, so each is worked out once.
 */
export function supplierMatcher(suppliers: Supplier[]): (vendorName: string) => number | null {
  const byBp = new Map<string, number>();
  const keyed: Array<{ id: number; key: string }> = [];
  const byKey = new Map<string, number[]>();
  for (const s of suppliers) {
    const bp = supplierBpKey(s.businessPartnerNumber);
    if (bp) byBp.set(bp, s.id);
    const key = vendorNameKey(s.companyName);
    if (!key) continue;
    keyed.push({ id: s.id, key });
    byKey.set(key, [...(byKey.get(key) ?? []), s.id]);
  }

  const one = (ids: number[]): number | null => {
    const unique = [...new Set(ids)];
    return unique.length === 1 ? unique[0] : null;
  };

  const byName = (name: string): number | null => {
    const key = vendorNameKey(name);
    if (!key) return null;
    const exact = byKey.get(key);
    if (exact) return one(exact);
    if (key.length < MIN_PREFIX_KEY) return null;
    return one(
      keyed
        .filter(
          (s) =>
            s.key.length >= MIN_PREFIX_KEY && (s.key.startsWith(key) || key.startsWith(s.key)),
        )
        .map((s) => s.id),
    );
  };

  const cache = new Map<string, number | null>();
  return (vendorName: string) => {
    const name = (vendorName ?? "").trim();
    if (!name) return null;
    const cached = cache.get(name);
    if (cached !== undefined) return cached;
    const { bp, rest } = splitLeadingVendorNumber(name);
    const fromBp = bp ? (byBp.get(supplierBpKey(bp)) ?? null) : null;
    const answer = fromBp ?? byName(rest);
    cache.set(name, answer);
    return answer;
  };
}

/** The "Vendor" category — the one shown first. */
export const VENDOR_CAUSE = "Vendor";

/**
 * Where-caused order for the reference list: the declared categories in
 * their own order, then the legacy "Unclassified", then anything else, then
 * blank. A lower number sorts first.
 */
export function whereCausedRank(value: string): number {
  const v = value.trim().toLowerCase();
  if (!v) return 99;
  const order = ["vendor", "handling", "operator error", "documentation"];
  const i = order.indexOf(v);
  if (i >= 0) return i;
  if (v.startsWith("unclassified")) return 10;
  return 20;
}

export interface SupplierMrbSummary {
  entries: number;
  /** Live (not archive) entries. */
  live: number;
  /** Live entries with no disposition yet. */
  needsDisposition: number;
  /** Σ Price Per Issue, blanks skipped. */
  cost: number;
}

export function summarizeMrb(entries: MrbEntry[]): SupplierMrbSummary {
  let live = 0;
  let needs = 0;
  let cost = 0;
  for (const e of entries) {
    if (!isArchivedMrbEntry(e)) live++;
    if (needsDisposition(e)) needs++;
    if (e.pricePerIssue !== null && Number.isFinite(e.pricePerIssue)) cost += e.pricePerIssue;
  }
  return { entries: entries.length, live, needsDisposition: needs, cost };
}

export interface SupplierMrb {
  /** Where Caused = Vendor — shown first. */
  vendorCaused: MrbEntry[];
  /** Every other category (and blank) — shown below, for reference. */
  other: MrbEntry[];
  /** The distinct vendor names that matched, most-used first. */
  vendorNames: string[];
}

/** Newest MRB date first; undated last; then the higher id. */
function newestFirst(a: MrbEntry, b: MrbEntry): number {
  const ta = a.mrbDate?.getTime() ?? -Infinity;
  const tb = b.mrbDate?.getTime() ?? -Infinity;
  if (ta !== tb) return tb - ta;
  return b.id - a.id;
}

/** The MRB entries whose vendor matches `supplierId`, split Vendor / other. */
export function mrbForSupplier(
  entries: MrbEntry[],
  supplierId: number,
  match: (vendorName: string) => number | null,
): SupplierMrb {
  const vendorCaused: MrbEntry[] = [];
  const other: MrbEntry[] = [];
  const names = new Map<string, number>();
  for (const e of entries) {
    if (match(e.vendorName) !== supplierId) continue;
    const name = e.vendorName.trim();
    names.set(name, (names.get(name) ?? 0) + 1);
    if (e.whereCaused.trim().toLowerCase() === VENDOR_CAUSE.toLowerCase()) vendorCaused.push(e);
    else other.push(e);
  }
  vendorCaused.sort(newestFirst);
  other.sort((a, b) => whereCausedRank(a.whereCaused) - whereCausedRank(b.whereCaused) || newestFirst(a, b));
  const vendorNames = [...names].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([n]) => n);
  return { vendorCaused, other, vendorNames };
}

/**
 * The suppliers' company names, for the MRB form's Vendor Name suggestions —
 * A–Z, de-duplicated, blanks dropped. Archived suppliers are left out: a new
 * MRB entry is about a supplier we buy from.
 */
export function supplierNameSuggestions(suppliers: Supplier[]): string[] {
  const names = new Set<string>();
  for (const s of suppliers) {
    if (s.status === "Archive") continue;
    const name = s.companyName.trim();
    if (name) names.add(name);
  }
  return [...names].sort((a, b) => a.localeCompare(b));
}

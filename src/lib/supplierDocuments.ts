import type { Supplier } from "@/types/task";
import type { DriveEntry } from "@/api/projectFiles";
import { SUPPLIER_DOCUMENT_LABELS } from "@/types/task";
import { supplierBpKey } from "@/lib/supplierPerformance";

// =============================================================================
// Supplier Documents — the rules (Teresa Yurcich-Shannon, 2026-12-01).
//
// One document library on the PMO site. Each supplier has a FOLDER, named
// "{BP} - {Company}" ("103832 - Arrow Electronics"), and inside it one folder
// per slot: NDA, Liability Certification, Quality Certifications,
// Miscellaneous. Folders are made the first time a file is added; a supplier
// with no documents has none.
//
// W-9s are the exception (Tim, 2026-12-02): everyone in PMO reads the
// library, but W-9s carry tax ids and only Supply Chain and Accounting may
// open them. A folder made by ARC inherits the library's permissions, and
// nobody can lock each one as it appears, so W-9s live under ONE top-level
// "W-9" folder, locked once by hand, as "W-9/{BP} - {Company}". Its subfolders
// inherit the lock. ARC NEVER creates that top-level folder — one made by ARC
// would be readable by everyone. Somebody it leaves out can't see it at all
// (SharePoint hides it), so for them, and before it's set up, the W-9 slot
// is "not available".
//
// A supplier's folder is FOUND by its BP number — the digits the folder name
// starts with — so renaming the company (or the folder) loses nothing. A
// supplier with no BP number has a folder named after the company, found by
// that name. Pure; api/supplierDocuments.ts does the reading and writing.
// =============================================================================

export type SupplierDocumentLabel = (typeof SUPPLIER_DOCUMENT_LABELS)[number];

/** Where a file goes when nobody chose — and where loose files show. */
export const SUPPLIER_DOCUMENT_FALLBACK: SupplierDocumentLabel = "Miscellaneous";

/** The restricted slot: kept under the library's top-level folder of the same name. */
export const RESTRICTED_SLOT: SupplierDocumentLabel = "W-9";

/** Is this top-level folder the restricted W-9 folder? */
export function isRestrictedRoot(entry: Pick<DriveEntry, "name" | "isFolder">): boolean {
  return entry.isFolder && slotOfFolder(entry.name) === RESTRICTED_SLOT;
}

/** What SharePoint refuses in a folder name, and what it refuses at the ends. */
function folderSafe(name: string): string {
  return name
    .replace(/["*:<>?/\\|]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[.\s]+|[.\s]+$/g, "");
}

/** The folder a NEW supplier folder is created as. "" when there's nothing to name it by. */
export function supplierFolderName(supplier: Pick<Supplier, "businessPartnerNumber" | "companyName">): string {
  const bp = folderSafe(supplier.businessPartnerNumber);
  const name = folderSafe(supplier.companyName);
  if (bp && name) return `${bp} - ${name}`;
  return bp || name;
}

/** The BP number a folder name starts with, normalised; null when it starts with none. */
export function folderBpKey(folderName: string): string | null {
  const match = folderName.trim().match(/^(\d+)(?=$|[\s\-–_])/);
  return match ? supplierBpKey(match[1]) : null;
}

/**
 * The supplier's folder among the library's top-level folders, or null.
 * By BP number when the supplier has one — never by name then, or two
 * suppliers sharing a name would share a folder. Otherwise by the folder name
 * the supplier would be given, case-blind.
 */
export function findSupplierFolder<T extends Pick<DriveEntry, "name" | "isFolder">>(
  folders: T[],
  supplier: Pick<Supplier, "businessPartnerNumber" | "companyName">,
): T | null {
  const candidates = folders.filter((f) => f.isFolder && !isRestrictedRoot(f));
  const bp = supplierBpKey(supplier.businessPartnerNumber);
  if (bp) return candidates.find((f) => folderBpKey(f.name) === bp) ?? null;
  const wanted = supplierFolderName(supplier).toLowerCase();
  if (!wanted) return null;
  return candidates.find((f) => f.name.trim().toLowerCase() === wanted) ?? null;
}

/** The slot a subfolder is, by name (case-blind), or null for any other folder. */
export function slotOfFolder(folderName: string): SupplierDocumentLabel | null {
  const name = folderName.trim().toLowerCase();
  return SUPPLIER_DOCUMENT_LABELS.find((l) => l.toLowerCase() === name) ?? null;
}

export interface SupplierDocumentSlot {
  label: SupplierDocumentLabel;
  /** The slot's folder, or null until the first file is added. */
  folder: DriveEntry | null;
  files: DriveEntry[];
  /**
   * False only for W-9 when the top-level W-9 folder can't be seen: it isn't
   * set up, or this person isn't allowed in. Nothing can be added there.
   */
  available: boolean;
}

/** What was found under the top-level W-9 folder for one supplier. */
export interface RestrictedDocuments {
  /** The top-level W-9 folder is visible to this person. */
  available: boolean;
  /** The supplier's folder inside it, or null until its first W-9. */
  folder: DriveEntry | null;
  files: DriveEntry[];
}

export const RESTRICTED_UNAVAILABLE: RestrictedDocuments = { available: false, folder: null, files: [] };

export interface SupplierDocuments {
  /** The supplier's folder, or null when nothing has been added yet. */
  folder: DriveEntry | null;
  /** Every slot, in SUPPLIER_DOCUMENT_LABELS order. */
  slots: SupplierDocumentSlot[];
  /** Folders inside the supplier's folder that aren't a slot — shown as links. */
  otherFolders: DriveEntry[];
}

/**
 * Sort the supplier folder's children into slots. Files put straight into the
 * supplier's folder (in SharePoint, by hand) show under Miscellaneous rather
 * than nowhere. The W-9 slot comes from the top-level W-9 folder; a "W-9"
 * folder inside the supplier's own folder is NOT it (anyone in PMO can read
 * that one), so it is listed with the other folders.
 */
export function groupSupplierDocuments(
  folder: DriveEntry | null,
  children: DriveEntry[],
  filesBySlotFolder: Map<string, DriveEntry[]>,
  restricted: RestrictedDocuments = RESTRICTED_UNAVAILABLE,
): SupplierDocuments {
  const slotFolders = new Map<SupplierDocumentLabel, DriveEntry>();
  const otherFolders: DriveEntry[] = [];
  const loose: DriveEntry[] = [];
  for (const child of children) {
    if (!child.isFolder) {
      loose.push(child);
      continue;
    }
    const slot = slotOfFolder(child.name);
    if (slot && slot !== RESTRICTED_SLOT && !slotFolders.has(slot)) slotFolders.set(slot, child);
    else otherFolders.push(child);
  }
  const slots = SUPPLIER_DOCUMENT_LABELS.map((label): SupplierDocumentSlot => {
    if (label === RESTRICTED_SLOT) {
      return {
        label,
        folder: restricted.folder,
        files: restricted.files.filter((f) => !f.isFolder),
        available: restricted.available,
      };
    }
    const slotFolder = slotFolders.get(label) ?? null;
    const files = (slotFolder ? (filesBySlotFolder.get(slotFolder.id) ?? []) : []).filter((f) => !f.isFolder);
    return {
      label,
      folder: slotFolder,
      files: label === SUPPLIER_DOCUMENT_FALLBACK ? [...files, ...loose] : files,
      available: true,
    };
  });
  return { folder, slots, otherFolders };
}

/** An empty set of slots — a supplier with no folder yet. */
export function noSupplierDocuments(restricted: RestrictedDocuments = RESTRICTED_UNAVAILABLE): SupplierDocuments {
  return groupSupplierDocuments(null, [], new Map(), restricted);
}

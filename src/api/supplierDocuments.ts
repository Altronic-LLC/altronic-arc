import { graphFetch } from "./graph";
import { SITES, SP_PMO_SITE_URL, SP_SUPPLIER_DOCUMENTS_LIST_ID, USE_MOCK } from "./config";
import { createDriveLibrary } from "./driveLibrary";
import type { DriveEntry, UploadProgress } from "./projectFiles";
import type { Supplier } from "@/types/task";
import {
  findSupplierFolder,
  groupSupplierDocuments,
  isRestrictedRoot,
  noSupplierDocuments,
  RESTRICTED_SLOT,
  RESTRICTED_UNAVAILABLE,
  slotOfFolder,
  supplierFolderName,
  type RestrictedDocuments,
  type SupplierDocumentLabel,
  type SupplierDocuments,
} from "@/lib/supplierDocuments";

// =============================================================================
// Supplier Documents — a document LIBRARY on Altronic_PMO, one folder per
// supplier and one per slot inside it (rules in lib/supplierDocuments.ts).
// Teresa Yurcich-Shannon, 2026-12-01: NDA, W-9, liability and quality
// certificates, kept where SharePoint can version them and restrict who
// opens them.
//
// It is NOT the site's default Documents library, so it runs on the shared
// folder engine with `driveBase`: the library's drive is looked up from its
// LIST id once per session, and every request is `/drives/{id}/…`. That shape
// is on purpose — lib/listAccess.ts doesn't read it as the PMO site's library
// refused, so somebody this library leaves out (it is meant to have its own
// permissions) doesn't lose Supply Chain Files with it. The supplier page
// says so itself.
//
// Nothing is overwritten: folders are made with `fail` (a clash re-reads and
// uses the folder somebody else just made), uploads `rename`, moves and
// renames refuse a clash, and a delete goes to the PMO recycle bin.
//
// W-9s live under the library's top-level "W-9" folder, which has its own
// permissions (Supply Chain and Accounting) and which ARC NEVER creates —
// see lib/supplierDocuments.ts. scripts/create-supplier-documents-library.ps1
// makes it; locking it is a hand step.
// =============================================================================

/** The top-level W-9 folder can't be seen: not set up, or this person isn't allowed in. */
export class RestrictedFolderUnavailableError extends Error {
  constructor() {
    super(
      "W-9s are kept in a restricted folder you don't have access to (or it hasn't been set up yet). Ask an admin if you need to add W-9s.",
    );
    this.name = "RestrictedFolderUnavailableError";
  }
}

/** Supplier Documents' list id isn't set. */
export class SupplierDocumentsNotSetUpError extends Error {
  constructor() {
    super("Supplier Documents isn't set up yet: VITE_SP_SUPPLIER_DOCUMENTS_LIST_ID is not set.");
    this.name = "SupplierDocumentsNotSetUpError";
  }
}

const LIBRARY_WEB_URL = `${SP_PMO_SITE_URL}/Supplier%20Documents`;

let driveId: string | null = null;
let drivePromise: Promise<string> | null = null;

/** The library's drive id, looked up from its list id once per session. */
async function ensureDrive(): Promise<void> {
  if (USE_MOCK) return;
  if (!SP_SUPPLIER_DOCUMENTS_LIST_ID) throw new SupplierDocumentsNotSetUpError();
  if (driveId) return;
  if (!drivePromise) {
    drivePromise = graphFetch<{ id: string }>(
      `/sites/${SITES.pmo}/lists/${SP_SUPPLIER_DOCUMENTS_LIST_ID}/drive?$select=id`,
    ).then((d) => d.id);
    // A failed lookup must not be remembered for the whole session.
    drivePromise.catch(() => {
      drivePromise = null;
    });
  }
  driveId = await drivePromise;
}

const library = createDriveLibrary({
  siteId: () => SITES.pmo,
  driveBase: () => `/drives/${driveId}`,
  rootName: "Supplier Documents",
  rootWebUrl: LIBRARY_WEB_URL,
  mockPrefix: "sdoc",
  mockWebBase: LIBRARY_WEB_URL,
  // Invented files for the demo, on Arrow Electronics (mock supplier 25).
  // The top-level W-9 folder exists, as it will once the script has run.
  seedMock: (add, root) => {
    const w9Root = add(root, "W-9", "folder", 0, "2026-03-01T15:00:00Z");
    const arrow = add(root, "103832 - Arrow Electronics", "folder", 0, "2026-03-02T15:00:00Z");
    const nda = add(arrow, "NDA", "folder", 0, "2026-03-02T15:00:00Z");
    add(nda, "Mutual NDA 2026.pdf", "file", 182_000, "2026-03-02T15:00:00Z");
    const w9 = add(w9Root, "103832 - Arrow Electronics", "folder", 0, "2026-03-04T15:00:00Z");
    add(w9, "W-9 2026.pdf", "file", 96_000, "2026-03-04T15:00:00Z");
    const quality = add(arrow, "Quality Certifications", "folder", 0, "2026-04-10T15:00:00Z");
    add(quality, "ISO 9001 certificate.pdf", "file", 310_000, "2026-04-10T15:00:00Z");
  },
});

/** TESTS ONLY: the seeded demo library, and the drive looked up again. */
export function __resetSupplierDocumentsForTests(): void {
  library.resetMock();
  driveId = null;
  drivePromise = null;
}

/** The library's top-level folders — one per supplier, and the W-9 folder. */
async function topLevelFolders(): Promise<DriveEntry[]> {
  await ensureDrive();
  return (await library.list()).filter((e) => e.isFolder);
}

/** The supplier's W-9s, under the top-level W-9 folder; unavailable when it can't be seen. */
async function readRestricted(top: DriveEntry[], supplier: Supplier): Promise<RestrictedDocuments> {
  const root = top.find(isRestrictedRoot);
  if (!root) return RESTRICTED_UNAVAILABLE;
  const folder = findSupplierFolder(await library.list(root.id), supplier);
  if (!folder) return { available: true, folder: null, files: [] };
  return { available: true, folder, files: await library.list(folder.id) };
}

/** Every slot of a supplier's documents; empty slots when it has no folder yet. */
export async function readSupplierDocuments(supplier: Supplier): Promise<SupplierDocuments> {
  const top = await topLevelFolders();
  const folder = findSupplierFolder(top, supplier);
  const [children, restricted] = await Promise.all([
    folder ? library.list(folder.id) : Promise.resolve([]),
    readRestricted(top, supplier),
  ]);
  if (!folder) return noSupplierDocuments(restricted);
  const slotFolders = children.filter(
    (c) => c.isFolder && slotOfFolder(c.name) && slotOfFolder(c.name) !== RESTRICTED_SLOT,
  );
  const lists = await Promise.all(slotFolders.map((f) => library.list(f.id)));
  return groupSupplierDocuments(
    folder,
    children,
    new Map(slotFolders.map((f, i) => [f.id, lists[i]])),
    restricted,
  );
}

/** Use an existing folder, or make it — and if somebody made it meanwhile, use theirs. */
async function ensureFolder(
  parentId: string | null,
  name: string,
  find: (entries: DriveEntry[]) => DriveEntry | null | undefined,
): Promise<DriveEntry> {
  const existing = find(await library.list(parentId ?? undefined));
  if (existing) return existing;
  try {
    return await library.createFolder(parentId, name);
  } catch (err) {
    const made = find(await library.list(parentId ?? undefined));
    if (made) return made;
    throw err;
  }
}

/**
 * The supplier's slot folder, made (with the supplier's folder) when missing.
 * W-9 goes under the top-level W-9 folder, which is never made here: one made
 * by ARC would inherit the library's permissions, readable by all of PMO.
 */
async function ensureSlotFolder(supplier: Supplier, label: SupplierDocumentLabel): Promise<DriveEntry> {
  await ensureDrive();
  const name = supplierFolderName(supplier);
  if (!name) throw new Error("This supplier has no BP number or company name to name its folder by.");
  if (label === RESTRICTED_SLOT) {
    const root = (await library.list()).find(isRestrictedRoot);
    if (!root) throw new RestrictedFolderUnavailableError();
    return ensureFolder(root.id, name, (entries) => findSupplierFolder(entries, supplier));
  }
  const folder = await ensureFolder(null, name, (entries) =>
    findSupplierFolder(entries.filter((e) => e.isFolder), supplier),
  );
  return ensureFolder(folder.id, label, (entries) =>
    entries.find((e) => e.isFolder && slotOfFolder(e.name) === label),
  );
}

/** Upload one file into a supplier's slot. A clashing name lands as "Name 1.pdf". */
export async function addSupplierDocument(
  supplier: Supplier,
  label: SupplierDocumentLabel,
  file: File,
  onProgress?: UploadProgress,
): Promise<DriveEntry> {
  const slot = await ensureSlotFolder(supplier, label);
  return library.upload(slot.id, file, onProgress);
}

/** Move a file into another of the supplier's slots. */
export async function moveSupplierDocument(
  supplier: Supplier,
  itemId: string,
  label: SupplierDocumentLabel,
): Promise<DriveEntry> {
  const slot = await ensureSlotFolder(supplier, label);
  return library.move(itemId, slot.id);
}

/** Rename a file; null when the name didn't change. */
export async function renameSupplierDocument(
  itemId: string,
  newName: string,
  currentName: string,
): Promise<DriveEntry | null> {
  await ensureDrive();
  return library.rename(itemId, newName, { currentName });
}

/** Delete a file — to the PMO site's recycle bin. */
export async function deleteSupplierDocument(itemId: string): Promise<void> {
  await ensureDrive();
  return library.remove(itemId);
}

/** A file's bytes, for Download. */
export async function downloadSupplierDocument(itemId: string): Promise<Blob> {
  await ensureDrive();
  return library.download(itemId);
}

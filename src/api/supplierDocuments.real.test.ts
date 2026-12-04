import { beforeEach, describe, expect, it, vi } from "vitest";

// =============================================================================
// Supplier Documents at the REQUEST level, USE_MOCK forced off. What matters:
// the drive is looked up from the LIBRARY's list id, once; every read and
// write is `/drives/{id}/…` and never `/sites/…/drive` (that shape would
// lock the PMO site's own library for somebody this one leaves out); folders
// are made with `fail` and a clash re-reads; uploads `rename`; W-9s go under
// the top-level W-9 folder, which ARC never creates.
// =============================================================================

const graphFetch = vi.hoisted(() => vi.fn());
const graphFetchAll = vi.hoisted(() => vi.fn());
const uploadToDriveTarget = vi.hoisted(() => vi.fn());
const listId = vi.hoisted(() => ({ value: "lib-list-id" as string | undefined }));

vi.mock("./graph", () => {
  class GraphError extends Error {
    constructor(
      public status: number,
      public statusText: string,
      public body: string,
      public url: string,
    ) {
      super(`Graph ${status} ${statusText} at ${url}: ${body}`);
    }
  }
  return { graphFetch, graphFetchAll, GraphError };
});

vi.mock("./projectFiles", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./projectFiles")>();
  return { ...actual, uploadToDriveTarget };
});

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return {
    ...actual,
    USE_MOCK: false,
    get SP_SUPPLIER_DOCUMENTS_LIST_ID() {
      return listId.value;
    },
  };
});

import { GraphError } from "./graph";
import { SITES } from "./config";
import type { Supplier } from "@/types/task";
import {
  __resetSupplierDocumentsForTests,
  addSupplierDocument,
  moveSupplierDocument,
  readSupplierDocuments,
  RestrictedFolderUnavailableError,
  SupplierDocumentsNotSetUpError,
} from "./supplierDocuments";

const DRIVE = "/drives/drive-1";
const supplier = { id: 1, companyName: "Lakeview Castings", businessPartnerNumber: "500101" } as Supplier;

function child(id: string, name: string, folder = true) {
  return {
    id,
    name,
    webUrl: `https://example.test/${id}`,
    size: 1,
    lastModifiedDateTime: "2026-12-01T12:00:00Z",
    ...(folder ? { folder: { childCount: 0 } } : { file: {} }),
  };
}

function lookupOnly(url: string) {
  if (url.includes("/drive?$select=id")) return { id: "drive-1" };
  throw new Error(`unexpected ${url}`);
}

// A BLOCK body — a returned mock would run as the test's cleanup.
beforeEach(() => {
  graphFetch.mockReset();
  graphFetchAll.mockReset();
  uploadToDriveTarget.mockReset();
  listId.value = "lib-list-id";
  __resetSupplierDocumentsForTests();
  graphFetch.mockImplementation(async (url: string) => lookupOnly(url));
});

describe("Supplier Documents (real mode)", () => {
  it("looks the drive up from the library's list id, once, and reads by /drives/{id}", async () => {
    graphFetchAll.mockImplementation(async (url: string) => {
      if (url.startsWith(`${DRIVE}/root/children`))
        return [child("w9", "W-9"), child("sup", "500101 - Lakeview Castings")];
      if (url.startsWith(`${DRIVE}/items/sup/children`)) return [child("nda", "NDA")];
      if (url.startsWith(`${DRIVE}/items/nda/children`)) return [child("f1", "Mutual.pdf", false)];
      if (url.startsWith(`${DRIVE}/items/w9/children`)) return [child("w9sup", "500101 - Lakeview")];
      if (url.startsWith(`${DRIVE}/items/w9sup/children`)) return [child("t1", "W-9 2026.pdf", false)];
      throw new Error(`unexpected ${url}`);
    });
    const docs = await readSupplierDocuments(supplier);
    await readSupplierDocuments(supplier);

    expect(docs.slots[0].files.map((f) => f.name)).toEqual(["Mutual.pdf"]);
    const w9 = docs.slots.find((s) => s.label === "W-9")!;
    expect(w9.available).toBe(true);
    expect(w9.files.map((f) => f.name)).toEqual(["W-9 2026.pdf"]);
    const lookups = graphFetch.mock.calls.filter(([u]) => String(u).includes("/drive?"));
    expect(lookups).toEqual([[`/sites/${SITES.pmo}/lists/lib-list-id/drive?$select=id`]]);
    for (const [url] of graphFetchAll.mock.calls) {
      expect(String(url).startsWith(`${DRIVE}/`)).toBe(true);
      expect(String(url)).not.toMatch(/\/sites\/[^/]+\/drive/);
    }
  });

  it("makes the supplier's folder and the slot with conflictBehavior fail, then uploads with rename", async () => {
    graphFetchAll.mockResolvedValue([]);
    const posts: Array<{ url: string; body: Record<string, unknown> }> = [];
    graphFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        posts.push({ url, body });
        return child(body.name === "NDA" ? "slot" : "sup", String(body.name));
      }
      return lookupOnly(url);
    });
    uploadToDriveTarget.mockResolvedValue(child("up", "Mutual NDA.pdf", false));

    await addSupplierDocument(supplier, "NDA", new File(["x"], "Mutual NDA.pdf"));

    expect(posts).toEqual([
      {
        url: `${DRIVE}/root/children`,
        body: { name: "500101 - Lakeview Castings", folder: {}, "@microsoft.graph.conflictBehavior": "fail" },
      },
      {
        url: `${DRIVE}/items/sup/children`,
        body: { name: "NDA", folder: {}, "@microsoft.graph.conflictBehavior": "fail" },
      },
    ]);
    expect(uploadToDriveTarget).toHaveBeenCalledWith(
      `${DRIVE}/items/slot:/Mutual%20NDA.pdf:`,
      expect.any(File),
      expect.objectContaining({ conflict: "rename" }),
    );
  });

  it("puts a W-9 in the supplier's folder under the top-level W-9 folder", async () => {
    graphFetchAll.mockImplementation(async (url: string) => {
      if (url.startsWith(`${DRIVE}/root/children`)) return [child("w9", "W-9")];
      if (url.startsWith(`${DRIVE}/items/w9/children`)) return [];
      throw new Error(`unexpected ${url}`);
    });
    const posts: Array<{ url: string; body: Record<string, unknown> }> = [];
    graphFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as Record<string, unknown>;
        posts.push({ url, body });
        return child("w9sup", String(body.name));
      }
      return lookupOnly(url);
    });
    uploadToDriveTarget.mockResolvedValue(child("up", "W-9 2026.pdf", false));

    await addSupplierDocument(supplier, "W-9", new File(["x"], "W-9 2026.pdf"));

    expect(posts).toEqual([
      {
        url: `${DRIVE}/items/w9/children`,
        body: { name: "500101 - Lakeview Castings", folder: {}, "@microsoft.graph.conflictBehavior": "fail" },
      },
    ]);
    expect(uploadToDriveTarget.mock.calls[0][0]).toBe(`${DRIVE}/items/w9sup:/W-9%202026.pdf:`);
  });

  it("never creates the top-level W-9 folder: no folder, no W-9 upload", async () => {
    graphFetchAll.mockImplementation(async (url: string) => {
      if (url.startsWith(`${DRIVE}/root/children`)) return [child("sup", "500101 - Lakeview")];
      throw new Error(`unexpected ${url}`);
    });

    await expect(addSupplierDocument(supplier, "W-9", new File(["x"], "W-9.pdf"))).rejects.toBeInstanceOf(
      RestrictedFolderUnavailableError,
    );
    expect(graphFetch.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === "POST")).toBe(false);
    expect(uploadToDriveTarget).not.toHaveBeenCalled();
  });

  it("reads the W-9 slot as unavailable when the W-9 folder can't be seen", async () => {
    graphFetchAll.mockImplementation(async (url: string) => {
      if (url.startsWith(`${DRIVE}/root/children`)) return [child("sup", "500101 - Lakeview")];
      if (url.startsWith(`${DRIVE}/items/sup/children`)) return [];
      throw new Error(`unexpected ${url}`);
    });
    const docs = await readSupplierDocuments(supplier);
    expect(docs.slots.filter((s) => !s.available).map((s) => s.label)).toEqual(["W-9"]);
  });

  it("uses the folder somebody else made a moment ago instead of failing", async () => {
    let rootReads = 0;
    graphFetchAll.mockImplementation(async (url: string) => {
      if (url.startsWith(`${DRIVE}/root/children`)) {
        rootReads++;
        return rootReads === 1 ? [] : [child("theirs", "500101 - Lakeview")];
      }
      if (url.startsWith(`${DRIVE}/items/theirs/children`)) return [child("slot", "NDA")];
      throw new Error(`unexpected ${url}`);
    });
    graphFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        throw new GraphError(409, "Conflict", JSON.stringify({ error: { code: "nameAlreadyExists" } }), url);
      }
      return lookupOnly(url);
    });
    uploadToDriveTarget.mockResolvedValue(child("up", "a.pdf", false));

    await addSupplierDocument(supplier, "NDA", new File(["x"], "a.pdf"));

    expect(uploadToDriveTarget.mock.calls[0][0]).toBe(`${DRIVE}/items/slot:/a.pdf:`);
  });

  it("moves a file by its parentReference, refusing a clash", async () => {
    graphFetchAll.mockImplementation(async (url: string) => {
      if (url.startsWith(`${DRIVE}/root/children`)) return [child("sup", "500101 - Lakeview")];
      if (url.startsWith(`${DRIVE}/items/sup/children`)) return [child("misc", "Miscellaneous")];
      throw new Error(`unexpected ${url}`);
    });
    const patches: Array<{ url: string; body: unknown }> = [];
    graphFetch.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") {
        patches.push({ url, body: JSON.parse(String(init.body)) });
        return child("f1", "a.pdf", false);
      }
      return lookupOnly(url);
    });

    await moveSupplierDocument(supplier, "f1", "Miscellaneous");

    expect(patches).toEqual([
      {
        url: `${DRIVE}/items/f1`,
        body: { parentReference: { id: "misc" }, "@microsoft.graph.conflictBehavior": "fail" },
      },
    ]);
  });

  it("says it isn't set up when the library's id is missing", async () => {
    listId.value = undefined;
    await expect(readSupplierDocuments(supplier)).rejects.toBeInstanceOf(SupplierDocumentsNotSetUpError);
    expect(graphFetch).not.toHaveBeenCalled();
  });
});

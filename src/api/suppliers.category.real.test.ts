import { describe, it, expect, vi, beforeEach } from "vitest";

// =============================================================================
// Supplier Category (2026-12-03) in REAL mode — invisible from the mock
// branch. The column came from the one-time set-supplier-categories.ps1, which
// runs separately from any deploy, so a list without it must still load:
// selecting a missing column 400s the whole read.
// =============================================================================

const graphFetch = vi.hoisted(() => vi.fn());
const graphFetchAll = vi.hoisted(() => vi.fn());

vi.mock("./graph", () => {
  class GraphError extends Error {
    constructor(
      public status: number,
      message = `Graph ${status}`,
    ) {
      super(message);
    }
  }
  return { graphFetch, graphFetchAll, GraphError, SessionExpiredError: class extends Error {} };
});

vi.mock("./siteUsers", () => ({
  ensureLookupIds: vi.fn(async (_url: string, people: unknown[]) => people),
  listSiteUserDirectory: vi.fn(async () => new Map()),
  resolvePeopleLookupIds: vi.fn(async (_site: string, _url: string, people: unknown[]) => people),
  resolvePersonLookupId: vi.fn(async () => null),
}));

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, USE_MOCK: false, SP_SUPPLIERS_LIST_ID: "suppliers-list" };
});

import { GraphError } from "./graph";
import {
  __resetSupplierCategoryColumn,
  createSupplier,
  listSupplierCategoryChoices,
  listSuppliers,
  supplierCategoryAvailable,
  updateSupplierDetails,
} from "./suppliers";
import { SUPPLIER_CATEGORIES, type SupplierInput } from "@/types/task";

const ROW = {
  id: "25",
  fields: { CompanyName: "Acme", BusinessPartnerNumber: "100001", Category: "Turning Parts", CoreCompetency: ["Spring"] },
};

const INPUT: SupplierInput = {
  companyName: "Acme",
  businessPartnerNumber: "100001",
  address: "",
  website: "",
  status: null,
  primarySupplyFocus: "",
  panelsOnly: false,
  category: "Turning Parts",
  assignedBuyer: null,
  watchers: [],
};

const missingColumn = () => new (GraphError as unknown as new (s: number) => Error)(400);
const lastPatch = () => JSON.parse(graphFetch.mock.calls.find((c) => c[1]?.method === "PATCH")![1].body);

beforeEach(() => {
  graphFetch.mockReset();
  graphFetchAll.mockReset();
  __resetSupplierCategoryColumn();
});

describe("Supplier Category (real mode)", () => {
  it("reads Category with the list, beside the Sub-Categories", async () => {
    graphFetchAll.mockResolvedValue([ROW]);
    const [supplier] = await listSuppliers();
    expect(supplier.category).toBe("Turning Parts");
    expect(supplier.coreCompetencies).toEqual(["Spring"]);
    expect(graphFetchAll.mock.calls[0][0]).toContain(",Category)");
  });

  it("still loads the list when the column doesn't exist yet, and remembers", async () => {
    graphFetchAll.mockRejectedValueOnce(missingColumn()).mockResolvedValue([ROW]);
    const suppliers = await listSuppliers();
    expect(suppliers).toHaveLength(1);
    expect(graphFetchAll.mock.calls[1][0]).not.toContain(",Category");
    expect(supplierCategoryAvailable()).toBe(false);

    await listSuppliers();
    expect(graphFetchAll).toHaveBeenCalledTimes(3);
    expect(graphFetchAll.mock.calls[2][0]).not.toContain(",Category");
  });

  it("does not read a refusal as a missing column", async () => {
    graphFetchAll.mockRejectedValue(new (GraphError as unknown as new (s: number) => Error)(403));
    await expect(listSuppliers()).rejects.toThrow();
    expect(graphFetchAll).toHaveBeenCalledTimes(1);
    expect(supplierCategoryAvailable()).toBe(true);
  });

  it("writes the Category as a plain string, and null to clear it", async () => {
    graphFetch.mockResolvedValue(ROW);
    const current = { ...(await listSuppliersOnce()) };
    await updateSupplierDetails(current, { category: "Connectors" });
    expect(lastPatch()).toEqual({ Category: "Connectors" });

    graphFetch.mockClear();
    graphFetch.mockResolvedValue(ROW);
    await updateSupplierDetails(current, { category: null });
    expect(lastPatch()).toEqual({ Category: null });
  });

  it("creates with the Category, and leaves it out of the POST when blank", async () => {
    graphFetch.mockResolvedValue(ROW);
    await createSupplier(INPUT);
    expect(JSON.parse(graphFetch.mock.calls[0][1].body).fields.Category).toBe("Turning Parts");

    graphFetch.mockClear();
    await createSupplier({ ...INPUT, category: null });
    expect(JSON.parse(graphFetch.mock.calls[0][1].body).fields).not.toHaveProperty("Category");
  });

  it("refuses a Category write while the column is missing, naming the script", async () => {
    graphFetchAll.mockRejectedValueOnce(missingColumn()).mockResolvedValue([ROW]);
    const [current] = await listSuppliers();
    await expect(updateSupplierDetails(current, { category: "Spring" })).rejects.toThrow(
      /set-supplier-categories\.ps1/,
    );
    expect(graphFetch).not.toHaveBeenCalled();
  });

  it("offers the column's live choices, the built-in list when it can't be read", async () => {
    graphFetch.mockResolvedValueOnce({ value: [{ name: "Category", choice: { choices: ["Turning Parts", "New One"] } }] });
    await expect(listSupplierCategoryChoices()).resolves.toEqual(["Turning Parts", "New One"]);
    graphFetch.mockResolvedValueOnce({ value: [] });
    await expect(listSupplierCategoryChoices()).resolves.toEqual([...SUPPLIER_CATEGORIES]);
  });
});

async function listSuppliersOnce() {
  graphFetchAll.mockResolvedValueOnce([ROW]);
  const [s] = await listSuppliers();
  return s;
}

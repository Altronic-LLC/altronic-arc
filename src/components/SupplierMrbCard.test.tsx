import { describe, expect, it, vi, beforeEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { MrbEntry, Supplier } from "@/types/task";
import { renderWithProviders } from "@/test/render";
import { GraphError } from "@/api/graph";
import { SupplierMrbCard, SUPPLIER_MRB_INITIAL_ROWS } from "./SupplierMrbCard";

// The card reads the MRB register through useMrbEntries; that is the one
// thing mocked. The matching runs for real (lib/supplierMrb.ts).
const mrb = vi.hoisted(() => ({
  state: { data: [] as MrbEntry[], isLoading: false, error: null as unknown },
  refetch: vi.fn(),
}));
vi.mock("@/hooks/useMrb", () => ({
  useMrbEntries: () => ({ ...mrb.state, refetch: mrb.refetch }),
}));

function supplier(id: number, companyName: string, bp: string): Supplier {
  return { id, title: `${bp}-${companyName}`, companyName, businessPartnerNumber: bp } as Supplier;
}

const LAKEVIEW = supplier(1, "Lakeview Castings, Inc.", "500101");
const SUPPLIERS = [LAKEVIEW, supplier(2, "Bright Plating", "500102")];

function entry(id: number, extra: Partial<MrbEntry>): MrbEntry {
  return {
    id,
    sapNumber: `SAP-${id}`,
    mrbDate: new Date("2026-06-01T12:00:00Z"),
    oldPartNumber: "",
    quantity: 1,
    description: `Part ${id}`,
    reason: "",
    whereCaused: "Vendor",
    disposition: "",
    vendorName: "Lakeview Castings",
    pricePerUnit: null,
    pricePerIssue: null,
    notes: "",
    panelDepartment: false,
    comments: [],
    watchers: [],
    dataFormat: "Current",
    sourceYear: 2026,
    provenance: {},
    hasAttachments: false,
    createdAt: new Date(),
    modifiedAt: new Date(),
    ...extra,
  };
}

/** The desktop table of one section, found by its heading. */
function sectionTable(title: RegExp): HTMLElement {
  const heading = screen.getByRole("heading", { name: title });
  const section = heading.closest("div.rounded-lg") as HTMLElement;
  return within(section).getByRole("table");
}

function sapNumbersIn(table: HTMLElement): string[] {
  return within(table)
    .getAllByRole("link")
    .map((a) => a.textContent ?? "");
}

beforeEach(() => {
  mrb.state = { data: [], isLoading: false, error: null };
  mrb.refetch.mockReset();
});

describe("SupplierMrbCard", () => {
  it("shows Where Caused: Vendor first, then the other categories below", () => {
    mrb.state.data = [
      entry(1, { whereCaused: "Handling" }),
      entry(2, { whereCaused: "Vendor", mrbDate: new Date("2026-02-01T12:00:00Z") }),
      entry(3, { whereCaused: "Vendor", mrbDate: new Date("2026-05-01T12:00:00Z") }),
      entry(4, { whereCaused: "Operator Error", vendorName: "500101 Lakeview Castings, Inc." }),
      entry(5, { whereCaused: "Vendor", vendorName: "Bright Plating" }),
    ];
    renderWithProviders(<SupplierMrbCard supplier={LAKEVIEW} suppliers={SUPPLIERS} />);

    const headings = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(["Caused by the vendor (2)", "Other categories — for reference (2)"]);

    expect(sapNumbersIn(sectionTable(/caused by the vendor/i))).toEqual(["SAP-3", "SAP-2"]);
    expect(sapNumbersIn(sectionTable(/other categories/i))).toEqual(["SAP-1", "SAP-4"]);
    // Bright Plating's entry is another supplier's.
    expect(screen.queryByText("SAP-5")).toBeNull();
    expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent("MRB (4)");
  });

  it("names the spellings it matched", () => {
    mrb.state.data = [entry(1, {}), entry(2, { vendorName: "500101 Lakeview Castings, Inc." })];
    renderWithProviders(<SupplierMrbCard supplier={LAKEVIEW} suppliers={SUPPLIERS} />);
    const note = screen.getByText(/Matched as:/);
    expect(note).toHaveTextContent("“Lakeview Castings”");
    expect(note).toHaveTextContent("“500101 Lakeview Castings, Inc.”");
  });

  it("caps each table and offers Show all", async () => {
    mrb.state.data = Array.from({ length: SUPPLIER_MRB_INITIAL_ROWS + 1 }, (_, i) => entry(i + 1, {}));
    renderWithProviders(<SupplierMrbCard supplier={LAKEVIEW} suppliers={SUPPLIERS} />);
    const table = sectionTable(/caused by the vendor/i);
    expect(within(table).getAllByRole("link")).toHaveLength(SUPPLIER_MRB_INITIAL_ROWS);
    await userEvent.click(screen.getByText(/— show all/));
    expect(within(sectionTable(/caused by the vendor/i)).getAllByRole("link")).toHaveLength(
      SUPPLIER_MRB_INITIAL_ROWS + 1,
    );
  });

  it("says so when no entry names the supplier", () => {
    mrb.state.data = [entry(1, { vendorName: "Bright Plating" })];
    renderWithProviders(<SupplierMrbCard supplier={LAKEVIEW} suppliers={SUPPLIERS} />);
    expect(screen.getByText("No MRB entries name this supplier.")).toBeInTheDocument();
  });

  it("explains a refused MRB list instead of showing none", () => {
    mrb.state.error = new GraphError(403, "Forbidden", '{"error":{"code":"accessDenied"}}', "https://graph.microsoft.com/v1.0/sites/x/lists/y/items");
    renderWithProviders(<SupplierMrbCard supplier={LAKEVIEW} suppliers={SUPPLIERS} />);
    expect(screen.getByText(/MRB Data/)).toBeInTheDocument();
    expect(screen.queryByText("No MRB entries name this supplier.")).toBeNull();
  });

  it("says it couldn't load on any other failure, with a retry", async () => {
    mrb.state.error = new Error("Graph 500");
    renderWithProviders(<SupplierMrbCard supplier={LAKEVIEW} suppliers={SUPPLIERS} />);
    expect(screen.getByText("Couldn't load the MRB register.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(mrb.refetch).toHaveBeenCalled();
  });
});

import { describe, expect, it } from "vitest";
import type { MrbEntry, Supplier } from "@/types/task";
import {
  mrbForSupplier,
  splitLeadingVendorNumber,
  summarizeMrb,
  supplierMatcher,
  supplierNameSuggestions,
  vendorNameKey,
  whereCausedRank,
} from "./supplierMrb";

// Invented companies and numbers — shaped like the live data (2026-12-01),
// not copied from it.

function supplier(id: number, companyName: string, bp = "", status: Supplier["status"] = "Active"): Supplier {
  return {
    id,
    title: `${bp}-${companyName}`,
    companyName,
    businessPartnerNumber: bp,
    status,
  } as Supplier;
}

function entry(id: number, vendorName: string, extra: Partial<MrbEntry> = {}): MrbEntry {
  return {
    id,
    sapNumber: `S-${id}`,
    mrbDate: new Date("2026-06-01T12:00:00Z"),
    oldPartNumber: "",
    quantity: 1,
    description: "",
    reason: "",
    whereCaused: "Vendor",
    disposition: "",
    vendorName,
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

const SUPPLIERS = [
  supplier(1, "Lakeview Castings, Inc.", "500101"),
  supplier(2, "Bright Plating Specialists, Inc.", "500102"),
  supplier(3, "A Plus Coaters", "500103"),
  supplier(4, "Seven Hills Manufacturing", "500104"),
  supplier(5, "Northwind Circuits", "500105"),
  supplier(6, "Northwind Cables", "500106"),
  supplier(7, "TQI, Inc.", "0000500107"),
];

describe("vendorNameKey", () => {
  it("drops case, punctuation and company suffixes", () => {
    expect(vendorNameKey("Lakeview Castings, Inc.")).toBe("LAKEVIEWCASTINGS");
    expect(vendorNameKey("LAKEVIEW CASTINGS")).toBe("LAKEVIEWCASTINGS");
  });

  it("reads Mfg as Manufacturing and joins the words", () => {
    expect(vendorNameKey("Seven Hills Mfg.")).toBe(vendorNameKey("Seven Hills Manufacturing"));
    expect(vendorNameKey("APlus Coaters")).toBe(vendorNameKey("A Plus Coaters"));
  });

  it("is empty for a name with nothing left in it", () => {
    expect(vendorNameKey("-")).toBe("");
    expect(vendorNameKey("Inc.")).toBe("");
    expect(vendorNameKey(null)).toBe("");
  });
});

describe("splitLeadingVendorNumber", () => {
  it("splits a legacy 'number name' vendor", () => {
    expect(splitLeadingVendorNumber("500101 Lakeview Castings, Inc.")).toEqual({
      bp: "500101",
      rest: "Lakeview Castings, Inc.",
    });
  });

  it("leaves a name that only starts with a digit alone", () => {
    expect(splitLeadingVendorNumber("3M Company")).toEqual({ bp: null, rest: "3M Company" });
    expect(splitLeadingVendorNumber("1234 Short")).toEqual({ bp: null, rest: "1234 Short" });
  });
});

describe("supplierMatcher", () => {
  const match = supplierMatcher(SUPPLIERS);

  it("matches the BP number a legacy vendor name starts with", () => {
    expect(match("500102 Bright Plating Specialists, Inc.")).toBe(2);
    expect(match("500102 - whatever the text says")).toBe(2);
  });

  it("ignores SAP's zero padding on the supplier's BP number", () => {
    expect(match("500107 TQI, Inc.")).toBe(7);
  });

  it("lets a BP number decide over the name after it", () => {
    expect(match("500101 Bright Plating Specialists")).toBe(1);
  });

  it("falls back to the name when the number matches nobody", () => {
    expect(match("999999 Lakeview Castings")).toBe(1);
  });

  it("matches a typed name, whatever its suffixes and spacing", () => {
    expect(match("LAKEVIEW CASTINGS")).toBe(1);
    expect(match("Aplus Coaters")).toBe(3);
    expect(match("Seven Hills Mfg")).toBe(4);
  });

  it("matches a shortened name when only one supplier starts with it", () => {
    expect(match("Bright Plating")).toBe(2);
    expect(match("Lakeview")).toBe(1);
  });

  it("matches NOTHING when two suppliers start with the name", () => {
    expect(match("Northwind")).toBeNull();
  });

  it("won't prefix-match on fewer than four characters", () => {
    expect(match("TQ")).toBeNull();
    expect(match("L")).toBeNull();
  });

  it("matches nothing for a blank, a dash, or a company not on the list", () => {
    expect(match("")).toBeNull();
    expect(match("-")).toBeNull();
    expect(match("Altronic LLC")).toBeNull();
  });
});

describe("whereCausedRank", () => {
  it("orders Vendor, the declared categories, Unclassified, other, blank", () => {
    const values = ["", "Unclassified (Legacy)", "Something else", "Documentation", "Handling", "Operator Error", "Vendor"];
    const sorted = [...values].sort((a, b) => whereCausedRank(a) - whereCausedRank(b));
    expect(sorted).toEqual([
      "Vendor",
      "Handling",
      "Operator Error",
      "Documentation",
      "Unclassified (Legacy)",
      "Something else",
      "",
    ]);
  });
});

describe("mrbForSupplier", () => {
  const match = supplierMatcher(SUPPLIERS);
  const entries = [
    entry(1, "Lakeview Castings", { mrbDate: new Date("2026-01-01T12:00:00Z") }),
    entry(2, "500101 Lakeview Castings, Inc.", {
      mrbDate: new Date("2026-03-01T12:00:00Z"),
      dataFormat: "Legacy",
    }),
    entry(3, "Lakeview", { whereCaused: "Handling" }),
    entry(4, "Lakeview Castings", { whereCaused: "Unclassified (Legacy)" }),
    entry(5, "Lakeview Castings", { whereCaused: "" }),
    entry(6, "Bright Plating"),
    entry(7, "Lakeview Castings", { whereCaused: "vendor", mrbDate: null }),
  ];

  it("puts Where Caused: Vendor first, newest first, undated last", () => {
    const found = mrbForSupplier(entries, 1, match);
    expect(found.vendorCaused.map((e) => e.id)).toEqual([2, 1, 7]);
  });

  it("puts every other category below, in category order", () => {
    const found = mrbForSupplier(entries, 1, match);
    expect(found.other.map((e) => e.id)).toEqual([3, 4, 5]);
  });

  it("leaves another supplier's entries out", () => {
    const found = mrbForSupplier(entries, 1, match);
    const ids = [...found.vendorCaused, ...found.other].map((e) => e.id);
    expect(ids).not.toContain(6);
  });

  it("lists the spellings that matched, most used first", () => {
    const found = mrbForSupplier(entries, 1, match);
    expect(found.vendorNames[0]).toBe("Lakeview Castings");
    expect(found.vendorNames).toContain("500101 Lakeview Castings, Inc.");
    expect(found.vendorNames).toContain("Lakeview");
  });
});

describe("summarizeMrb", () => {
  it("counts live, undecided and cost, skipping blank prices", () => {
    const summary = summarizeMrb([
      entry(1, "x", { pricePerIssue: 10 }),
      entry(2, "x", { disposition: "Scrap", pricePerIssue: 2.5 }),
      entry(3, "x", { dataFormat: "Legacy", pricePerIssue: null }),
    ]);
    expect(summary).toEqual({ entries: 3, live: 2, needsDisposition: 1, cost: 12.5 });
  });
});

describe("supplierNameSuggestions", () => {
  it("is A–Z, de-duplicated, without archived suppliers or blanks", () => {
    expect(
      supplierNameSuggestions([
        supplier(1, "Zed Corp"),
        supplier(2, "Acme"),
        supplier(3, "Acme"),
        supplier(4, "Old Co", "", "Archive"),
        supplier(5, "  "),
      ]),
    ).toEqual(["Acme", "Zed Corp"]);
  });
});

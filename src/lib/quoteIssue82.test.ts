import { describe, expect, it } from "vitest";
import type { GraphListItem } from "@/types/task";
import type { QuoteAssembly, QuotePdfModel } from "@/types/quote";
import {
  attachQuotePeople,
  buildQuoteAssemblyCreateFields,
  buildQuoteAssemblyUpdateFields,
  buildQuoteCreateFields,
  buildQuoteUpdateFields,
  normalizeLineTable,
  parseLineTable,
  parsePastedCells,
  serializeLineTable,
  toQuote,
  toQuoteAssembly,
  type QuoteAssemblyInput,
} from "./quoteMapper";
import { buildQuotePdfDocument, descriptionCell, looksNumeric } from "./quotePdf";

// =============================================================================
// BusinessIT#82 (Valerie Sweeney, Ray 2026-12-03): line notes and MOQ (both
// printed), a quote lead time and customer data revision (both printed), an
// internal status note, and an internal Assigned person (emailed when
// assigned).
// =============================================================================

function item(fields: Record<string, unknown>): GraphListItem {
  return { id: "7", fields } as GraphListItem;
}

describe("Quotes — the BusinessIT#82 columns, read", () => {
  it("reads lead time, data rev and status note, trimmed / as stored", () => {
    const q = toQuote(
      item({ Title: "IQ-A-0001-R1", LeadTime: " 6–8 weeks ARO ", CustomerDataRev: " Rev C ", StatusNote: "Waiting on Bob" }),
    );
    expect(q.leadTime).toBe("6–8 weeks ARO");
    expect(q.customerDataRev).toBe("Rev C");
    expect(q.statusNote).toBe("Waiting on Bob");
    expect(q.assignedTo).toBeNull();
  });

  it("reads Assigned from the expanded person", () => {
    const q = toQuote(
      item({ AssignedTo: { LookupId: 46, LookupValue: "Keith Brooks", Email: "keith@x.com" }, AssignedToLookupId: "46" }),
    );
    expect(q.assignedTo).toMatchObject({ displayName: "Keith Brooks", email: "keith@x.com", lookupId: 46 });
  });

  it("a bare AssignedToLookupId is a nameless person, named from the directory — or User #n, never nobody", () => {
    const named = toQuote(item({ AssignedToLookupId: "46" }));
    const unknown = toQuote(item({ AssignedToLookupId: "99" }));
    expect(named.assignedTo).toEqual({ displayName: "", lookupId: 46 });
    attachQuotePeople(
      [named, unknown],
      new Map([[46, { displayName: "Keith Brooks", email: "keith@x.com", lookupId: 46 }]]),
    );
    expect(named.assignedTo).toMatchObject({ displayName: "Keith Brooks", email: "keith@x.com" });
    expect(unknown.assignedTo).toMatchObject({ displayName: "User #99", lookupId: 99 });
  });

  it("reads a line's MOQ / Mult as free text, trimmed, and its notes", () => {
    expect(toQuoteAssembly(item({ MOQ: " 100 / 25 ", LineNotes: "Kit" }))).toMatchObject({
      moq: "100 / 25",
      lineNotes: "Kit",
    });
    for (const raw of [undefined, null, "", "  "]) {
      expect(toQuoteAssembly(item({ MOQ: raw })).moq, String(raw)).toBe("");
    }
  });
});

describe("Quotes — the BusinessIT#82 columns, written", () => {
  const base = {
    quoteNumber: "IQ-A-0001-R1",
    quoteBase: "IQ-A-0001",
    rev: 1,
    customerId: 1,
    status: "",
    validityDays: 30,
    contactName: "",
    contactEmail: "",
    budgetary: false,
    budgetaryText: "",
    quoteNotes: "",
    watchers: [],
  };

  it("a create sends lead time, data rev and Assigned (a BARE integer); leaves blanks out", () => {
    const fields = buildQuoteCreateFields({
      ...base,
      leadTime: " 4 weeks ",
      customerDataRev: "Rev B",
      assignedTo: { displayName: "Keith", lookupId: 46 },
    });
    expect(fields).toMatchObject({ LeadTime: "4 weeks", CustomerDataRev: "Rev B", AssignedToLookupId: 46 });
    const blank = buildQuoteCreateFields({ ...base, leadTime: " ", assignedTo: { displayName: "Nobody" } });
    expect(blank).not.toHaveProperty("LeadTime");
    expect(blank).not.toHaveProperty("CustomerDataRev");
    expect(blank).not.toHaveProperty("AssignedToLookupId");
    expect(blank).not.toHaveProperty("StatusNote");
  });

  it("an edit diffs the three text fields — unchanged sends nothing", () => {
    const previous = toQuote(item({ LeadTime: "4 weeks", StatusNote: "x" }));
    expect(buildQuoteUpdateFields({ leadTime: "4 weeks", statusNote: "x" }, previous)).toEqual({});
    expect(buildQuoteUpdateFields({ leadTime: "6 weeks", statusNote: " y ", customerDataRev: "C" }, previous)).toEqual({
      LeadTime: "6 weeks",
      StatusNote: "y",
      CustomerDataRev: "C",
    });
  });

  it("a line create sends MOQ and notes only when set; an edit diffs them", () => {
    const input: QuoteAssemblyInput = {
      quoteId: 1,
      lineNo: 1,
      quotedQty: 1,
      materialCost: null,
      laborCost: null,
      materialOverheadPct: null,
      altronicPartNumber: "A",
      sapPartNumber: "",
      customerPartNumber: "",
      description: "",
      priceBreaks: [],
      targetGM: null,
      manualPrice: null,
      targetPrice: null,
      estimatedEau: null,
      customerPrice: null,
    };
    expect(buildQuoteAssemblyCreateFields(input)).not.toHaveProperty("MOQ");
    expect(buildQuoteAssemblyCreateFields(input)).not.toHaveProperty("LineNotes");
    expect(buildQuoteAssemblyCreateFields({ ...input, moq: " Reel of 3,000 ", lineNotes: "Kit" })).toMatchObject({
      MOQ: "Reel of 3,000",
      LineNotes: "Kit",
    });
    const previous = toQuoteAssembly(item({ MOQ: "100 / 25", LineNotes: "Kit" })) as QuoteAssembly;
    expect(buildQuoteAssemblyUpdateFields({ moq: "100 / 25", lineNotes: "Kit" }, previous)).toEqual({});
    expect(buildQuoteAssemblyUpdateFields({ moq: "", lineNotes: "" }, previous)).toEqual({ MOQ: "", LineNotes: "" });
  });
});

describe("the customer PDF — lead time, data rev, MOQ and line notes are printed", () => {
  it("descriptionCell puts the MOQ and the note under the description", () => {
    expect(descriptionCell({ description: "Module", moq: " ", lineNotes: "" })).toBe("Module");
    expect(descriptionCell({ description: " Module  8 cyl ", moq: " 100 / 25 ", lineNotes: " Kit\nboxed " })).toBe(
      "Module 8 cyl\nMOQ / Mult: 100 / 25\nNote: Kit\nboxed",
    );
  });

  it("prints each, and leaves out what's blank", async () => {
    const model: QuotePdfModel = {
      quoteNumber: "IQ-A-0001-R1",
      rev: 1,
      issueDate: "2026-12-03",
      expiryDate: "2027-01-02",
      customerName: "Acme",
      customerNumber: "",
      contactName: "",
      contactEmail: "",
      customerReference: "",
      customerDataRev: "Drawing 4471-A Rev C",
      leadTime: "6 weeks ARO",
      preparedBy: null,
      assemblies: [
        {
          lineNo: 1,
          altronicPartNumber: "791950-08",
          sapPartNumber: "",
          customerPartNumber: "",
          description: "Module",
          tiers: [{ rangeLabel: "1+", unitPrice: 100 }],
          quotedQty: 1,
          quotedUnitPrice: 100,
          lineTotal: 100,
          moq: "100 / 25",
          lineNotes: "Includes bracket",
          lineTable: { columns: ["Item", "Amount"], rows: [["Test fixture (NRE)", "$4,500.00"]] },
        },
      ],
      budgetary: null,
      quoteTotal: 100,
      quoteNotes: "",
      alternates: [],
    };
    const doc = await buildQuotePdfDocument(model, { compress: false, logoBase64: null });
    const raw = doc.output();
    for (const s of ["LEAD TIME", "6 weeks ARO", "CUSTOMER DATA REVISION", "Drawing 4471-A Rev C", "MOQ / Mult: 100 / 25", "Note: Includes bracket"]) {
      expect(raw, s).toContain(s);
    }
    const bare = (await buildQuotePdfDocument({ ...model, leadTime: "", customerDataRev: "" }, { compress: false, logoBase64: null })).output();
    expect(bare).not.toContain("LEAD TIME");
    expect(bare).not.toContain("CUSTOMER DATA REVISION");
  });
});

describe("a line's notes table", () => {
  it("parses, tidies and round-trips; blank is no table, junk is CORRUPT (never read as empty)", () => {
    expect(parseLineTable("")).toEqual({ table: null, corrupt: false });
    expect(parseLineTable("not json").corrupt).toBe(true);
    expect(parseLineTable('{"rows":[]}').corrupt).toBe(true);
    const t = parseLineTable(
      JSON.stringify({ columns: [" Item ", "Amount", "x", "y", "z"], rows: [["NRE", "$4,500"], ["", ""], [" FAI "]] }),
    );
    expect(t.corrupt).toBe(false);
    // At most 4 columns; rows padded to width; blank rows dropped; trimmed.
    expect(t.table).toEqual({
      columns: ["Item", "Amount", "x", "y"],
      rows: [
        ["NRE", "$4,500", "", ""],
        ["FAI", "", "", ""],
      ],
    });
    expect(parseLineTable(serializeLineTable(t.table)).table).toEqual(t.table);
  });

  it("a table with no filled row is stored as blank", () => {
    expect(serializeLineTable({ columns: ["Item", "Amount"], rows: [["", " "]] })).toBe("");
    expect(normalizeLineTable(null)).toBeNull();
  });

  it("is read from LineNotesTable, sent on create only when filled, and diffed on edit", () => {
    const stored = JSON.stringify({ columns: ["Item", "Amount"], rows: [["NRE", "$4,500"]] });
    const a = toQuoteAssembly(item({ LineNotesTable: stored }));
    expect(a.lineTable).toEqual({ columns: ["Item", "Amount"], rows: [["NRE", "$4,500"]] });
    expect(a.lineTableCorrupt).toBe(false);
    expect(toQuoteAssembly(item({ LineNotesTable: "{" })).lineTableCorrupt).toBe(true);
    expect(buildQuoteAssemblyUpdateFields({ lineTable: a.lineTable }, a)).toEqual({});
    expect(buildQuoteAssemblyUpdateFields({ lineTable: null }, a)).toEqual({ LineNotesTable: "" });
  });

  it("cells pasted from Excel split on tabs and lines", () => {
    expect(parsePastedCells("NRE\t$4,500\r\n\r\nFAI\t$850\n")).toEqual([
      ["NRE", "$4,500"],
      ["FAI", "$850"],
    ]);
  });

  it("an amount column is right-aligned on the PDF; text isn't", () => {
    for (const v of ["$4,500.00", "850", "-1,200", "12.5%", "(300)", "€90"]) expect(looksNumeric(v), v).toBe(true);
    for (const v of ["NRE", "4 weeks", "TBD", ""]) expect(looksNumeric(v), v).toBe(false);
  });

  it("prints under the line on the PDF", async () => {
    const doc = await buildQuotePdfDocument(
      {
        quoteNumber: "IQ-A-0001-R1",
        rev: 1,
        issueDate: "2026-12-03",
        expiryDate: "2027-01-02",
        customerName: "Acme",
        customerNumber: "",
        contactName: "",
        contactEmail: "",
        customerReference: "",
        customerDataRev: "",
        leadTime: "",
        preparedBy: null,
        assemblies: [
          {
            lineNo: 1,
            altronicPartNumber: "A-1",
            sapPartNumber: "",
            customerPartNumber: "",
            description: "Module",
            tiers: [{ rangeLabel: "1+", unitPrice: 100 }],
            quotedQty: 1,
            quotedUnitPrice: 100,
            lineTotal: 100,
            moq: "",
            lineNotes: "",
            lineTable: { columns: ["Item", "Amount"], rows: [["Fixture NRE", "$4,500.00"]] },
          },
        ],
        budgetary: null,
        quoteTotal: 100,
        quoteNotes: "",
        alternates: [],
      },
      { compress: false, logoBase64: null },
    );
    const raw = doc.output();
    for (const s of ["Item", "Amount", "Fixture NRE", "$4,500.00"]) expect(raw, s).toContain(s);
  });
});

describe("a notes table ARC couldn't read is never written over", () => {
  it("refuses the write, naming the column", async () => {
    const { updateQuoteAssemblyFields, LineTableUnreadableError } = await import("@/api/quoteAssemblies");
    const previous = toQuoteAssembly(item({ LineNotesTable: "{" }));
    await expect(updateQuoteAssemblyFields(7, { lineTable: null }, previous)).rejects.toBeInstanceOf(
      LineTableUnreadableError,
    );
  });
});

import { describe, expect, it } from "vitest";
import type { DriveEntry } from "@/api/projectFiles";
import {
  findSupplierFolder,
  folderBpKey,
  groupSupplierDocuments,
  isRestrictedRoot,
  noSupplierDocuments,
  slotOfFolder,
  supplierFolderName,
} from "./supplierDocuments";

// Invented suppliers and files.

function entry(id: string, name: string, isFolder: boolean): DriveEntry {
  return { id, name, webUrl: `https://example.test/${id}`, isFolder, size: 1, lastModified: new Date() };
}

describe("supplierFolderName", () => {
  it("is BP number, then company", () => {
    expect(supplierFolderName({ businessPartnerNumber: "500101", companyName: "Lakeview Castings, Inc." })).toBe(
      "500101 - Lakeview Castings, Inc",
    );
  });

  it("drops what SharePoint refuses in a folder name", () => {
    expect(supplierFolderName({ businessPartnerNumber: "500102", companyName: 'A/B "Plating": Co.' })).toBe(
      "500102 - A B Plating Co",
    );
  });

  it("uses whichever half there is", () => {
    expect(supplierFolderName({ businessPartnerNumber: "", companyName: "Lakeview" })).toBe("Lakeview");
    expect(supplierFolderName({ businessPartnerNumber: "500101", companyName: "" })).toBe("500101");
    expect(supplierFolderName({ businessPartnerNumber: "", companyName: "" })).toBe("");
  });
});

describe("folderBpKey", () => {
  it("reads the number a folder name starts with", () => {
    expect(folderBpKey("500101 - Lakeview")).toBe("500101");
    expect(folderBpKey("500101")).toBe("500101");
    expect(folderBpKey("500101-Lakeview")).toBe("500101");
  });

  it("is null for a name that doesn't start with a number", () => {
    expect(folderBpKey("Lakeview")).toBeNull();
    expect(folderBpKey("3M Company")).toBeNull();
  });
});

describe("findSupplierFolder", () => {
  const folders = [
    entry("f1", "500101 - Lakeview Castings (renamed)", true),
    entry("f2", "Bright Plating", true),
    entry("f3", "500103 - Bright Plating", true),
    entry("x", "500104 - a file.pdf", false),
  ];

  it("finds the folder by BP number, whatever it's called now", () => {
    expect(findSupplierFolder(folders, { businessPartnerNumber: "500101", companyName: "Lakeview Castings" })?.id).toBe(
      "f1",
    );
  });

  it("ignores SAP's zero padding", () => {
    expect(
      findSupplierFolder(folders, { businessPartnerNumber: "0000500101", companyName: "Lakeview" })?.id,
    ).toBe("f1");
  });

  it("never matches a supplier WITH a BP number by name", () => {
    expect(findSupplierFolder(folders, { businessPartnerNumber: "500199", companyName: "Bright Plating" })).toBeNull();
  });

  it("matches a supplier with no BP number by its company name", () => {
    expect(findSupplierFolder(folders, { businessPartnerNumber: "", companyName: "bright plating" })?.id).toBe("f2");
  });

  it("never matches a file", () => {
    expect(findSupplierFolder(folders, { businessPartnerNumber: "500104", companyName: "x" })).toBeNull();
  });

  it("never takes the top-level W-9 folder for a supplier's", () => {
    const top = [entry("w9", "W-9", true)];
    expect(findSupplierFolder(top, { businessPartnerNumber: "", companyName: "W-9" })).toBeNull();
    expect(isRestrictedRoot(entry("w9", "w-9", true))).toBe(true);
    expect(isRestrictedRoot(entry("f", "W-9", false))).toBe(false);
  });
});

describe("slotOfFolder", () => {
  it("is the slot a folder is named for, case-blind", () => {
    expect(slotOfFolder("w-9")).toBe("W-9");
    expect(slotOfFolder(" Quality Certifications ")).toBe("Quality Certifications");
    expect(slotOfFolder("Audit 2025")).toBeNull();
  });
});

describe("groupSupplierDocuments", () => {
  it("puts files in their slots, loose files in Miscellaneous, other folders aside", () => {
    const folder = entry("sup", "500101 - Lakeview", true);
    const children = [entry("nda", "NDA", true), entry("audit", "Audit 2025", true), entry("loose", "notes.pdf", false)];
    const docs = groupSupplierDocuments(folder, children, new Map([["nda", [entry("n1", "Mutual.pdf", false)]]]));
    expect(docs.slots.map((s) => s.label)).toEqual([
      "NDA",
      "W-9",
      "Liability Certification",
      "Quality Certifications",
      "Miscellaneous",
    ]);
    expect(docs.slots[0].files.map((f) => f.name)).toEqual(["Mutual.pdf"]);
    expect(docs.slots[2].folder).toBeNull();
    expect(docs.slots[4].files.map((f) => f.name)).toEqual(["notes.pdf"]);
    expect(docs.otherFolders.map((f) => f.name)).toEqual(["Audit 2025"]);
  });

  it("takes W-9s from the top-level W-9 folder, never a W-9 folder inside the supplier's", () => {
    const folder = entry("sup", "500101 - Lakeview", true);
    const open = entry("openw9", "W-9", true);
    const locked = entry("lockedw9", "500101 - Lakeview", true);
    const docs = groupSupplierDocuments(
      folder,
      [open],
      new Map([["openw9", [entry("x", "readable.pdf", false)]]]),
      { available: true, folder: locked, files: [entry("w", "W-9 2026.pdf", false)] },
    );
    const w9 = docs.slots.find((s) => s.label === "W-9")!;
    expect(w9.folder?.id).toBe("lockedw9");
    expect(w9.files.map((f) => f.name)).toEqual(["W-9 2026.pdf"]);
    expect(w9.available).toBe(true);
    expect(docs.otherFolders.map((f) => f.name)).toEqual(["W-9"]);
  });

  it("marks only the W-9 slot unavailable when the W-9 folder can't be seen", () => {
    const docs = noSupplierDocuments();
    expect(docs.slots.filter((s) => !s.available).map((s) => s.label)).toEqual(["W-9"]);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import type { Supplier } from "@/types/task";

// Mock mode: the demo library (api/supplierDocuments.ts) holds invented files
// for Arrow Electronics. Only the READ can be made to fail, for the refusal.
// `answer` stands in for a person who can't see the W-9 folder.
const failRead = vi.hoisted(() => ({ error: null as unknown, answer: null as unknown }));
vi.mock("@/api/supplierDocuments", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/supplierDocuments")>();
  return {
    ...actual,
    readSupplierDocuments: (s: Supplier) =>
      failRead.error
        ? Promise.reject(failRead.error)
        : failRead.answer
          ? Promise.resolve(failRead.answer)
          : actual.readSupplierDocuments(s),
  };
});

import { __resetSupplierDocumentsForTests } from "@/api/supplierDocuments";
import { noSupplierDocuments } from "@/lib/supplierDocuments";
import { SupplierDocumentsCard } from "./SupplierDocumentsCard";

const ARROW = { id: 25, companyName: "Arrow Electronics", businessPartnerNumber: "103832" } as Supplier;
const NEW_SUPPLIER = { id: 77, companyName: "Lakeview Castings", businessPartnerNumber: "500101" } as Supplier;

function slot(name: string): HTMLElement {
  return screen.getByRole("region", { name });
}

beforeEach(() => {
  failRead.error = null;
  failRead.answer = null;
  __resetSupplierDocumentsForTests();
  vi.restoreAllMocks();
});

describe("SupplierDocumentsCard", () => {
  it("shows each slot's files from the supplier's folder", async () => {
    renderWithProviders(<SupplierDocumentsCard supplier={ARROW} />);
    expect(await within(await screen.findByRole("region", { name: "NDA" })).findByText("Mutual NDA 2026.pdf")).toBeInTheDocument();
    expect(within(slot("W-9")).getByText("W-9 2026.pdf")).toBeInTheDocument();
    expect(within(slot("Liability Certification")).getByText("None yet.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open in sharepoint/i })).toBeInTheDocument();
  });

  it("makes the supplier's folder on the first file added, in the slot it was added to", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupplierDocumentsCard supplier={NEW_SUPPLIER} />);
    await screen.findByRole("region", { name: "NDA" });
    expect(screen.queryByRole("link", { name: /open in sharepoint/i })).not.toBeInTheDocument();

    const input = slot("NDA").querySelector('input[type="file"]') as HTMLInputElement;
    await user.upload(input, new File(["x"], "Mutual NDA.pdf", { type: "application/pdf" }));

    expect(await within(slot("NDA")).findByText("Mutual NDA.pdf")).toBeInTheDocument();
    expect(within(slot("Quality Certifications")).getByText("None yet.")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /open in sharepoint/i })).toBeInTheDocument();
  });

  it("adds a W-9 to the locked W-9 folder", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupplierDocumentsCard supplier={NEW_SUPPLIER} />);
    const w9 = await screen.findByRole("region", { name: "W-9" });
    expect(within(w9).getByRole("heading").getAttribute("title")).toMatch(/Supply Chain and Accounting/);

    await user.upload(
      w9.querySelector('input[type="file"]') as HTMLInputElement,
      new File(["x"], "W-9 2026.pdf", { type: "application/pdf" }),
    );

    expect(await within(slot("W-9")).findByText("W-9 2026.pdf")).toBeInTheDocument();
    expect(within(slot("NDA")).getByText("None yet.")).toBeInTheDocument();
  });

  it("offers nothing to add to W-9 for somebody who can't see the W-9 folder", async () => {
    failRead.answer = noSupplierDocuments();
    renderWithProviders(<SupplierDocumentsCard supplier={ARROW} />);
    const w9 = await screen.findByRole("region", { name: "W-9" });
    expect(within(w9).getByText(/restricted folder for Supply Chain and Accounting/)).toBeInTheDocument();
    expect(within(w9).queryByRole("button", { name: "Add W-9" })).not.toBeInTheDocument();
    expect(within(slot("NDA")).getByRole("button", { name: "Add NDA" })).toBeInTheDocument();
  });

  it("asks before moving a file out of W-9, and doesn't move it on Cancel", async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderWithProviders(<SupplierDocumentsCard supplier={ARROW} />);
    const w9 = await screen.findByRole("region", { name: "W-9" });
    await within(w9).findByText("W-9 2026.pdf");

    await user.click(within(w9).getByRole("button", { name: "Move W-9 2026.pdf" }));
    await user.click(within(w9).getByRole("button", { name: "Miscellaneous" }));

    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/Everyone in PMO will be able to open it/));
    expect(within(slot("W-9")).getByText("W-9 2026.pdf")).toBeInTheDocument();
    expect(within(slot("Miscellaneous")).queryByText("W-9 2026.pdf")).not.toBeInTheDocument();
  });

  it("moves a file to another slot", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SupplierDocumentsCard supplier={ARROW} />);
    const nda = await screen.findByRole("region", { name: "NDA" });
    await within(nda).findByText("Mutual NDA 2026.pdf");

    await user.click(within(nda).getByRole("button", { name: "Move Mutual NDA 2026.pdf" }));
    await user.click(within(nda).getByRole("button", { name: "Miscellaneous" }));

    expect(await within(slot("Miscellaneous")).findByText("Mutual NDA 2026.pdf")).toBeInTheDocument();
    await waitFor(() => expect(within(slot("NDA")).getByText("None yet.")).toBeInTheDocument());
  });

  it("says so when the library refuses, rather than showing empty slots", async () => {
    failRead.error = Object.assign(new Error("Graph 403 Forbidden"), {
      status: 403,
      body: JSON.stringify({ error: { code: "accessDenied" } }),
    });
    renderWithProviders(<SupplierDocumentsCard supplier={ARROW} />);
    expect(await screen.findByText(/don't have access to the Supplier Documents library/i)).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "NDA" })).not.toBeInTheDocument();
  });

  it("offers to try again on any other failure", async () => {
    failRead.error = new Error("Graph 500");
    renderWithProviders(<SupplierDocumentsCard supplier={ARROW} />);
    expect(await screen.findByText(/couldn't load this supplier's documents/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

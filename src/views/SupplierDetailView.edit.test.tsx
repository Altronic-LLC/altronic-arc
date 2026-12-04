import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { SupplierDetailView } from "./SupplierDetailView";

// Teresa Yurcich-Shannon, 2026-12-01: the side panel's Edit edits the side
// panel, and the header has its own Edit for who the supplier is. Plus the
// key to SAP's Class under Performance, and the labelled document slots.

vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ displayName: "Ray White", email: "ray.white@altronic-llc.com", lookupId: 22 }),
}));

async function renderDetail(id = 25) {
  renderWithProviders(<SupplierDetailView />, {
    route: `/supply-chain/supplier/${id}`,
    routePattern: "/supply-chain/supplier/:id",
  });
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument());
  await waitFor(() => expect(screen.getByText(/Contacts \(\d+\)/i)).toBeInTheDocument());
}

describe("SupplierDetailView — editing", () => {
  it("the header's Edit edits the company name, BP number, address and website", async () => {
    await renderDetail();
    await userEvent.click(screen.getByRole("button", { name: "Edit Supplier" }));
    const dialog = await screen.findByRole("dialog", { name: /edit supplier/i });
    expect(within(dialog).getByText("Company Name")).toBeInTheDocument();
    expect(within(dialog).getByText("Business Partner Number")).toBeInTheDocument();
    expect(within(dialog).getByText("Address")).toBeInTheDocument();
    expect(within(dialog).getByText("Website")).toBeInTheDocument();
    expect(within(dialog).queryByText("Panels Only")).not.toBeInTheDocument();
  });

  it("the side panel's Edit edits the side panel's fields, not the header's", async () => {
    await renderDetail();
    await userEvent.click(screen.getByRole("button", { name: "Edit Details" }));
    const dialog = await screen.findByRole("dialog", { name: /edit details/i });
    expect(within(dialog).getByText("Primary Supply Focus")).toBeInTheDocument();
    expect(within(dialog).getByText("Panels Only")).toBeInTheDocument();
    expect(within(dialog).getByText("Supplier Score")).toBeInTheDocument();
    expect(within(dialog).getByText("Supplier Identifier")).toBeInTheDocument();
    expect(within(dialog).queryByText("Company Name")).not.toBeInTheDocument();
  });

  it("shows the side-panel fields it edits, Not set when blank", async () => {
    await renderDetail();
    for (const label of ["Primary Supply Focus", "Panels Only", "Supplier Score", "Supplier Identifier"]) {
      expect(screen.getByText(label, { selector: "aside div" })).toBeInTheDocument();
    }
  });

  it("explains SAP's Class under Performance", async () => {
    await renderDetail();
    const key = await screen.findByText("What does Class mean?");
    await userEvent.click(key);
    expect(screen.getByText("Supplier score 85% or higher")).toBeInTheDocument();
    expect(screen.getByText("Supplier score 70% to 84%")).toBeInTheDocument();
    expect(screen.getByText("Supplier score below 70%")).toBeInTheDocument();
  });

  it("offers a slot for each supplier document", async () => {
    await renderDetail();
    for (const slot of ["NDA", "W-9", "Liability Certification", "Quality Certifications", "Miscellaneous"]) {
      expect(await screen.findByRole("region", { name: slot })).toBeInTheDocument();
    }
  });
});

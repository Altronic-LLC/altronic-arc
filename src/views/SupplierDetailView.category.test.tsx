import { describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { SupplierDetailView } from "./SupplierDetailView";
import { listSuppliers } from "@/api/suppliers";

// Category + Sub-Category in the side panel (Teresa Yurcich-Shannon's
// categories, 2026-12-03). Sub-Category is the CoreCompetency column, renamed.

vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({ displayName: "Ray White", email: "ray.white@altronic-llc.com", lookupId: 22 }),
}));

async function renderDetail(id = 25) {
  renderWithProviders(<SupplierDetailView />, {
    route: `/supply-chain/supplier/${id}`,
    routePattern: "/supply-chain/supplier/:id",
  });
  await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument());
}

/** The side-panel field under `label`. */
function sidebarField(label: string): HTMLElement {
  const aside = screen.getByRole("complementary");
  const heading = within(aside).getByText(label, { selector: "div" });
  return heading.parentElement as HTMLElement;
}

describe("SupplierDetailView — Category and Sub-Category", () => {
  it("shows the Category and the Sub-Categories, and no Core Competency", async () => {
    await renderDetail();
    expect(within(sidebarField("Category")).getByText("Integrated Circuits (IC)")).toBeInTheDocument();
    expect(within(sidebarField("Sub-Category")).getByText("Capacitors")).toBeInTheDocument();
    expect(screen.queryByText("Core Competency")).not.toBeInTheDocument();
  });

  it("saves a Category the moment it is picked", async () => {
    await renderDetail();
    await userEvent.click(within(sidebarField("Category")).getByRole("button", { name: /Integrated Circuits/ }));
    await userEvent.click(await screen.findByRole("option", { name: "Turning Parts" }));
    await waitFor(async () => {
      const arrow = (await listSuppliers()).find((s) => s.id === 25)!;
      expect(arrow.category).toBe("Turning Parts");
      // The Sub-Categories are untouched.
      expect(arrow.coreCompetencies).toEqual(["Capacitors"]);
    });
  });
});

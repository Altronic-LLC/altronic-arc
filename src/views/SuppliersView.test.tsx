import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { SuppliersView } from "./SuppliersView";

async function renderList(search = "") {
  const result = renderWithProviders(<SuppliersView />, {
    route: `/supply-chain/suppliers${search}`,
    routePattern: "/supply-chain/suppliers",
  });
  await waitFor(() => expect(screen.getByRole("table")).toBeInTheDocument());
  return result;
}

function filterTrigger(label: string): HTMLElement {
  const bar = screen.getByRole("search", { name: /supplier filters/i });
  const field = within(bar).getByText(label).closest("label") as HTMLElement;
  return field.querySelector('[aria-haspopup="listbox"]') as HTMLElement;
}

describe("SuppliersView", () => {
  it("lists suppliers alphabetically", async () => {
    await renderList();
    const rows = screen.getAllByRole("row").slice(1);
    expect(within(rows[0]).getByText("Arrow Electronics – 103832")).toBeInTheDocument();
  });

  it("searches by company name and BP number", async () => {
    await renderList();
    await userEvent.type(screen.getByPlaceholderText(/company name, bp number/i), "103836");
    await waitFor(() =>
      expect(screen.queryByText("Arrow Electronics – 103832")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Avnet Inc – 103836")).toBeInTheDocument();
  });

  it("filters by Status", async () => {
    await renderList();
    await userEvent.click(filterTrigger("Status"));
    await userEvent.click(await screen.findByRole("option", { name: "Phase Out" }));
    await waitFor(() =>
      expect(screen.queryByText("Arrow Electronics – 103832")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Avnet Inc – 103836")).toBeInTheDocument();
  });

  it("shows each supplier's Category and Sub-Categories as columns", async () => {
    await renderList();
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers.some((h) => h?.includes("Category") && !h.includes("Sub"))).toBe(true);
    expect(headers.some((h) => h?.includes("Sub-Category"))).toBe(true);
    const arrow = screen.getByText("Arrow Electronics – 103832").closest("tr") as HTMLElement;
    expect(within(arrow).getByText("Integrated Circuits (IC)")).toBeInTheDocument();
    expect(within(arrow).getByText("Capacitors")).toBeInTheDocument();
  });

  it("filters by Category", async () => {
    await renderList();
    await userEvent.click(filterTrigger("Category"));
    await userEvent.click(await screen.findByRole("option", { name: "Electronic" }));
    await waitFor(() =>
      expect(screen.queryByText("Arrow Electronics – 103832")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("TTI, Inc. – 104054")).toBeInTheDocument();
  });

  // A Sub-Category is not a child of the Category: one supplier's
  // Sub-Category matches whatever its Category is.
  it("filters by Sub-Category, whatever the Category", async () => {
    await renderList("?competency=Capacitors");
    expect(screen.getByText("Arrow Electronics – 103832")).toBeInTheDocument();
    expect(screen.getByText("TTI, Inc. – 104054")).toBeInTheDocument();
    expect(screen.queryByText("Avnet Inc – 103836")).not.toBeInTheDocument();
  });

  it("keeps the status filter in the URL so a view can be shared", async () => {
    await renderList("?status=Phase+Out");
    expect(screen.getByText("Avnet Inc – 103836")).toBeInTheDocument();
    expect(screen.queryByText("Arrow Electronics – 103832")).not.toBeInTheDocument();
  });

  it("says so when nothing matches", async () => {
    await renderList();
    await userEvent.type(screen.getByPlaceholderText(/company name, bp number/i), "zzzznothing");
    await waitFor(() =>
      expect(screen.getByText(/no suppliers match these filters/i)).toBeInTheDocument(),
    );
  });

  it("opens the new-supplier form", async () => {
    await renderList();
    await userEvent.click(screen.getByRole("button", { name: /new supplier/i }));
    expect(await screen.findByRole("dialog", { name: /new supplier/i })).toBeInTheDocument();
  });

  // A plain external link to Medius (Cooper's supplier-onboarding tool) —
  // no data connection yet, just a way to find it from the screen where
  // someone would otherwise go looking for "add a new supplier."
  it("links out to Medius supplier onboarding, in a new tab", async () => {
    await renderList();
    const link = screen.getByRole("link", { name: /supplier onboarding/i });
    expect(link).toHaveAttribute("href", "https://app.medius.com/cooperservices/suppliers/directory");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });
});

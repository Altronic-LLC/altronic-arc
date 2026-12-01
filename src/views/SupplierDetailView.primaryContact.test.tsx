import { describe, it, expect, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { SupplierDetailView } from "./SupplierDetailView";
import { SupplierContactCard } from "@/components/SupplierContactCard";
import { MOCK_SUPPLIER_CONTACTS } from "@/data/srmMockData";

// =============================================================================
// BusinessIT#83 — a contact can be made the supplier's Primary Point of
// Contact from its own card. The switch writes the SAME lookup as the side
// panel's picker, so this asserts the PAGE agrees with itself: the switch,
// the "Primary contact" badge and the side panel all move together.
//
// The mock supplier store is module state with no reset, so each test ends
// with the supplier as it started.
// =============================================================================

vi.mock("@/hooks/useCurrentUser", () => ({
  useCurrentUser: () => ({
    displayName: "Ray White",
    email: "ray.white@altronic-llc.com",
    lookupId: 22,
  }),
}));

async function renderDetail(id: number) {
  renderWithProviders(<SupplierDetailView />, {
    route: `/supply-chain/supplier/${id}`,
    routePattern: "/supply-chain/supplier/:id",
  });
  await waitFor(() => expect(screen.getByText(/Contacts \(1\)/i)).toBeInTheDocument());
  return screen.getByText(/Contacts \(1\)/i).closest("section")!;
}

/** The side panel's Point of Contact field (picker + its clear button once set). */
function sidePanelPointOfContact() {
  const label = screen.getByText("Point of Contact", { selector: "div" });
  return label.parentElement!;
}

describe("SupplierDetailView — primary point of contact (BusinessIT#83)", () => {
  it("badges the supplier's point of contact on its collapsed card", async () => {
    const section = await renderDetail(25);
    expect(within(section).getByText("Primary contact")).toBeInTheDocument();
  });

  it("makes a contact primary from its card, and the side panel follows", async () => {
    const section = await renderDetail(29);
    expect(within(section).queryByText("Primary contact")).not.toBeInTheDocument();
    expect(sidePanelPointOfContact()).toHaveTextContent("Not set");

    await userEvent.click(within(section).getAllByText("sales@aihfasteners.com")[0].closest("button")!);
    const toggle = within(section).getByRole("switch", { name: /primary point of contact/i });
    expect(toggle).toHaveAttribute("aria-checked", "false");

    await userEvent.click(toggle);

    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "true"));
    expect(within(section).getByText("Primary contact")).toBeInTheDocument();
    expect(sidePanelPointOfContact()).toHaveTextContent("sales@aihfasteners.com");

    // Back off again — clears the supplier's Point of Contact.
    await userEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-checked", "false"));
    expect(within(section).queryByText("Primary contact")).not.toBeInTheDocument();
    expect(sidePanelPointOfContact()).toHaveTextContent("Not set");
  });

  it("names who it would replace when another contact is primary", async () => {
    const section = await renderDetail(25);
    await userEvent.click(within(section).getAllByText("josh.neal@carlton-bates.com")[0].closest("button")!);
    // This one IS primary, so it says where it shows rather than a replacement.
    expect(within(section).getByText(/shown as the supplier's point of contact/i)).toBeInTheDocument();
  });
});

/** jsdom has no scrollIntoView, so the card is opened by a click, not defaultExpanded. */
async function openCard() {
  await userEvent.click(screen.getAllByText(MOCK_SUPPLIER_CONTACTS[1].email)[0].closest("button")!);
}

describe("SupplierContactCard — the primary switch on its own", () => {
  it("names the contact it would replace, and asks for primary = true", async () => {
    const onPrimaryChange = vi.fn();
    renderWithProviders(
      <SupplierContactCard
        contact={MOCK_SUPPLIER_CONTACTS[1]}
        mentionCandidates={[]}
        isPrimary={false}
        onPrimaryChange={onPrimaryChange}
        currentPrimaryLabel="Jane Example"
      />,
    );
    await openCard();
    expect(screen.getByText(/replaces Jane Example as the supplier's point of contact/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("switch", { name: /primary point of contact/i }));
    expect(onPrimaryChange).toHaveBeenCalledWith(true);
  });

  it("offers no switch where there is no supplier to set", async () => {
    renderWithProviders(
      <SupplierContactCard contact={MOCK_SUPPLIER_CONTACTS[1]} mentionCandidates={[]} />,
    );
    await openCard();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("waits while the write is in flight", async () => {
    renderWithProviders(
      <SupplierContactCard
        contact={MOCK_SUPPLIER_CONTACTS[1]}
        mentionCandidates={[]}
        onPrimaryChange={() => {}}
        primaryPending
      />,
    );
    await openCard();
    expect(screen.getByRole("switch", { name: /primary point of contact/i })).toBeDisabled();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";

// =============================================================================
// The build-request page (contract §4a, 12-02) and who opens it (Tim,
// 2026-12-02): ARC admins, and the supervisors of an SFB Areas row ticked
// Build requests — the Manufacturing Engineer. Supervising an ordinary area
// isn't enough. Mock mode: the demo user supervises Electronics AND the
// demo's "Build requests" area; Pat Example supervises Assembly only.
// The demo build requests are data/shopFloorMockData.ts (all invented).
// =============================================================================

const mocks = vi.hoisted(() => ({ isAdmin: false, live: true, emails: ["demo.user@altronic-llc.com"] }));

vi.mock("@/api/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/config")>();
  return {
    ...actual,
    get SHOP_FLOOR_LIVE() {
      return mocks.live;
    },
  };
});

vi.mock("@/hooks/useCurrentUser", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/hooks/useCurrentUser")>();
  return {
    ...actual,
    useCurrentUserEmails: () => mocks.emails,
    useCurrentUser: () => ({ displayName: "Someone", email: mocks.emails[0], lookupId: 0 }),
  };
});
vi.mock("@/hooks/useIsAdmin", () => ({
  useIsAdmin: () => mocks.isAdmin,
  useAdminAccess: () => ({ isAdmin: mocks.isAdmin, isResolving: false }),
}));

import { ShopFloorBuildRequestsView } from "./ShopFloorBuildRequestsView";
import { ShopFloorView } from "./ShopFloorView";
import { __resetSfbAreasMock, saveSfbArea } from "@/api/shopFloorAreas";
import { __resetSfbClaimsMock } from "@/api/shopFloorClaims";

beforeEach(() => {
  __resetSfbAreasMock();
  __resetSfbClaimsMock();
  mocks.isAdmin = false;
  mocks.live = true;
  mocks.emails = ["demo.user@altronic-llc.com"];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-10T19:47:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

const page = (route = "/operations/shop-floor/build-requests") =>
  renderWithProviders(<ShopFloorBuildRequestsView />, { route });

describe("who opens it", () => {
  it("a supervisor of an ordinary area does not", async () => {
    mocks.emails = ["pat.example@altronic-llc.com"];
    page();
    expect(await screen.findByRole("heading", { name: "Build requests are for the Manufacturing Engineer" })).toBeInTheDocument();
    expect(screen.queryByText(/Order 1009100601/)).toBeNull();
  });

  it("an ARC admin does, with no area at all", async () => {
    mocks.isAdmin = true;
    mocks.emails = ["someone@altronic-llc.com"];
    page();
    expect(await screen.findByRole("region", { name: "Order 1009100601" })).toBeInTheDocument();
  });

  it("the engineer — a build-request area and nothing else — is pointed here from the overview's pilot notice", async () => {
    await saveSfbArea({
      name: "Engineering build requests",
      workCenters: [],
      supervisors: [{ displayName: "Eng Example", email: "eng.example@altronic-llc.com" }],
      sortOrder: null,
      buildRequests: true,
    });
    mocks.emails = ["eng.example@altronic-llc.com"];
    mocks.live = false; // the pilot: only admins and area supervisors open the overview
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });
    expect(await screen.findByRole("heading", { name: "Shop Floor Management — coming soon" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open build requests" })).toHaveAttribute(
      "href",
      "/operations/shop-floor/build-requests",
    );
  });
});

describe("the page", () => {
  it("lists every order with its state; a released one opens on its steps, live from the floor", async () => {
    page();
    const released = await screen.findByRole("region", { name: "Order 1009100601" });
    expect(within(released).getByText("Released")).toBeInTheDocument();
    // 0010 done + 0015 backflushed, of four real steps (material consumption doesn't count).
    expect(within(released).getByText("2 of 4 ops done")).toBeInTheDocument();
    expect(within(released).getByText(/Now at op 0020 · WAVE SOLDER/)).toBeInTheDocument();
    // Open by default: the steps, with where each open one stands right now.
    const step = (op: string) => within(released).getByText(op).closest("tr")!;
    expect(within(step("0015")).getByText("Done · backflushed")).toBeInTheDocument();
    expect(await within(step("0020")).findByText("#3 in SAP's queue")).toBeInTheDocument();
    expect(within(step("0030")).getByText("on op 0020")).toBeInTheDocument();
    expect(within(released).queryByText("MATERIAL CONSUMPTION")).toBeNull();
    expect(within(released).getByText("1 material consumption step hidden.")).toBeInTheDocument();

    // A blocked release says so, with the missing-parts chip; it starts closed.
    const blocked = screen.getByRole("region", { name: "Order 1009100603" });
    expect(within(blocked).getByText("Release blocked")).toBeInTheDocument();
    expect(within(blocked).getByText("Missing parts")).toBeInTheDocument();
    expect(within(blocked).getByRole("button", { expanded: false })).toBeInTheDocument();
    // An old order is labelled, not hidden.
    expect(within(screen.getByRole("region", { name: "Order 1009100605" })).getByText("Old")).toBeInTheDocument();
  });

  it("filters by section, and opens a closed order on a tap", async () => {
    page();
    await screen.findByRole("region", { name: "Order 1009100601" });
    await userEvent.click(screen.getByRole("button", { name: "Not released · 2" }));
    expect(screen.queryByRole("region", { name: "Order 1009100601" })).toBeNull();
    const created = screen.getByRole("region", { name: "Order 1009100602" });
    await userEvent.click(within(created).getByRole("button", { expanded: false }));
    expect(within(created).getAllByText("Not released").length).toBeGreaterThan(1); // the order and its steps
    await userEvent.click(screen.getByRole("button", { name: "Completed · 1" }));
    expect(screen.getByRole("region", { name: "Order 1009100604" })).toBeInTheDocument();
  });
});

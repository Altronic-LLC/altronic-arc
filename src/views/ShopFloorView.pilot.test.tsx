import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";

// =============================================================================
// The pilot (Tim, 2026-11-12): until VITE_SHOP_FLOOR_LIVE, only ARC admins
// open the overview, a work center's page and the settings; everyone else
// gets "coming soon" and the SAP schedule is never read for them. Settings
// stay admin-only once live.
// =============================================================================

const mocks = vi.hoisted(() => ({ isAdmin: false, live: false, scheduleReads: 0 }));

vi.mock("@/api/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/config")>();
  return {
    ...actual,
    get SHOP_FLOOR_LIVE() {
      return mocks.live;
    },
  };
});
vi.mock("@/hooks/useIsAdmin", () => ({
  useIsAdmin: () => mocks.isAdmin,
  useAdminAccess: () => ({ isAdmin: mocks.isAdmin, isResolving: false }),
}));
vi.mock("@/api/shopFloor", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/shopFloor")>();
  return {
    ...actual,
    listShopFloorSchedule: vi.fn(async () => {
      mocks.scheduleReads++;
      return [];
    }),
  };
});

import { ShopFloorView } from "./ShopFloorView";
import { ShopFloorWorkCenterView } from "./ShopFloorWorkCenterView";
import { ShopFloorSettingsView } from "./ShopFloorSettingsView";

beforeEach(() => {
  mocks.isAdmin = false;
  mocks.live = false;
  mocks.scheduleReads = 0;
});

describe("Shop Floor pilot gate", () => {
  it("in the pilot, someone who isn't an ARC admin gets 'coming soon' — and no SAP read", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });
    expect(await screen.findByText("Shop Floor Management — coming soon")).toBeInTheDocument();
    expect(mocks.scheduleReads).toBe(0);

    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90100001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    expect(await screen.findAllByText("Shop Floor Management — coming soon")).toHaveLength(2);
  });

  it("an ARC admin opens it during the pilot, with a link to the settings", async () => {
    mocks.isAdmin = true;
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });
    expect(await screen.findByRole("heading", { name: "Shop Floor Management" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Settings & open jobs/ })).toHaveAttribute(
      "href",
      "/operations/shop-floor/settings",
    );
  });

  it("once live, everyone opens the overview — but the settings stay ARC admins'", async () => {
    mocks.live = true;
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });
    expect(await screen.findByRole("heading", { name: "Shop Floor Management" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Settings & open jobs/ })).toBeNull();

    renderWithProviders(<ShopFloorSettingsView />, { route: "/operations/shop-floor/settings" });
    expect(await screen.findByText("Shop floor settings are for ARC admins")).toBeInTheDocument();
  });
});

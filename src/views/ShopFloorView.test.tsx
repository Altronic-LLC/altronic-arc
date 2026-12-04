import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { ShopFloorView } from "./ShopFloorView";
import { ShopFloorWorkCenterView } from "./ShopFloorWorkCenterView";
import { __resetSfbClaimsMock } from "@/api/shopFloorClaims";

// Mock mode: data/shopFloorMockData.ts, built relative to the (pinned) clock.
// Only Date is faked, so React Query and mockDelay's timers still run.

beforeEach(() => {
  __resetSfbClaimsMock(); // one seeded claim: M. Lopez on 1009100106 · 0020 at SMT
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-10T19:47:00Z")); // Tue 2:47 PM plant
});
afterEach(() => {
  vi.useRealTimers();
});

describe("ShopFloorView — the plant-wide overview", () => {
  it("lists work centers with open work, with their counts and next-up job", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor?area=all" });

    const smt = (await screen.findByText("SMT LINE 1")).closest("tr")!;
    const table = smt.closest("table")!;
    // SMT: 1 running (M. Lopez's claim), 4 queued, 1 late (order past due), 1 at
    // risk (25 h of work due tomorrow on one shift), 2 behind, 2 started in SAP
    // (the SAP partials), 1 missing parts, 1 waiting. (Column 3 is its area.)
    // At risk waits on SAP's factory calendar, so the row settles a moment later.
    await waitFor(() =>
      expect(within(smt).getAllByRole("cell").map((c) => c.textContent).slice(2, 11)).toEqual([
        "Electronics", "1", "4", "1", "1", "2", "2", "1", "1",
      ]),
    );
    expect(within(smt).getByText("1009100103 · 0020")).toBeInTheDocument();
    expect(within(smt).getByText("2 days late")).toBeInTheDocument();
    expect(within(smt).getByRole("link", { name: "90100001" })).toHaveAttribute(
      "href",
      "/operations/shop-floor/90100001",
    );

    // Coil Winding has nothing open, so it waits behind the checkbox.
    expect(within(table).queryByText("COIL WINDING")).toBeNull();
    await userEvent.click(screen.getByLabelText(/1 work center with nothing open/));
    expect(within(table).getByText("COIL WINDING")).toBeInTheDocument();
  });

  it("opens on the signed-in supervisor's area, with its late and behind jobs across its work centers", async () => {
    // The demo user supervises Electronics: SMT LINE 1, WAVE SOLDER, TEST & INSPECTION.
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });

    const late = await screen.findByRole("region", { name: "Late, at risk and behind" });
    expect(within(late).getByRole("heading", { name: "Late, at risk and behind · Electronics" })).toBeInTheDocument();
    // Late first (SMT's 2-days-late order), whatever work center it's on.
    const firstRow = within(late).getAllByRole("row")[1];
    expect(within(firstRow).getByText("1009100103 · 0020")).toBeInTheDocument();
    expect(within(firstRow).getByText("2 days late")).toBeInTheDocument();

    // Then at risk: SMT's comms module has 25 h of work, due tomorrow, on one shift.
    const atRisk = await within(late).findByText("At risk");
    expect(within(atRisk.closest("tr")!).getByText("1009100107 · 0020")).toBeInTheDocument();
    expect(atRisk.closest("[title]")?.getAttribute("title")).toMatch(/^Order needs 25 h of work · .* left before it's due/);

    // Only Electronics' work centers, in the table above it and the late list.
    expect(screen.getAllByText("SMT LINE 1").length).toBeGreaterThan(0);
    expect(screen.queryAllByText("FINAL ASSEMBLY")).toHaveLength(0);
    expect(screen.queryByRole("region", { name: "Areas" })).toBeNull();
  });

  it("All work centers shows every area's totals; picking one narrows to it", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor?area=all" });

    const areas = await screen.findByRole("region", { name: "Areas" });
    const assembly = within(areas).getByRole("button", { name: "Assembly" });
    // TEST & INSPECTION is in both demo areas, so it counts in each.
    expect(within(areas).getByRole("button", { name: "Electronics" })).toBeInTheDocument();
    await userEvent.click(assembly);

    expect(await screen.findByRole("heading", { name: "Late, at risk and behind · Assembly" })).toBeInTheDocument();
    expect(screen.queryAllByText("SMT LINE 1")).toHaveLength(0);
    expect(screen.getAllByText("FINAL ASSEMBLY").length).toBeGreaterThan(0);
  });

  it("counts hot work per work center, and filters to the work centers that have some", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor?area=all" });
    const fa = (await screen.findByText("FINAL ASSEMBLY")).closest("tr")!;
    const headers = within(fa.closest("table")!).getAllByRole("columnheader").map((h) => h.textContent ?? "");
    expect(within(fa).getAllByRole("cell")[headers.findIndex((h) => h.startsWith("Hot"))].textContent).toBe("1");
    // Hot is FINAL ASSEMBLY's 0050 and TEST & INSPECTION's 0060 (the same order).
    await userEvent.click(screen.getByLabelText("Hot jobs only (2)"));
    const table = screen.getAllByRole("table").at(-1)!;
    expect(within(table).queryByText("SMT LINE 1")).toBeNull();
    expect(within(table).getByText("TEST & INSPECTION")).toBeInTheDocument();
    // The demo user supervises a build-request area: the page is a click away.
    expect(screen.getByRole("link", { name: "Build requests" })).toHaveAttribute("href", "/operations/shop-floor/build-requests");
  });

  it("an area offers Orders in place of its work center list; All work centers doesn't", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor?view=orders" });
    // The demo user's area, Electronics: its orders, no work center table, no late list.
    expect(await screen.findByRole("region", { name: "Order 1009100103" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Late, at risk and behind" })).toBeNull();
    // An order whose only open step is at FINAL ASSEMBLY (Assembly's) isn't listed…
    expect(screen.queryByRole("region", { name: "Order 1009100302" })).toBeNull();
    // …but the hot order is: its next step waits at TEST & INSPECTION, which is in Electronics too.
    expect(screen.getByRole("region", { name: "Order 1009100301" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Order 1009100601" })).toBeInTheDocument(); // the build request at WAVE SOLDER
  });

  it("All work centers has no Orders view", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor?area=all&view=orders" });
    expect((await screen.findAllByText("SMT LINE 1")).length).toBeGreaterThan(0);
    expect(screen.queryByRole("group", { name: "View" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Orders" })).toBeNull();
  });

  it("shows when SAP's copy was loaded, in plant time", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });
    expect(await screen.findByText(/Schedule from SAP at 2:30 PM/)).toBeInTheDocument();
    expect(screen.getByText("2:47 PM")).toBeInTheDocument();
  });

  it("keeps old orders out of the counts and says how many", async () => {
    renderWithProviders(<ShopFloorView />, { route: "/operations/shop-floor" });
    expect(await screen.findByText(/1 operation is on old orders/)).toBeInTheDocument();
  });
});

describe("ShopFloorWorkCenterView — one work center's queue", () => {
  it("leads with Next up, red with the days late, then the queue in board order", async () => {
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90100001",
      routePattern: "/operations/shop-floor/:workCenter",
    });

    const next = await screen.findByRole("region", { name: "Next up" });
    expect(within(next).getByText("Order 1009100103 · Op 0020")).toBeInTheDocument();
    expect(within(next).getByText("2 days late")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "90100001 · SMT LINE 1" })).toBeInTheDocument();

    const rows = within(screen.getByRole("table")).getAllByRole("row").slice(1);
    const orders = rows.map((r) => within(r).getAllByRole("cell")[1].textContent);
    // Running (M. Lopez's claimed job), the queue by SAP sequence, Started in
    // SAP (the SAP partials), waiting, missing parts.
    expect(orders).toEqual([
      "1009100106 · 0020",
      "1009100103 · 0020",
      "1009100104 · 0010",
      "1009100105 · 0010",
      "1009100107 · 0020",
      "1009100101 · 0020",
      "1009100102 · 0030",
      "1009100103 · 0040",
      "1009100108 · 0010",
    ]);
    // A job started at a board shows who's on it.
    expect(within(rows[0]).getByText("M. Lopez")).toBeInTheDocument();
    // The material-consumption step never shows; the old order is behind a checkbox.
    expect(screen.queryByText("MATERIAL CONSUMPTION")).toBeNull();
    await userEvent.click(screen.getByLabelText(/1 operation on old orders/));
    expect(screen.getByText("Old order")).toBeInTheDocument();
  });

  it("marks a queued job At risk, explains it, and counts it", async () => {
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90100001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    const row = (await screen.findByText("1009100107 · 0020")).closest("tr")!;
    const chip = await within(row).findByText("At risk");
    // The hover says why: 500 pcs × 3 min against SAP's shift for SMT LINE 1 (the demo's).
    expect(chip.closest("[title]")?.getAttribute("title")).toMatch(
      /^Order needs 25 h of work · .* left before it's due .* \(SAP shift 6:00 AM – 3:30 PM, 50 min breaks\)$/,
    );
    const tile = screen.getByText("At risk", { selector: "span.uppercase" }).closest("div")!;
    expect(within(tile).getByText("1")).toBeInTheDocument();
  });

  it("shows each op's standard time left, the order's work left, and 'No std time' for none", async () => {
    // FINAL ASSEMBLY's next up is order 1009100301 op 0050 (12 pcs × 45 min = 9 h);
    // the order's later op 0060 is at TEST & INSPECTION (12 × 20 min = 4 h).
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90200001",
      routePattern: "/operations/shop-floor/:workCenter",
    });

    const next = await screen.findByRole("region", { name: "Next up" });
    expect(within(next).getByText("9 h of work")).toBeInTheDocument();
    // The order's total needs the whole schedule — it arrives with it.
    expect(await within(next).findByText(/Order: 13 h left \(2 ops\)/)).toBeInTheDocument();

    const row = screen.getByText("1009100301 · 0050").closest("tr")!;
    const headers = within(screen.getByRole("table"))
      .getAllByRole("columnheader")
      .map((h) => h.textContent ?? "");
    const at = (label: string) => headers.findIndex((h) => h.includes(label));
    const cells = within(row).getAllByRole("cell");
    expect(cells[at("Std time left")].textContent).toBe("9 h");
    expect(cells[at("Order work left")].textContent).toBe("13 h2 ops");
  });

  it("an op with no standard time says so, quietly, and has no order total", async () => {
    // SMT's 1009100106 · 0020 has no labor time in its routing.
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90100001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    const row = (await screen.findByText("1009100106 · 0020")).closest("tr")!;
    expect(within(row).getByText("No std time")).toBeInTheDocument();
    expect(within(row).queryByText(/0 min/)).toBeNull();
  });

  it("shows the order priority, never makes the M order Next up, and filters to hot jobs", async () => {
    // FINAL ASSEMBLY: 1009100301 HOT (SAP's #1), 1009100305 M (#2), 1009100302 priority 3 (#3).
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90200001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    const next = await screen.findByRole("region", { name: "Next up" });
    expect(within(next).getByText("Order 1009100301 · Op 0050")).toBeInTheDocument();
    expect(within(next).getByText("HOT")).toBeInTheDocument();

    const row = (order: string) => screen.getByText(order).closest("tr")!;
    expect(within(row("1009100301 · 0050")).getByText("HOT")).toBeInTheDocument();
    // The M order is shown to supervisors, marked as hidden on the kiosk, in SAP's queue.
    expect(within(row("1009100305 · 0050")).getByText("M · parts")).toBeInTheDocument();
    expect(within(row("1009100305 · 0050")).getByText("#2 in SAP's queue")).toBeInTheDocument();
    expect(within(row("1009100302 · 0050")).getByText("Priority 3")).toBeInTheDocument();

    const tile = (label: string) => screen.getByText(label, { selector: "span.uppercase" }).closest("div")!;
    expect(within(tile("Hot")).getByText("1")).toBeInTheDocument();
    // M orders and other order types (the demo's ZPD1 prototype is elsewhere).
    expect(within(tile("Hidden on kiosk")).getByText("1")).toBeInTheDocument();

    await userEvent.click(screen.getByLabelText("Hot jobs only (1)"));
    const orders = within(screen.getByRole("table"))
      .getAllByRole("row")
      .slice(1)
      .map((r) => within(r).getAllByRole("cell")[1].textContent);
    expect(orders).toEqual(["1009100301 · 0050"]);
  });

  it("a build request carries its chip", async () => {
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90100002",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    const row = (await screen.findByText("1009100601 · 0020")).closest("tr")!;
    expect(within(row).getByText("Build request")).toBeInTheDocument();
  });

  it("Orders shows each order's whole route — done steps from SAP, this work center's step marked — and is remembered", async () => {
    // FINAL ASSEMBLY's hot order 1009100301: 0010 and 0030 done elsewhere (demo
    // confirmations), 0050 here, 0060 waiting at TEST & INSPECTION.
    const { unmount } = renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90200001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    await screen.findByRole("region", { name: "Next up" });
    await userEvent.click(screen.getByRole("button", { name: "Orders" }));
    const order = await screen.findByRole("region", { name: "Order 1009100301" });
    expect(screen.queryByRole("table")).toBeNull(); // the queue table is gone (orders start closed)
    expect(within(order).getByText("HOT")).toBeInTheDocument();
    await userEvent.click(within(order).getByRole("button", { expanded: false }));
    expect(await within(order).findByText("2 of 4 steps done")).toBeInTheDocument();
    const step = (op: string) => within(order).getByText(op).closest("tr")!;
    expect(within(step("0010")).getByText("Done")).toBeInTheDocument();
    expect(within(step("0050")).getByText("Here")).toBeInTheDocument();
    expect(within(step("0060")).getByText("on op 0050")).toBeInTheDocument();
    unmount();

    // Picked once, it opens that way next time.
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90200001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    expect(await screen.findByRole("region", { name: "Order 1009100301" })).toBeInTheDocument();
    localStorage.removeItem("arc-shopfloor-view");
  });

  it("says so when a work center has nothing open", async () => {
    renderWithProviders(<ShopFloorWorkCenterView />, {
      route: "/operations/shop-floor/90400001",
      routePattern: "/operations/shop-floor/:workCenter",
    });
    expect(await screen.findByText("No open operations at this work center.")).toBeInTheDocument();
    expect(screen.getByText("No jobs waiting at this work center.")).toBeInTheDocument();
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { KIOSK_IDLE_RESET_MS, moreRowsText, ShopFloorKioskView } from "./ShopFloorKioskView";
import { __resetSfbClaimsMock, listOpenSfbClaims } from "@/api/shopFloorClaims";

// Mock mode: invented schedule (data/shopFloorMockData.ts), invented badges
// 900101 J. Smith, 900102 M. Lopez, 000103 R. Patel, and the demo claims
// store — which enforces the same unique keys SharePoint does — seeded with
// M. Lopez on 1009100106 · 0020 at SMT LINE 1.

beforeEach(() => {
  __resetSfbClaimsMock();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-10T19:47:00Z")); // Tue 2:47 PM plant
});
afterEach(() => {
  vi.useRealTimers();
});

const board = (wc = "90100001") =>
  renderWithProviders(<ShopFloorKioskView />, { route: `/operations/shop-floor/kiosk?wc=${wc}` });

async function scan(badge: string) {
  const box = screen.getByLabelText("SCAN BADGE");
  await userEvent.clear(box);
  await userEvent.type(box, `${badge}{Enter}`);
}

describe("ShopFloorKioskView", () => {
  it("with no work center in the address, offers the list to pick from", async () => {
    renderWithProviders(<ShopFloorKioskView />, { route: "/operations/shop-floor/kiosk" });
    const link = await screen.findByRole("link", { name: /90100001\s*SMT LINE 1/ });
    expect(link).toHaveAttribute("href", "/operations/shop-floor/kiosk?wc=90100001");
  });

  it("shows the work center, its counts, Next up (late, red) and what's running", async () => {
    board();
    expect(await screen.findByRole("button", { name: /Next up: order 1009100103 op 0020, late/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "90100001 · SMT LINE 1" })).toBeInTheDocument();
    expect(screen.getByText("LATE · 9 DAYS")).toBeInTheDocument();
    expect(screen.getByText("Order 1009100101 · Op 0020")).toBeInTheDocument();
    // Running: two SAP partials, and M. Lopez's board claim behind "+ 1 more".
    expect(screen.getAllByText("SAP partial")).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: "+ 1 more running · tap to see all" }));
    expect(within(screen.getByRole("dialog")).getByText("M. Lopez")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog")).getByText("38 m")).toBeInTheDocument();
  });

  it("walks Start through its checks: a job, a badge, a recognised badge, a startable job", async () => {
    board();
    const start = await screen.findByRole("button", { name: "START" });

    await userEvent.click(start);
    expect(screen.getByText("Tap a job first")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /Next up: order 1009100103/ }));
    expect(screen.getByText("Selected: Order 1009100103 · Op 0020")).toBeInTheDocument();
    await userEvent.click(start);
    expect(screen.getByText("Scan your badge, then press Start")).toBeInTheDocument();

    await scan("123456");
    expect(await screen.findByText("Badge 123456 isn't recognised")).toBeInTheDocument();

    // A scanner that drops the leading zero still finds 000103.
    await scan("103");
    expect(await screen.findByText("Badge 000103 · R. Patel")).toBeInTheDocument();

    await userEvent.click(start);
    expect(await screen.findByText("Started Order 1009100103 · Op 0020 · R. Patel")).toBeInTheDocument();
    // Recorded with both locks, the badge cleared for the next person.
    const open = await listOpenSfbClaims();
    expect(open.find((c) => c.orderOpKey === "001009100103-00000020")).toMatchObject({
      badgeId: "000103",
      employeeName: "R. Patel",
      workCenter: "90100001",
    });
    expect(screen.getByLabelText("SCAN BADGE")).toHaveValue("");
    expect(screen.getByText("Tap a job to select it")).toBeInTheDocument();
  });

  it("Finish: only by the operator who started the job, and the job then leaves the board", async () => {
    board();
    await userEvent.click(await screen.findByRole("button", { name: /\+ 1 more running/ }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /M\. Lopez/ }));

    await scan("900101");
    await screen.findByText("Badge 900101 · J. Smith");
    await userEvent.click(screen.getByRole("button", { name: "FINISH" }));
    expect(screen.getByText("Only M. Lopez can finish this job")).toBeInTheDocument();

    await scan("900102");
    await screen.findByText("Badge 900102 · M. Lopez");
    await userEvent.click(screen.getByRole("button", { name: "FINISH" }));
    expect(await screen.findByText("Finished Order 1009100106 · Op 0020 · M. Lopez")).toBeInTheDocument();
    expect(await listOpenSfbClaims()).toEqual([]);
    // Hidden until SAP confirms it — not back in the queue.
    await waitFor(() => expect(screen.queryByText("1009100106 · 0020")).toBeNull());
    expect(screen.queryByRole("button", { name: /more running/ })).toBeNull();
  });

  it("one job per operator: starting another closes the first as switched", async () => {
    board();
    await userEvent.click(await screen.findByRole("button", { name: /Next up: order 1009100103/ }));
    await scan("900102"); // M. Lopez, already on 1009100106
    await screen.findByText("Badge 900102 · M. Lopez");
    await userEvent.click(screen.getByRole("button", { name: "START" }));
    expect(
      await screen.findByText(
        "Started Order 1009100103 · Op 0020 · M. Lopez (Order 1009100106 · Op 0020 closed as switched)",
      ),
    ).toBeInTheDocument();
    const open = await listOpenSfbClaims();
    expect(open.map((c) => c.orderOpKey)).toEqual(["001009100103-00000020"]);
    // Switched, not finished: the first job goes back to the queue.
    expect(await screen.findByText("1009100106 · 0020")).toBeInTheDocument();
  });

  it("won't start a job that's already running", async () => {
    board();
    await userEvent.click(await screen.findByText("Order 1009100101 · Op 0020"));
    await scan("900101");
    await screen.findByText("Badge 900101 · J. Smith");
    await userEvent.click(screen.getByRole("button", { name: "START" }));
    expect(screen.getByText("This job is already running")).toBeInTheDocument();
  });

  it("always shows two running cards; the rest open from '+ N more', and any of them can be picked for Finish", async () => {
    board("90500001"); // HAND ASSEMBLY: five running
    const more = await screen.findByRole("button", { name: "+ 3 more running · tap to see all" });
    expect(screen.getAllByText("SAP partial")).toHaveLength(2);

    await userEvent.click(more);
    const list = screen.getByRole("dialog", { name: "Running now" });
    expect(within(list).getAllByRole("button", { name: /SAP partial/ })).toHaveLength(5);

    await userEvent.click(within(list).getByRole("button", { name: /Order 1009100505/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Selected: Order 1009100505 · Op 0010")).toBeInTheDocument();
    // The picked job now shows on the board, outlined, in the second slot.
    expect(screen.getByRole("button", { name: /Order 1009100505 · Op 0010/, pressed: true })).toBeInTheDocument();

    await scan("900102");
    await screen.findByText("Badge 900102 · M. Lopez");
    await userEvent.click(screen.getByRole("button", { name: "FINISH" }));
    expect(screen.getByText(/started in SAP, not on the board/)).toBeInTheDocument();
  });

  it("closes the running list with Escape or Close", async () => {
    board("90500001");
    await userEvent.click(await screen.findByRole("button", { name: /more running/ }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: /more running/ }));
    await userEvent.click(screen.getByRole("button", { name: "CLOSE" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("clears the badge and the selection after a minute untouched", async () => {
    board();
    const next = await screen.findByRole("button", { name: /Next up: order 1009100103/ });
    // Loaded with real timers; only now take over setTimeout, for the idle reset.
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2026-11-10T19:47:00Z"));
    fireEvent.click(next);
    fireEvent.change(screen.getByLabelText("SCAN BADGE"), { target: { value: "900101" } });
    expect(screen.getByText("Selected: Order 1009100103 · Op 0020")).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(KIOSK_IDLE_RESET_MS + 100));
    expect(screen.getByText("Tap a job to select it")).toBeInTheDocument();
    expect(screen.getByLabelText("SCAN BADGE")).toHaveValue("");
  });
});

describe("moreRowsText", () => {
  it("is empty for nothing", () => {
    expect(moreRowsText([])).toBe("");
  });
});

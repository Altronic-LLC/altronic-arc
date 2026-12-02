import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { KIOSK_IDLE_RESET_MS, ShopFloorKioskView } from "./ShopFloorKioskView";
import { __resetSfbClaimsMock, listOpenSfbClaims } from "@/api/shopFloorClaims";
import { __resetSfbSettingsMock } from "@/api/shopFloorSettings";

// Mock mode: invented schedule (data/shopFloorMockData.ts), invented badges
// 900101 J. Smith, 900102 M. Lopez, 000103 R. Patel, and the demo claims
// store — which enforces the same unique keys SharePoint does — seeded with
// M. Lopez on 1009100106 · 0020 at SMT LINE 1 and three operators at HAND
// ASSEMBLY. At SMT, 1009100101 / 0102 are SAP partials: Started in SAP.

beforeEach(() => {
  __resetSfbClaimsMock();
  __resetSfbSettingsMock();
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
  it("puts the work center's name on its own line under the number", async () => {
    board();
    const heading = await screen.findByRole("heading", { name: "90100001 · SMT LINE 1" });
    const nameLine = within(heading).getByText("SMT LINE 1");
    expect(nameLine.tagName).toBe("SPAN");
    expect(nameLine).toHaveStyle({ display: "block" });
  });

  it("a job open past its work center's limit is amber, saying how long against what", async () => {
    // COIL WINDING: S. Chen, open 44 h; the demo settings turn its close off
    // with a 40 h limit — so it's marked, and the sweep leaves it alone.
    board("90400001");
    const card = (await screen.findByText("S. Chen")).closest("button")!;
    expect(within(card).getByText("Open 44 h · limit 40 h")).toBeInTheDocument();
    expect(card.style.border).toMatch(/4px solid/);
    await new Promise((r) => setTimeout(r, 30));
    expect((await listOpenSfbClaims()).some((c) => c.employeeName === "S. Chen")).toBe(true);
  });

  it("a job under its limit just shows how long it has run", async () => {
    board();
    const card = (await screen.findByText("M. Lopez")).closest("button")!;
    expect(within(card).getByText("38 m")).toBeInTheDocument();
    expect(within(card).queryByText(/limit/)).toBeNull();
  });

  it("with no work center in the address, offers the list to pick from", async () => {
    renderWithProviders(<ShopFloorKioskView />, { route: "/operations/shop-floor/kiosk" });
    const link = await screen.findByRole("link", { name: /90100001\s*SMT LINE 1/ });
    expect(link).toHaveAttribute("href", "/operations/shop-floor/kiosk?wc=90100001");
  });

  it("shows the work center, Next up (red: its ORDER is past due) and who's running", async () => {
    board();
    expect(await screen.findByRole("button", { name: /Next up: order 1009100103 op 0020, late/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "90100001 · SMT LINE 1" })).toBeInTheDocument();
    expect(screen.getByText("LATE · ORDER DUE 2 DAYS AGO")).toBeInTheDocument();
    // What the step is, before what it's for (the operation description).
    const nextUp = screen.getByRole("button", { name: /Next up: order 1009100103/ });
    expect(within(nextUp).getByText("PLACE COMPONENTS")).toBeInTheDocument();
    expect(within(nextUp).getByText(/^9100-0103-00 PCB ASSY/)).toBeInTheDocument(); // the material, a line below
    expect(within(screen.getByText("1009100104 · 0010").closest("button")!).getByText("PRINT PASTE")).toBeInTheDocument();
    // Running is a badge scan only: M. Lopez, how long, and no SAP partials.
    expect(await screen.findByText("M. Lopez")).toBeInTheDocument();
    expect(screen.getByText("38 m")).toBeInTheDocument();
    expect(screen.queryByText("SAP partial")).toBeNull();
    expect(screen.queryByRole("button", { name: /more running/ })).toBeNull();
    // The queue: Behind is amber (op start passed, order not due); a job
    // Started in SAP and confirmed yesterday is Active, after the queue; the
    // one idle for 12 days goes to the very end, summed up with the rest.
    expect(screen.getByText("Behind 2 d")).toBeInTheDocument();
    expect(screen.getAllByText("Behind")).toHaveLength(2); // and the legend
    expect(await screen.findByText("Active in SAP")).toBeInTheDocument();
    expect(screen.getAllByText("Started in SAP")).toHaveLength(1); // the legend
    // Every job is in the list — it scrolls; nothing is summed up behind a "+ N more".
    const list = screen.getByTestId("kiosk-queue-list");
    expect(within(list).getAllByRole("button")).toHaveLength(7);
    expect(within(list).getByText(/Idle in SAP/)).toBeInTheDocument();
  });

  it("hides an M order (planners: missing parts) and badges a HOT one — on Next up and in the legend", async () => {
    // FINAL ASSEMBLY: 1009100301 is HOT and first in SAP's queue; 1009100305 is
    // an M order holding number 2; 1009100302 (priority 3) is number 3.
    board("90200001");
    const next = await screen.findByRole("button", { name: /Next up: order 1009100301 op 0050/ });
    expect(within(next).getByText("HOT")).toBeInTheDocument();
    expect(screen.queryByText(/1009100305/)).toBeNull();
    // The visible queue is renumbered with no gap: the priority-3 order is 2.
    const row = screen.getByText("1009100302 · 0050").closest("button")!;
    expect(within(row).getByText("2")).toBeInTheDocument();
    expect(screen.getByText("Hot")).toBeInTheDocument(); // the legend
    // In queue counts what's on the board: 2, not SAP's 3.
    const tile = screen.getByText("In queue").closest("div")!;
    expect(within(tile).getByText("2")).toBeInTheDocument();
  });

  it("a hot job's next step waiting at another work center carries HOT too", async () => {
    board("90300001");
    const row = (await screen.findByText("1009100301 · 0060")).closest("button")!;
    expect(within(row).getByText("HOT")).toBeInTheDocument();
    expect(within(row).getByText("Waiting")).toBeInTheDocument();
  });

  it("marks a job At risk when its order has more work left than the time before it's due", async () => {
    // 1009100107: 500 pcs × 3 min = 25 h, due tomorrow, on a one-shift line.
    board();
    const row = (await screen.findByText("1009100107 · 0020")).closest("button")!;
    expect(await within(row).findByText("At risk")).toBeInTheDocument();
    expect(screen.getAllByText("At risk")).toHaveLength(2); // and the legend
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
    await userEvent.click(await screen.findByText("Order 1009100106 · Op 0020"));

    await scan("900101");
    await screen.findByText("Badge 900101 · J. Smith");
    await userEvent.click(screen.getByRole("button", { name: "FINISH" }));
    expect(screen.getByText("Only M. Lopez can finish this job")).toBeInTheDocument();

    await scan("900102");
    await screen.findByText("Badge 900102 · M. Lopez");
    await userEvent.click(screen.getByRole("button", { name: "FINISH" }));
    expect(await screen.findByText("Finished Order 1009100106 · Op 0020 · M. Lopez")).toBeInTheDocument();
    expect((await listOpenSfbClaims()).filter((c) => c.workCenter === "90100001")).toEqual([]);
    // Hidden until SAP confirms it — not back in the queue.
    expect(await screen.findByText("Nothing running")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("1009100106 · 0020")).toBeNull());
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
    const open = (await listOpenSfbClaims()).filter((c) => c.workCenter === "90100001");
    expect(open.map((c) => c.orderOpKey)).toEqual(["001009100103-00000020"]);
    // Switched, not finished: the first job goes back to the queue.
    expect(await screen.findByText("1009100106 · 0020")).toBeInTheDocument();
  });

  it("won't start a job somebody is already on", async () => {
    board();
    await userEvent.click(await screen.findByText("Order 1009100106 · Op 0020"));
    await scan("900101");
    await screen.findByText("Badge 900101 · J. Smith");
    await userEvent.click(screen.getByRole("button", { name: "START" }));
    expect(screen.getByText("Already started by M. Lopez")).toBeInTheDocument();
  });

  it("a job Started in SAP can be scanned in — it becomes Running", async () => {
    board();
    await userEvent.click(await screen.findByText("1009100101 · 0020"));
    await scan("900101");
    await screen.findByText("Badge 900101 · J. Smith");
    await userEvent.click(screen.getByRole("button", { name: "START" }));
    expect(await screen.findByText("Started Order 1009100101 · Op 0020 · J. Smith")).toBeInTheDocument();
    expect(await screen.findByText("J. Smith")).toBeInTheDocument();
  });

  it("always shows two running cards; the rest open from '+ N more', and any of them can be picked for Finish", async () => {
    board("90500001"); // HAND ASSEMBLY: three operators on jobs
    const more = await screen.findByRole("button", { name: "+ 1 more running · tap to see all" });
    expect(screen.getByText("A. Brown")).toBeInTheDocument();
    expect(screen.getByText("K. Nguyen")).toBeInTheDocument();

    await userEvent.click(more);
    const list = screen.getByRole("dialog", { name: "Running now" });
    expect(within(list).getAllByRole("button", { name: /Order 10091005/ })).toHaveLength(3);

    await userEvent.click(within(list).getByRole("button", { name: /T\. Ward/ }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("Selected: Order 1009100503 · Op 0010")).toBeInTheDocument();
    // The picked job now shows on the board, outlined, in the second slot.
    expect(screen.getByRole("button", { name: /T\. Ward/, pressed: true })).toBeInTheDocument();

    await scan("900102");
    await screen.findByText("Badge 900102 · M. Lopez");
    await userEvent.click(screen.getByRole("button", { name: "FINISH" }));
    expect(screen.getByText("Only T. Ward can finish this job")).toBeInTheDocument();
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

describe("ShopFloorKioskView — Performance tab", () => {
  // Demo confirmations (data/shopFloorMockData.ts) at SMT LINE 1 today, by
  // 2:47 PM: four entered (7:15, 9:40, 11:05, 1:30) — 28 good, 1 scrapped.
  it("shows today's and this week's confirmed output from SAP, and what waits on FOB data", async () => {
    board();
    await screen.findByRole("button", { name: /Next up: order 1009100103/ });
    await userEvent.click(screen.getByRole("button", { name: "PERFORMANCE" }));
    const perf = await screen.findByTestId("kiosk-performance");
    const card = (title: string) => within(perf).getByText(title).parentElement!;
    await waitFor(() => expect(within(card("GOOD PIECES · TODAY")).getByText("28")).toBeInTheDocument());
    expect(within(card("GOOD PIECES · TODAY")).getByText("4 confirmations so far · last 1:30 PM")).toBeInTheDocument();
    expect(within(card("FIRST-PASS YIELD · TODAY")).getByText("96.6%")).toBeInTheDocument();
    expect(within(card("FIRST-PASS YIELD · TODAY")).getByText("Scrapped today: 1")).toBeInTheDocument();
    expect(within(card("EFFICIENCY")).getByText("After FOB data")).toBeInTheDocument();
    expect(within(perf).getByRole("list", { name: "Earned hours by day" })).toBeInTheDocument();
    expect(within(perf).getByText(/^LATE AND AT RISK HERE · \d+$/)).toBeInTheDocument();
    // The Schedule is gone while Performance shows, and comes back.
    expect(screen.queryByText("Tap a job to select it")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "SCHEDULE" }));
    expect(screen.getByText("Tap a job to select it")).toBeInTheDocument();
  });

  it("a work center whose jobs have no standard time says earned hours can't be counted, never 0 h", async () => {
    board("90500001");
    await userEvent.click(await screen.findByRole("button", { name: "PERFORMANCE" }));
    const perf = await screen.findByTestId("kiosk-performance");
    await waitFor(() =>
      expect(within(perf).getByText(/have no standard time in SAP, so earned hours can't be counted/)).toBeInTheDocument(),
    );
    expect(within(within(perf).getByText("EARNED HOURS · TODAY").parentElement!).getByText("—")).toBeInTheDocument();
  });

  it("goes back to the Schedule after a minute untouched", async () => {
    board();
    const tab = await screen.findByRole("button", { name: "PERFORMANCE" });
    // Loaded with real timers; take over setTimeout BEFORE the tab starts the idle timer.
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2026-11-10T19:47:00Z"));
    fireEvent.click(tab);
    expect(screen.getByTestId("kiosk-performance")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(KIOSK_IDLE_RESET_MS + 100));
    expect(screen.queryByTestId("kiosk-performance")).toBeNull();
    expect(screen.getByRole("button", { name: "SCHEDULE" })).toHaveAttribute("aria-pressed", "true");
  });
});
describe("ShopFloorKioskView — the queue list scrolls", () => {
  it("lists every job in a list that scrolls by touch, with no scroll bar", async () => {
    board();
    const list = await screen.findByTestId("kiosk-queue-list");
    await waitFor(() => expect(within(list).getAllByRole("button").length).toBeGreaterThan(5));
    expect(list).toHaveClass("scroll-hidden");
    expect(list).toHaveStyle({ overflowY: "auto" });
  });

  it("says how many are below the fold, and goes back to the top after a minute untouched", async () => {
    board();
    const list = await screen.findByTestId("kiosk-queue-list");
    await waitFor(() => expect(within(list).getAllByRole("button").length).toBeGreaterThan(5));
    // jsdom has no layout: give the list a 300 px window over rows 86 px apart.
    Object.defineProperty(list, "clientHeight", { configurable: true, value: 300 });
    Array.from(list.children).forEach((row, i) => {
      Object.defineProperty(row, "offsetTop", { configurable: true, value: i * 86 });
      Object.defineProperty(row, "offsetHeight", { configurable: true, value: 76 });
    });
    const rows = list.children.length;
    fireEvent.scroll(list);
    // Rows 0–2 fit in 300 px (the fourth ends at 334): the rest are below.
    expect(screen.getByText(`${rows - 3} MORE BELOW · SWIPE UP`)).toBeInTheDocument();

    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2026-11-10T19:47:00Z"));
    list.scrollTop = 600; // scrolled to the bottom
    fireEvent.scroll(list);
    expect(screen.queryByText(/MORE BELOW/)).toBeNull();
    expect(screen.getByRole("button", { name: "▲ BACK TO TOP" })).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(KIOSK_IDLE_RESET_MS + 100));
    expect(list.scrollTop).toBe(0);
    expect(screen.queryByRole("button", { name: "▲ BACK TO TOP" })).toBeNull();
  });
});

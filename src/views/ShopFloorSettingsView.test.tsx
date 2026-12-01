import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderWithProviders } from "@/test/render";
import { ShopFloorSettingsView } from "./ShopFloorSettingsView";
import { __resetSfbClaimsMock, listOpenSfbClaims } from "@/api/shopFloorClaims";
import { __resetSfbSettingsMock, listSfbSettings } from "@/api/shopFloorSettings";

// Mock mode, as the demo user (an ARC admin in the demo). Demo settings:
// DEFAULT on / 16 h, COIL WINDING (90400001) off / 40 h, FINAL ASSEMBLY
// (90200001) on / 24 h. Demo claims include S. Chen at COIL WINDING, open
// 44 h — past its limit, so amber, but never closed automatically.

beforeEach(() => {
  __resetSfbClaimsMock();
  __resetSfbSettingsMock();
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-10T19:47:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
});

const open = () => renderWithProviders(<ShopFloorSettingsView />, { route: "/operations/shop-floor/settings" });

describe("ShopFloorSettingsView", () => {
  it("shows the default and the work centers that differ", async () => {
    open();
    const defaultCard = (await screen.findByText("Every other work center")).parentElement!;
    expect(within(defaultCard).getByText("Closes after 16 h")).toBeInTheDocument();
    const table = (await screen.findAllByRole("table"))[0];
    const coil = within(table).getByText("90400001").closest("tr")!;
    expect(within(coil).getByText("COIL WINDING")).toBeInTheDocument();
    expect(within(coil).getByText("No")).toBeInTheDocument();
    expect(within(coil).getByText("40 h")).toBeInTheDocument();
  });

  it("lists every open job; one past its limit is marked, with its rule", async () => {
    open();
    const row = (await screen.findByText("S. Chen")).closest("tr")!;
    expect(within(row).getByText("44 h")).toBeInTheDocument();
    expect(row.className).toMatch(/bg-ajax-yellow/);
    expect(within(row).getByText("Not closed automatically (amber after 40 h)")).toBeInTheDocument();
    const lopez = screen.getByText("M. Lopez").closest("tr")!;
    expect(lopez.className).not.toMatch(/bg-ajax-yellow/);
  });

  it("Release asks first, then closes the job as released", async () => {
    const user = userEvent.setup();
    open();
    const row = (await screen.findByText("S. Chen")).closest("tr")!;
    await user.click(within(row).getByRole("button", { name: "Release" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText("Release Order 1009100601 · Op 0010?")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(await listOpenSfbClaims()).toHaveLength(5);

    await user.click(within(row).getByRole("button", { name: "Release" }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Release" }));
    await waitFor(async () =>
      expect((await listOpenSfbClaims()).some((c) => c.employeeName === "S. Chen")).toBe(false),
    );
    await waitFor(() => expect(screen.queryByText("S. Chen")).toBeNull());
  });

  it("adds a work center with its own limit", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole("button", { name: "Add work center" }));
    const dialog = screen.getByRole("dialog", { name: "Add work center" });
    await user.click(within(dialog).getByRole("button", { name: "Work center" }));
    await user.click(await screen.findByRole("option", { name: /90100002 · WAVE SOLDER/ }));
    await user.click(within(dialog).getByRole("radio", { name: "No" }));
    await user.type(within(dialog).getByRole("textbox", { name: /Turn amber after/ }), "30");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(async () =>
      expect((await listSfbSettings()).find((s) => s.workCenter === "90100002")).toMatchObject({
        cleanupOn: false,
        closeAfterHours: 30,
      }),
    );
  });

  it("shows each work center's shifts: its own, else SAP's, else the default's", async () => {
    // Demo: DEFAULT 1 shift; COIL WINDING 3 of its own (SAP's shift is ignored);
    // FINAL ASSEMBLY follows SAP's overnight shift; TEST & INSPECTION has no
    // shift in SAP, so the default.
    open();
    const defaultCard = (await screen.findByText("Every other work center")).parentElement!;
    expect(within(defaultCard).getByText(/^1 shift a day where SAP has no shift for the work center$/)).toBeInTheDocument();
    const table = (await screen.findAllByRole("table"))[0];
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent ?? "");
    const at = headers.findIndex((h) => h.includes("Shifts"));
    const cell = (wc: string) => within(within(table).getByText(wc).closest("tr")!).getAllByRole("cell")[at];
    await waitFor(() => expect(cell("90200001").textContent).toBe("SAP shift 7:00 AM – 3:30 AM next day, 50 min breaks"));
    expect(cell("90400001").textContent).toBe("3");
    expect(cell("90300001").textContent).toBe("1 (default)");
  });

  it("shows and sets each work center's jobs at once", async () => {
    // Demo: DEFAULT 1, TEST & INSPECTION 5 (benches), COIL WINDING follows SAP's people (1).
    const user = userEvent.setup();
    open();
    const defaultCard = (await screen.findByText("Every other work center")).parentElement!;
    expect(within(defaultCard).getByText(/^1 job at a time where SAP has no number of people$/)).toBeInTheDocument();
    const table = (await screen.findAllByRole("table"))[0];
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent ?? "");
    const at = headers.findIndex((h) => h.includes("Jobs at once"));
    const cell = (wc: string) => within(within(table).getByText(wc).closest("tr")!).getAllByRole("cell")[at];
    expect(cell("90300001").textContent).toBe("5");
    await waitFor(() => expect(cell("90400001").textContent).toBe("1 (SAP)"));

    await user.click(screen.getByRole("button", { name: "Edit 90400001" }));
    const dialog = screen.getByRole("dialog", { name: "Edit 90400001" });
    const box = within(dialog).getByRole("textbox", { name: /Jobs at once/ });
    await user.type(box, "60");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/whole number from 1 to 50/);
    await user.clear(box);
    await user.type(box, "2");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(async () =>
      expect((await listSfbSettings()).find((s) => s.workCenter === "90400001")?.jobsAtOnce).toBe(2),
    );
  });

  it("sets a work center's shifts a day, and back to SAP's shift", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole("button", { name: "Edit 90200001" }));
    let dialog = screen.getByRole("dialog", { name: "Edit 90200001" });
    await user.click(within(dialog).getByRole("radio", { name: "2" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(async () =>
      expect((await listSfbSettings()).find((s) => s.workCenter === "90200001")?.shiftsPerDay).toBe(2),
    );

    await user.click(await screen.findByRole("button", { name: "Edit 90200001" }));
    dialog = screen.getByRole("dialog", { name: "Edit 90200001" });
    expect(within(dialog).getByRole("radio", { name: "2" })).toBeChecked();
    // FINAL ASSEMBLY has a shift in SAP, so "not set" follows it, not the default.
    await user.click(within(dialog).getByRole("radio", { name: "SAP (7:00 AM – 3:30 AM next day)" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(async () =>
      expect((await listSfbSettings()).find((s) => s.workCenter === "90200001")?.shiftsPerDay).toBeNull(),
    );
  });

  it("the default always says how many shifts — no 'follow the default' on it", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole("button", { name: "Change default" }));
    const dialog = screen.getByRole("dialog", { name: "Default for every other work center" });
    expect(within(dialog).getByRole("radio", { name: "1" })).toBeChecked();
    expect(within(dialog).queryByRole("radio", { name: /Default/ })).toBeNull();
    await user.click(within(dialog).getByRole("radio", { name: "2" }));
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(async () =>
      expect((await listSfbSettings()).find((s) => s.workCenter === "DEFAULT")?.shiftsPerDay).toBe(2),
    );
  });

  it("lists SAP's shift per work center beside the hours at risk uses", async () => {
    // Demo SAP capacity: SMT LINE 1 06:00–15:30, 50 min breaks, 2 people;
    // HAND ASSEMBLY's is 06:00–07:00 (10 min of work), which doesn't count.
    open();
    const section = await screen.findByTestId("sap-shift-hours");
    expect(await within(section).findByText(/^4 of 6 work centers have a shift in SAP/)).toBeInTheDocument();
    const row = (wc: string) => within(section).getByText(wc).closest("tr")!;
    const smt = row("90100001");
    expect(within(smt).getByText("6:00 AM – 3:30 PM")).toBeInTheDocument();
    expect(within(smt).getByText("50 min")).toBeInTheDocument();
    expect(within(smt).getByText("8 h 40 min")).toBeInTheDocument();
    expect(within(smt).getByText("SAP's shift")).toBeInTheDocument();
    expect(within(smt).getByText("2 (SAP)")).toBeInTheDocument();
    const hand = row("90500001");
    expect(within(hand).getByText("Under an hour's work — not used")).toBeInTheDocument();
    expect(within(row("90300001")).getByText("No shift in SAP")).toBeInTheDocument();
    expect(within(hand).getByText("Default: 1 shift a day")).toBeInTheDocument();
    // COIL WINDING's own 3 shifts win over SAP's.
    expect(within(row("90400001")).getByText("Set here: 3 shifts a day")).toBeInTheDocument();
  });

  it("shows the plant's three shift times", async () => {
    open();
    const card = await screen.findByTestId("shift-times");
    expect(within(card).getByText("6:00 AM – 3:00 PM", { exact: false })).toBeInTheDocument();
    expect(within(card).getByText("2:00 PM – 11:00 PM", { exact: false })).toBeInTheDocument();
    expect(within(card).getByText("10:00 PM – 9:00 AM next day", { exact: false })).toBeInTheDocument();
    expect(within(card).queryByText(/not set yet/)).toBeNull();
  });

  it("changes a shift's times on the DEFAULT row, keeping its close rule", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole("button", { name: "Change shift times" }));
    const dialog = screen.getByRole("dialog", { name: "Shift times" });
    const start = within(dialog).getByLabelText("Shift 1 starts");
    await user.clear(start);
    await user.type(start, "05:30");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(async () =>
      expect((await listSfbSettings()).find((s) => s.workCenter === "DEFAULT")).toMatchObject({
        shiftTimes: "05:30-15:00\n14:00-23:00\n22:00-09:00",
        jobsAtOnce: 1,
        cleanupOn: true,
        closeAfterHours: 16,
        shiftsPerDay: 1,
      }),
    );
    expect(await within(await screen.findByTestId("shift-times")).findByText("5:30 AM – 3:00 PM", { exact: false })).toBeInTheDocument();
  });

  it("refuses a shift that starts and ends at the same time", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole("button", { name: "Change shift times" }));
    const dialog = screen.getByRole("dialog", { name: "Shift times" });
    const end = within(dialog).getByLabelText("Shift 2 ends");
    await user.clear(end);
    await user.type(end, "14:00");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/Shift 2: .*same time/);
    expect((await listSfbSettings()).find((s) => s.workCenter === "DEFAULT")?.shiftTimes).toBe(
      "06:00-15:00\n14:00-23:00\n22:00-09:00",
    );
  });

  it("refuses a limit that isn't whole hours from 1 to 720", async () => {
    const user = userEvent.setup();
    open();
    await user.click(await screen.findByRole("button", { name: "Change default" }));
    const dialog = screen.getByRole("dialog", { name: "Default for every other work center" });
    const box = within(dialog).getByRole("textbox", { name: /Close after/ });
    await user.clear(box);
    await user.type(box, "0");
    await user.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent(/Between 1 and 720/);
    expect((await listSfbSettings()).find((s) => s.workCenter === "DEFAULT")?.closeAfterHours).toBe(16);
  });
});

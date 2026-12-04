import { describe, expect, it } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { QuoteLineTable } from "@/types/quote";
import { QuoteLineTableEditor } from "./QuoteLineTableEditor";

// The line's notes table editor (Ray, 2026-12-03): optional, Item | Amount to
// start, rows and columns added, Excel cells pasted from any cell.

let latest: QuoteLineTable | null = null;
function Harness({ start = null }: { start?: QuoteLineTable | null }) {
  const [t, setT] = useState<QuoteLineTable | null>(start);
  latest = t;
  return <QuoteLineTableEditor table={t} onChange={setT} />;
}

describe("QuoteLineTableEditor", () => {
  it("starts with no table; Add a table gives Item | Amount and one row", async () => {
    render(<Harness />);
    await userEvent.click(screen.getByRole("button", { name: "Add a table" }));
    expect(latest).toEqual({ columns: ["Item", "Amount"], rows: [["", ""]] });
    await userEvent.type(screen.getByLabelText("Row 1, Item"), "Fixture NRE");
    await userEvent.type(screen.getByLabelText("Row 1, Amount"), "$4,500");
    expect(latest!.rows[0]).toEqual(["Fixture NRE", "$4,500"]);
  });

  it("adds a row and a column, up to four columns, and removes the table", async () => {
    render(<Harness start={{ columns: ["Item", "Amount"], rows: [["a", "1"]] }} />);
    await userEvent.click(screen.getByRole("button", { name: /Row/ }));
    expect(latest!.rows).toHaveLength(2);
    await userEvent.click(screen.getByRole("button", { name: /Column/ }));
    await userEvent.click(screen.getByRole("button", { name: /Column/ }));
    expect(latest!.columns).toHaveLength(4);
    expect(screen.getByRole("button", { name: /Column/ })).toBeDisabled();
    expect(latest!.rows.every((r) => r.length === 4)).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Remove table" }));
    expect(latest).toBeNull();
  });

  it("pasting cells from Excel fills the grid from that cell, adding rows", () => {
    render(<Harness start={{ columns: ["Item", "Amount"], rows: [["", ""]] }} />);
    fireEvent.paste(screen.getByLabelText("Row 1, Item"), {
      clipboardData: { getData: () => "Fixture NRE\t$4,500.00\nFAI\t$850.00\tignored" },
    });
    expect(latest!.rows).toEqual([
      ["Fixture NRE", "$4,500.00"],
      ["FAI", "$850.00"],
    ]);
  });
});

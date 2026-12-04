import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "@/test/render";
import type { Supplier } from "@/types/task";

// Mock mode: the demo notifications (MOCK_SAP_QM_NOTIFICATIONS) are invented —
// Arrow Electronics (103832) has one overdue, one open, one completed. Only
// the READ can be made to fail, for the refusal.
const failRead = vi.hoisted(() => ({ error: null as unknown }));
vi.mock("@/api/supplierQmNotifications", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/api/supplierQmNotifications")>();
  return {
    ...actual,
    listSapQmNotifications: () =>
      failRead.error ? Promise.reject(failRead.error) : actual.listSapQmNotifications(),
  };
});

import { FabricRequestError } from "@/api/fabric";
import { SupplierQmCard } from "./SupplierQmCard";

const ARROW = { id: 25, companyName: "Arrow Electronics", businessPartnerNumber: "103832" } as Supplier;

beforeEach(() => {
  failRead.error = null;
});

describe("SupplierQmCard", () => {
  it("lists the supplier's notifications, overdue first, with the counts", async () => {
    renderWithProviders(<SupplierQmCard supplier={ARROW} />);
    const card = await screen.findByRole("region", { name: "Quality notifications" });
    expect(await within(card).findByRole("heading", { name: "Quality notifications (3)" })).toBeInTheDocument();
    expect(within(card).getByText(/2 open/)).toBeInTheDocument();
    expect(within(card).getByText("1 overdue")).toBeInTheDocument();

    const rows = within(within(card).getByRole("table")).getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getAllByRole("cell")[1].firstElementChild?.textContent)).toEqual([
      "200009101",
      "200009144",
      "200008870",
    ]);
    expect(within(rows[0]).getByText("Wrong date code on reel")).toBeInTheDocument();
    expect(within(rows[0]).getByText("1004-0221-00")).toBeInTheDocument();
    expect(within(card).getByText(/refreshed nightly/)).toBeInTheDocument();
  });

  it("says when SAP has none for the supplier", async () => {
    renderWithProviders(
      <SupplierQmCard supplier={{ id: 9, companyName: "Nobody", businessPartnerNumber: "999999" } as Supplier} />,
    );
    expect(await screen.findByText("SAP has no quality notifications for this supplier.")).toBeInTheDocument();
  });

  it("says a supplier with no BP number can't be matched", async () => {
    renderWithProviders(
      <SupplierQmCard supplier={{ id: 9, companyName: "Nobody", businessPartnerNumber: "" } as Supplier} />,
    );
    expect(await screen.findByText(/has no BP number/)).toBeInTheDocument();
  });

  it("says why when SAP can't be read, rather than showing none", async () => {
    failRead.error = new FabricRequestError("x", "http", { status: 403 });
    renderWithProviders(<SupplierQmCard supplier={ARROW} />);
    expect(await screen.findByText(/can't read SAP quality notifications/)).toBeInTheDocument();
    expect(screen.queryByText("SAP has no quality notifications for this supplier.")).not.toBeInTheDocument();
  });
});

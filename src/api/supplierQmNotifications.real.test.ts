import { beforeEach, describe, expect, it, vi } from "vitest";

// SAP quality notifications in REAL mode — the GraphQL sent to Fabric, the
// paging, and how a refusal reads. Invisible from mock mode, which builds no
// query. Every value here is invented; the repo is public.

const fabricQuery = vi.hoisted(() => vi.fn());

vi.mock("./fabric", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./fabric")>();
  return { ...actual, fabricQuery };
});

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, USE_MOCK: false, FABRIC_ENABLED: true };
});

import { FabricRequestError } from "./fabric";
import { describeQmNotificationsFailure, listSapQmNotifications } from "./supplierQmNotifications";

// A BLOCK body — a returned mock would run as the test's cleanup.
beforeEach(() => {
  fabricQuery.mockReset();
});

const row = (n: string) => ({
  NOTIFICATION: n,
  STATUS: "Outstanding",
  IS_OPEN: 1,
  IS_OVERDUE: 0,
  VENDOR: "0000900001",
  CREATED_ON: "2026-05-04T00:00:00Z",
  MATERIAL: "1000123400",
  QTY_UOM: "ST",
});

const page = (ns: string[], next: string | null) => ({
  tbl_arc_vendor_qm_notifications: { items: ns.map(row), endCursor: next, hasNextPage: next !== null },
});

describe("listSapQmNotifications (real mode)", () => {
  it("asks for the table under its own name — no extra s", async () => {
    fabricQuery.mockResolvedValue(page(["300000001"], null));
    await listSapQmNotifications();
    const [query, variables] = fabricQuery.mock.calls[0];
    expect(query).toContain("tbl_arc_vendor_qm_notifications(first: 1000, after: $after)");
    expect(query).not.toContain("notificationss");
    expect(query).toContain("NOTIFICATION");
    expect(query).toContain("VENDOR");
    expect(variables).toEqual({ after: null });
  });

  it("follows the cursor to the last page, and reads each row", async () => {
    fabricQuery
      .mockResolvedValueOnce(page(["300000001"], "c1"))
      .mockResolvedValueOnce(page(["300000002"], null));
    const rows = await listSapQmNotifications();
    expect(rows.map((r) => r.notification)).toEqual(["300000001", "300000002"]);
    expect(fabricQuery.mock.calls[1][1]).toEqual({ after: "c1" });
    // SAP's padding off the vendor, the material dashed, ST read as pieces,
    // the DATE column read as the day it names.
    expect(rows[0]).toMatchObject({ vendorKey: "900001", material: "1000-1234-00", unit: "pc", isOpen: true });
    expect(rows[0].createdOn?.toISOString()).toBe("2026-05-04T12:00:00.000Z");
  });

  it("refuses to hand back a partial table when the cursor never ends", async () => {
    fabricQuery.mockResolvedValue(page(["300000001"], "again"));
    await expect(listSapQmNotifications()).rejects.toThrow(/partial/);
  });

  it("says a refused read is an access question", () => {
    const err = new FabricRequestError("x", "http", { status: 403 });
    expect(describeQmNotificationsFailure(err)).toMatch(/can't read SAP quality notifications/);
  });
});

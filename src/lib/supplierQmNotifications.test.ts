import { describe, expect, it } from "vitest";
import {
  compareQmNotifications,
  indexSapQmNotifications,
  qmDate,
  qmNotificationsFor,
  qmStatusLabel,
  qmUnit,
  summarizeQm,
  toSapQmNotification,
  type SapQmNotificationRow,
} from "./supplierQmNotifications";

// Invented notifications, shaped like tbl_arc_vendor_qm_notifications.

function n(id: string, extra: SapQmNotificationRow = {}) {
  return toSapQmNotification({
    NOTIFICATION: id,
    VENDOR: "500101",
    STATUS: "Outstanding",
    IS_OPEN: 1,
    IS_OVERDUE: 0,
    CREATED_ON: "2026-01-01T00:00:00Z",
    ...extra,
  });
}

describe("qmDate", () => {
  it("reads a DATE column as the day it names, not an instant", () => {
    expect(qmDate("2020-01-07T00:00:00Z")?.toISOString()).toBe("2020-01-07T12:00:00.000Z");
    expect(qmDate(null)).toBeNull();
    expect(qmDate("")).toBeNull();
  });
});

describe("qmUnit", () => {
  it("reads SAP's piece codes as pc and leaves others alone", () => {
    expect(qmUnit("ST")).toBe("pc");
    expect(qmUnit("KG")).toBe("KG");
  });
});

describe("toSapQmNotification", () => {
  it("dashes a 10-digit material and keys the vendor without SAP's padding", () => {
    const row = n("1", { VENDOR: "0000500101", MATERIAL: "1000276300", COMPLAINT_QTY: "40" });
    expect(row.vendorKey).toBe("500101");
    expect(row.material).toBe("1000-2763-00");
    expect(row.complaintQty).toBe(40);
  });
});

describe("indexing and order", () => {
  const rows = [
    n("1", { IS_OPEN: 0, STATUS: "Completed", CREATED_ON: "2026-06-01T00:00:00Z" }),
    n("2", { IS_OVERDUE: 1, CREATED_ON: "2024-01-01T00:00:00Z" }),
    n("3", { CREATED_ON: "2026-02-01T00:00:00Z" }),
    n("4", { CREATED_ON: "2026-05-01T00:00:00Z" }),
    n("5", { VENDOR: "500102" }),
  ];

  it("finds a supplier's notifications by BP number: overdue, open newest first, then closed", () => {
    const index = indexSapQmNotifications(rows);
    expect(qmNotificationsFor(index, "500101").map((r) => r.notification)).toEqual(["2", "4", "3", "1"]);
    expect(qmNotificationsFor(index, "0500101").length).toBe(4);
    expect(qmNotificationsFor(index, "")).toEqual([]);
  });

  it("counts open and overdue", () => {
    expect(summarizeQm(rows.slice(0, 4))).toEqual({ total: 4, open: 3, overdue: 1 });
  });

  it("sorts with the same rule the index uses", () => {
    expect([...rows.slice(0, 4)].sort(compareQmNotifications)[0].notification).toBe("2");
  });
});

describe("qmStatusLabel", () => {
  it("says overdue, open and completed in words", () => {
    expect(qmStatusLabel(n("1", { IS_OVERDUE: 1, DAYS_OPEN: 210 }))).toBe("Overdue · 210 days open");
    expect(qmStatusLabel(n("1", { STATUS: "In process", DAYS_OPEN: 1 }))).toBe("In process · 1 day open");
    expect(qmStatusLabel(n("1", { IS_OPEN: 0, STATUS: "Completed", COMPLETED_ON: null }))).toBe("Completed");
  });
});

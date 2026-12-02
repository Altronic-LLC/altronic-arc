import { USE_MOCK } from "./config";
import { fabricQuery, FabricAuthError, FabricNotConfiguredError, FabricRequestError } from "./fabric";
import { mockDelay } from "./mockLatency";
import { MOCK_SAP_QM_NOTIFICATIONS } from "@/data/srmMockData";
import {
  SAP_QM_NOTIFICATION_FIELDS,
  toSapQmNotification,
  type SapQmNotification,
  type SapQmNotificationRow,
} from "@/lib/supplierQmNotifications";

// =============================================================================
// SAP quality notifications against vendors — READ-ONLY, through Fabric
// (Altronic-LLC/BusinessIT#84; Tim, 2026-12-01).
//
// The warehouse table is `tbl_arc_vendor_qm_notifications`, and on the
// GraphQL API it is exposed under the SAME name (no extra `s` — the name
// already ends in one; proven with a live query). Who may read it is
// Fabric's call: the group that reads supplier performance.
//
// 246 rows at discovery, so the whole table is read once and matched to
// suppliers by BP number in the browser.
// =============================================================================

/** The GraphQL name of the warehouse table `tbl_arc_vendor_qm_notifications`. */
export const SAP_QM_NOTIFICATIONS_TABLE = "tbl_arc_vendor_qm_notifications";

const PAGE_SIZE = 1000;

/** Far past the table's size; a cursor that never ends must not yield a partial list. */
const MAX_PAGES = 20;

/** Real mode reads the warehouse; the demo answers from invented rows. */
export const SAP_QM_NOTIFICATIONS_LIVE = !USE_MOCK;

export async function listSapQmNotifications(): Promise<SapQmNotification[]> {
  if (!SAP_QM_NOTIFICATIONS_LIVE) {
    return mockDelay(MOCK_SAP_QM_NOTIFICATIONS.map(toSapQmNotification));
  }

  const query = `query($after: String) {
  ${SAP_QM_NOTIFICATIONS_TABLE}(first: ${PAGE_SIZE}, after: $after) {
    items { ${SAP_QM_NOTIFICATION_FIELDS.join(" ")} }
    endCursor
    hasNextPage
  }
}`;

  const rows: SapQmNotificationRow[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const data: Record<
      string,
      { items?: SapQmNotificationRow[] | null; endCursor?: string | null; hasNextPage?: boolean } | null
    > = await fabricQuery(query, { after });
    const result = data[SAP_QM_NOTIFICATIONS_TABLE];
    rows.push(...(result?.items ?? []));
    if (!result?.hasNextPage || !result.endCursor) return rows.map(toSapQmNotification);
    after = result.endCursor;
  }
  throw new Error(
    `SAP's quality notifications ran past ${MAX_PAGES * PAGE_SIZE} rows — not showing a partial list.`,
  );
}

/** Why the notifications couldn't be read, in words. */
export function describeQmNotificationsFailure(err: unknown): string {
  if (err instanceof FabricNotConfiguredError) return "SAP data isn't connected to ARC.";
  if (err instanceof FabricAuthError) {
    if (err.cause === "account") return err.message;
    return "Your sign-in can't read SAP yet — ARC hasn't been given Fabric access for your account.";
  }
  if (
    err instanceof FabricRequestError &&
    err.cause === "http" &&
    (err.detail.status === 401 || err.detail.status === 403)
  ) {
    return "Your account can't read SAP quality notifications — ask an admin for access.";
  }
  return "Couldn't reach SAP just now.";
}

import { USE_MOCK } from "./config";
import { fabricQuery, FabricAuthError, FabricNotConfiguredError, FabricRequestError } from "./fabric";
import { mockDelay } from "./mockLatency";
import {
  buildMockShopFloorSchedule,
  buildMockShopFloorStatus,
  MOCK_SHOP_FLOOR_EMPLOYEES,
  MOCK_SHOP_FLOOR_WORK_CENTERS,
} from "@/data/shopFloorMockData";
import {
  SHOP_FLOOR_DETAIL_FIELDS,
  SHOP_FLOOR_OVERVIEW_FIELDS,
  SHOP_FLOOR_STATUS_FIELDS,
  SHOP_FLOOR_WORK_CENTER_FIELDS,
  toShopFloorBoardStatus,
  toShopFloorOp,
  toShopFloorWorkCenter,
  type ShopFloorBoardStatus,
  type ShopFloorBoardStatusRow,
  type ShopFloorOp,
  type ShopFloorScheduleRow,
  type ShopFloorWorkCenter,
  type ShopFloorWorkCenterRow,
} from "@/lib/shopFloor";

// =============================================================================
// Shop Floor Management — SAP's open operations, READ-ONLY, through Fabric.
//
// The `shopfloor` schema of the Altronic_Business_IT warehouse, on the SAME
// API for GraphQL item ARC already reads (FABRIC_GRAPHQL_ENDPOINT). Fabric
// names a table's query after the table plus an `s`, with NO schema prefix —
// checked live 2026-11-12 (introspection is off, so a query is the only
// proof): `schedules`, `work_centers`, `vw_board_statuses`.
//
// The handoff's APP_CONTRACT assumes an "ARC server" with a service principal
// polling Fabric for the kiosks. ARC has no server, so each browser reads with
// the signed-in person's own delegated token, like Supplier Performance — and
// who may read it is Fabric's call (permissions on the GraphQL item).
//
// ARC never writes to Fabric. Nothing here can.
// =============================================================================

export const SHOP_FLOOR_SCHEDULE_TABLE = "schedules";
export const SHOP_FLOOR_WORK_CENTER_TABLE = "work_centers";
export const SHOP_FLOOR_STATUS_VIEW = "vw_board_statuses";

/** Real mode only; the demo answers from invented data. */
export const SHOP_FLOOR_LIVE = !USE_MOCK;

const PAGE_SIZE = 5000;

/**
 * ~11,400 open operations at build. Reaching this means a cursor that never
 * ends — and a partial schedule would quietly show work centers as clear.
 */
const MAX_PAGES = 20;

interface Page<T> {
  items?: T[] | null;
  endCursor?: string | null;
  hasNextPage?: boolean;
}

/**
 * Every row of a table, page by page. `filterArg` / `varDefs` add a filter
 * that travels as a VARIABLE — a value is never spliced into the query text.
 */
async function readAll<T>(
  table: string,
  fields: readonly string[],
  opts: { varDefs?: string; filterArg?: string; variables?: Record<string, unknown> } = {},
): Promise<T[]> {
  const vars = ["$after: String", opts.varDefs].filter(Boolean).join(", ");
  const args = [`first: ${PAGE_SIZE}`, "after: $after", opts.filterArg].filter(Boolean).join(", ");
  const query = `query(${vars}) {
  ${table}(${args}) {
    items { ${fields.join(" ")} }
    endCursor
    hasNextPage
  }
}`;
  const rows: T[] = [];
  let after: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const data: Record<string, Page<T> | null> = await fabricQuery(query, { ...opts.variables, after });
    const result = data[table];
    rows.push(...(result?.items ?? []));
    if (!result?.hasNextPage || !result.endCursor) return rows;
    after = result.endCursor;
  }
  throw new Error(`The shop floor ${table} table ran past ${MAX_PAGES * PAGE_SIZE} rows — not reading a partial table.`);
}

/** The last good SAP load — what "Schedule from SAP at 2:30 PM" reads. */
export async function getShopFloorBoardStatus(): Promise<ShopFloorBoardStatus> {
  if (!SHOP_FLOOR_LIVE) return mockDelay(toShopFloorBoardStatus(buildMockShopFloorStatus()));
  const data: Record<string, { items?: ShopFloorBoardStatusRow[] | null } | null> = await fabricQuery(
    `query { ${SHOP_FLOOR_STATUS_VIEW} { items { ${SHOP_FLOOR_STATUS_FIELDS.join(" ")} } } }`,
  );
  return toShopFloorBoardStatus(data[SHOP_FLOOR_STATUS_VIEW]?.items?.[0]);
}

/** Every work center at plant 4222 (67 at build). */
export async function listShopFloorWorkCenters(): Promise<ShopFloorWorkCenter[]> {
  if (!SHOP_FLOOR_LIVE) return mockDelay(MOCK_SHOP_FLOOR_WORK_CENTERS.map(toShopFloorWorkCenter));
  const rows = await readAll<ShopFloorWorkCenterRow>(SHOP_FLOOR_WORK_CENTER_TABLE, SHOP_FLOOR_WORK_CENTER_FIELDS);
  return rows.map(toShopFloorWorkCenter);
}

/** EVERY open operation, lean columns — the plant-wide overview. */
export async function listShopFloorSchedule(): Promise<ShopFloorOp[]> {
  if (!SHOP_FLOOR_LIVE) return mockDelay(buildMockShopFloorSchedule().map(toShopFloorOp));
  const rows = await readAll<ShopFloorScheduleRow>(SHOP_FLOOR_SCHEDULE_TABLE, SHOP_FLOOR_OVERVIEW_FIELDS);
  return rows.map(toShopFloorOp);
}

/** One work center's open operations, every column the page shows. */
export async function listShopFloorWorkCenterOps(workCenter: string): Promise<ShopFloorOp[]> {
  if (!SHOP_FLOOR_LIVE) {
    return mockDelay(
      buildMockShopFloorSchedule()
        .filter((r) => r.WORK_CENTER === workCenter)
        .map(toShopFloorOp),
    );
  }
  const rows = await readAll<ShopFloorScheduleRow>(SHOP_FLOOR_SCHEDULE_TABLE, SHOP_FLOOR_DETAIL_FIELDS, {
    varDefs: "$wc: String!",
    filterArg: "filter: { WORK_CENTER: { eq: $wc } }",
    variables: { wc: workCenter },
  });
  return rows.map(toShopFloorOp);
}

/** `tbl_arc_employee` — the kiosk's badge check. EMPLOYEE_NUMBER IS the badge number (Tim, 2026-11-12). */
export const SHOP_FLOOR_EMPLOYEE_TABLE = "tbl_arc_employees";

export interface ShopFloorEmployee {
  number: string;
  name: string;
}

/**
 * The employee a badge belongs to, or null when nobody has that number.
 * ONE row, looked up by number — never the whole table into a kiosk page
 * (it's personal data, and the whole read took 9 s). The number travels as a
 * variable; EMPLOYEE_NUMBER is a six-digit string column.
 */
export async function findShopFloorEmployee(number: string): Promise<ShopFloorEmployee | null> {
  if (!SHOP_FLOOR_LIVE) {
    const row = MOCK_SHOP_FLOOR_EMPLOYEES.find((e) => e.EMPLOYEE_NUMBER === number);
    return mockDelay(row ? { number: row.EMPLOYEE_NUMBER, name: row.EMPLOYEE_NAME } : null);
  }
  const data: Record<string, { items?: { EMPLOYEE_NUMBER?: string | null; EMPLOYEE_NAME?: string | null }[] | null } | null> =
    await fabricQuery(
      `query($n: String!) {
  ${SHOP_FLOOR_EMPLOYEE_TABLE}(first: 1, filter: { EMPLOYEE_NUMBER: { eq: $n } }) {
    items { EMPLOYEE_NUMBER EMPLOYEE_NAME }
  }
}`,
      { n: number },
    );
  const row = data[SHOP_FLOOR_EMPLOYEE_TABLE]?.items?.[0];
  if (!row) return null;
  const name = (row.EMPLOYEE_NAME ?? "").trim();
  return { number: (row.EMPLOYEE_NUMBER ?? number).trim(), name: name || `Badge ${number}` };
}

/** Why the schedule couldn't be read, in words. */
export function describeShopFloorFailure(err: unknown): string {
  if (err instanceof FabricNotConfiguredError) return "SAP data isn't connected to ARC.";
  if (err instanceof FabricAuthError) {
    if (err.cause === "account") return err.message;
    return "Your sign-in can't read SAP yet — ARC hasn't been given Fabric access for your account.";
  }
  if (err instanceof FabricRequestError && err.cause === "http" && (err.detail.status === 401 || err.detail.status === 403)) {
    return "Your account can't read the SAP shop floor schedule — ask an admin for access.";
  }
  return "Couldn't reach SAP just now.";
}

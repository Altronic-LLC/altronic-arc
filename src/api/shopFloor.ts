import { SHOP_FLOOR_KIOSK_ORDER_TYPES, USE_MOCK } from "./config";
import { fabricQuery, FabricAuthError, FabricNotConfiguredError, FabricRequestError } from "./fabric";
import { mockDelay } from "./mockLatency";
import {
  buildMockWorkdayCalendar,
  buildMockShopFloorSchedule,
  buildMockShopFloorStatus,
  buildMockConfirmations,
  buildMockLastConfirmations,
  buildMockBuildRequestOps,
  buildMockOrderConfirmations,
  MOCK_SHOP_FLOOR_CAPACITY,
  MOCK_SHOP_FLOOR_EMPLOYEES,
  MOCK_SHOP_FLOOR_WORK_CENTERS,
} from "@/data/shopFloorMockData";
import {
  SHOP_FLOOR_DETAIL_FIELDS,
  SHOP_FLOOR_OVERVIEW_FIELDS,
  SHOP_FLOOR_STATUS_FIELDS,
  SHOP_FLOOR_WORK_CENTER_FIELDS,
  toShopFloorBoardStatus,
  shopFloorOpMapper,
  toShopFloorWorkCenter,
  type ShopFloorBoardStatus,
  type ShopFloorBoardStatusRow,
  type ShopFloorOp,
  type ShopFloorScheduleRow,
  type ShopFloorWorkCenter,
  type ShopFloorWorkCenterRow,
} from "@/lib/shopFloor";
import { fabricDateOnly, plantLocalToInstant } from "@/lib/plantTime";
import type { WorkdayCalendar } from "@/lib/shopFloorRisk";
import { SAP_CAPACITY_FIELDS, sapCapacityByWorkCenter, type SapCapacity, type SapCapacityRow } from "@/lib/shopFloorShifts";
import {
  ORDER_CONFIRMATION_FIELDS,
  toOrderConfirmation,
  type OrderConfirmation,
  type OrderConfirmationRow,
} from "@/lib/shopFloorOrderTree";
import {
  BUILD_REQUEST_OP_FIELDS,
  toBuildRequestOp,
  type BuildRequestOp,
  type BuildRequestOpRow,
} from "@/lib/shopFloorBuildRequests";
import {
  SHOP_FLOOR_CONFIRMATION_FIELDS,
  toShopFloorConfirmation,
  type ShopFloorConfirmation,
  type ShopFloorConfirmationRow,
} from "@/lib/shopFloorPerformance";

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
/** SAP's factory calendar (shopfloor.workday_calendar) — a year back, two ahead. */
export const SHOP_FLOOR_CALENDAR_TABLE = "workday_calendars";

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

/**
 * The order's BASIC finish (AFKO.GLTRP) — the date planners set and Ops calls
 * "due". The warehouse has only ORDER_DUE_DATE today, which is GLTRS, the
 * SCHEDULED finish SAP calculates (02_rpt_vw_shopfloor_schedule.sql). So the
 * schedule reads ASK for this column and, when Fabric answers that the field
 * doesn't exist, read without it and remember that for the session — the
 * MRB Watchers arrangement. The day Fabric adds the column, "late" moves to
 * the basic finish with no change here (toShopFloorOp prefers it).
 */
export const ORDER_BASIC_FINISH_FIELD = "ORDER_BASIC_FINISH";
let basicFinishAvailable: boolean | null = null;

/** Tests: forget what was learned about ORDER_BASIC_FINISH. */
export function __resetShopFloorFieldProbe(): void {
  basicFinishAvailable = null;
}

/** Which date "late" is measured against right now, for the screens to say. */
export function orderDueDateSource(): "basic finish" | "scheduled finish" | null {
  return basicFinishAvailable === null ? null : basicFinishAvailable ? "basic finish" : "scheduled finish";
}

function namesUnknownField(err: unknown, field: string): boolean {
  return (
    err instanceof FabricRequestError &&
    err.cause === "graphql" &&
    JSON.stringify(err.detail.errors ?? err.message).includes(field)
  );
}

async function readSchedule(
  fields: readonly string[],
  opts?: Parameters<typeof readAll>[2],
): Promise<ShopFloorScheduleRow[]> {
  if (basicFinishAvailable !== false) {
    try {
      const rows = await readAll<ShopFloorScheduleRow>(SHOP_FLOOR_SCHEDULE_TABLE, [...fields, ORDER_BASIC_FINISH_FIELD], opts);
      basicFinishAvailable = true;
      return rows;
    } catch (err) {
      if (!namesUnknownField(err, ORDER_BASIC_FINISH_FIELD)) throw err;
      basicFinishAvailable = false;
    }
  }
  return readAll<ShopFloorScheduleRow>(SHOP_FLOOR_SCHEDULE_TABLE, fields, opts);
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

/** A schedule row as an op, judged against the configured KIOSK order types (lib/ can't read config). */
const toOp = shopFloorOpMapper(SHOP_FLOOR_KIOSK_ORDER_TYPES);

/** EVERY open operation, lean columns — the plant-wide overview. */
export async function listShopFloorSchedule(): Promise<ShopFloorOp[]> {
  if (!SHOP_FLOOR_LIVE) return mockDelay(buildMockShopFloorSchedule().map(toOp));
  const rows = await readSchedule(SHOP_FLOOR_OVERVIEW_FIELDS);
  return rows.map(toOp);
}

/** One work center's open operations, every column the page shows. */
export async function listShopFloorWorkCenterOps(workCenter: string): Promise<ShopFloorOp[]> {
  if (!SHOP_FLOOR_LIVE) {
    return mockDelay(
      buildMockShopFloorSchedule()
        .filter((r) => r.WORK_CENTER === workCenter)
        .map(toOp),
    );
  }
  const rows = await readSchedule(SHOP_FLOOR_DETAIL_FIELDS, {
    varDefs: "$wc: String!",
    filterArg: "filter: { WORK_CENTER: { eq: $wc } }",
    variables: { wc: workCenter },
  });
  return rows.map(toOp);
}

/** Fabric's `in` filter takes at most 100 values (measured live, 2026-11-05). */
const IN_FILTER_MAX = 100;

/**
 * Every open operation on the given ORDERS, lean columns, wherever they're
 * done — what the kiosk needs to know an order's later steps for "at risk",
 * without reading the whole plant. 100 orders a request, sent together.
 */
export async function listShopFloorOrderOps(
  orderNos: readonly string[],
  /** Every column a work center's page shows (the Orders view) instead of the lean ones. */
  detail = false,
): Promise<ShopFloorOp[]> {
  const orders = [...new Set(orderNos.filter(Boolean))].sort();
  if (orders.length === 0) return [];
  if (!SHOP_FLOOR_LIVE) {
    const wanted = new Set(orders);
    return mockDelay(
      buildMockShopFloorSchedule()
        .filter((r) => wanted.has(r.ORDER_NO ?? ""))
        .map(toOp),
    );
  }
  const chunks: string[][] = [];
  for (let i = 0; i < orders.length; i += IN_FILTER_MAX) chunks.push(orders.slice(i, i + IN_FILTER_MAX));
  const pages = await Promise.all(
    chunks.map((o) =>
      readSchedule(detail ? SHOP_FLOOR_DETAIL_FIELDS : SHOP_FLOOR_OVERVIEW_FIELDS, {
        varDefs: "$o: [String!]",
        filterArg: "filter: { ORDER_NO: { in: $o } }",
        variables: { o },
      }),
    ),
  );
  return pages.flat().map(toOp);
}

interface CalendarRow {
  CAL_DATE?: string | null;
  IS_WORKDAY?: number | boolean | null;
}

/**
 * SAP's factory calendar: plant day → working day. 1,096 rows in one read
 * (~3 s, checked live 2026-11-19); CAL_DATE is a plain date stamped T00:00Z.
 */
export async function listWorkdayCalendar(): Promise<WorkdayCalendar> {
  const rows: CalendarRow[] = SHOP_FLOOR_LIVE
    ? await readAll<CalendarRow>(SHOP_FLOOR_CALENDAR_TABLE, ["CAL_DATE", "IS_WORKDAY"])
    : await mockDelay(buildMockWorkdayCalendar());
  const out = new Map<string, boolean>();
  for (const r of rows) {
    const day = fabricDateOnly(r.CAL_DATE);
    if (day) out.set(day, r.IS_WORKDAY === 1 || r.IS_WORKDAY === true);
  }
  return out;
}

/** SAP's work center capacity (shopfloor.wc_capacity) — shift, breaks, people. */
export const SHOP_FLOOR_CAPACITY_TABLE = "wc_capacities";

/**
 * Each work center's LABOR capacity: SAP's shift window (or none), breaks
 * and people. 100 rows (59 labor) in one read, ~2.5 s — checked live
 * 2026-12-01.
 */
export async function listWorkCenterCapacity(): Promise<SapCapacity> {
  const rows: SapCapacityRow[] = SHOP_FLOOR_LIVE
    ? await readAll<SapCapacityRow>(SHOP_FLOOR_CAPACITY_TABLE, SAP_CAPACITY_FIELDS)
    : await mockDelay(MOCK_SHOP_FLOOR_CAPACITY);
  return sapCapacityByWorkCenter(rows);
}

/** SAP's confirmations (shopfloor.confirmation) — what was turned out. */
export const SHOP_FLOOR_CONFIRMATION_TABLE = "confirmations";

/**
 * One work center's confirmations posted on or after `sinceDay`
 * (`yyyy-mm-dd`), no personnel numbers. POSTING_DATE is a DateTime in the
 * GraphQL schema (a Date variable is refused), so the day goes as midnight
 * UTC — Fabric stamps the date that way. Two weeks at the pilot work center
 * was 80 rows, ~4 s cold (checked live 2026-12-01).
 */
export async function listShopFloorConfirmations(workCenter: string, sinceDay: string): Promise<ShopFloorConfirmation[]> {
  if (!SHOP_FLOOR_LIVE) {
    return mockDelay(
      buildMockConfirmations()
        .filter((r) => r.WORK_CENTER === workCenter && (fabricDateOnly(r.POSTING_DATE) ?? "") >= sinceDay)
        .map(toShopFloorConfirmation),
    );
  }
  const rows = await readAll<ShopFloorConfirmationRow>(SHOP_FLOOR_CONFIRMATION_TABLE, SHOP_FLOOR_CONFIRMATION_FIELDS, {
    varDefs: "$wc: String!, $since: DateTime",
    filterArg: "filter: { WORK_CENTER: { eq: $wc }, POSTING_DATE: { gte: $since } }",
    variables: { wc: workCenter, since: `${sinceDay}T00:00:00Z` },
  });
  return rows.map(toShopFloorConfirmation);
}

/**
 * When each op was LAST confirmed in SAP — the latest ENTERED_AT per
 * ORDER_OP_KEY, for splitting Started in SAP into active and idle
 * (lib/shopFloorSapActivity). 100 keys a request (Fabric's `in` limit), sent
 * together. Plant-wide, ~460 Started-in-SAP ops took ~5 s (live 2026-12-01).
 * An op with no confirmation on record is simply absent from the map.
 */
export async function listLastConfirmations(orderOpKeys: readonly string[]): Promise<Map<string, Date>> {
  const keys = [...new Set(orderOpKeys.filter(Boolean))].sort();
  const out = new Map<string, Date>();
  const keep = (key: string | null | undefined, entered: string | null | undefined) => {
    const at = plantLocalToInstant(entered);
    const k = (key ?? "").trim();
    if (!k || !at) return;
    const seen = out.get(k);
    if (!seen || at > seen) out.set(k, at);
  };
  if (keys.length === 0) return out;
  if (!SHOP_FLOOR_LIVE) {
    const wanted = new Set(keys);
    for (const r of await mockDelay(buildMockLastConfirmations())) if (wanted.has(r.ORDER_OP_KEY)) keep(r.ORDER_OP_KEY, r.ENTERED_AT);
    return out;
  }
  const chunks: string[][] = [];
  for (let i = 0; i < keys.length; i += IN_FILTER_MAX) chunks.push(keys.slice(i, i + IN_FILTER_MAX));
  const pages = await Promise.all(
    chunks.map((k) =>
      readAll<{ ORDER_OP_KEY?: string | null; ENTERED_AT?: string | null }>(
        SHOP_FLOOR_CONFIRMATION_TABLE,
        ["ORDER_OP_KEY", "ENTERED_AT"],
        { varDefs: "$k: [String!]", filterArg: "filter: { ORDER_OP_KEY: { in: $k } }", variables: { k } },
      ),
    ),
  );
  for (const r of pages.flat()) keep(r.ORDER_OP_KEY, r.ENTERED_AT);
  return out;
}

/**
 * Every operation of every build-request order (shopfloor.build_request_op,
 * 12-02) — done ones and unreleased orders too. GraphQL name checked live
 * 2026-12-02: `build_request_ops`, 116 rows / 21 orders that day, so it's
 * read whole in one go.
 */
export const SHOP_FLOOR_BUILD_REQUEST_TABLE = "build_request_ops";

export async function listBuildRequestOps(): Promise<BuildRequestOp[]> {
  if (!SHOP_FLOOR_LIVE) return mockDelay(buildMockBuildRequestOps().map(toBuildRequestOp));
  const rows = await readAll<BuildRequestOpRow>(SHOP_FLOOR_BUILD_REQUEST_TABLE, BUILD_REQUEST_OP_FIELDS);
  return rows.map(toBuildRequestOp);
}

/**
 * Every confirmation on the given ORDERS — the Orders view's done steps. The
 * table has no operation text. 100 orders a request, sent together: ~1 s
 * warm for 100 recent orders (live, 2026-12-02).
 */
export async function listOrderConfirmations(orderNos: readonly string[]): Promise<OrderConfirmation[]> {
  const orders = [...new Set(orderNos.filter(Boolean))].sort();
  if (orders.length === 0) return [];
  if (!SHOP_FLOOR_LIVE) {
    const wanted = new Set(orders);
    return mockDelay(buildMockOrderConfirmations().filter((r) => wanted.has(r.ORDER_NO ?? "")).map(toOrderConfirmation));
  }
  const chunks: string[][] = [];
  for (let i = 0; i < orders.length; i += IN_FILTER_MAX) chunks.push(orders.slice(i, i + IN_FILTER_MAX));
  const pages = await Promise.all(
    chunks.map((o) =>
      readAll<OrderConfirmationRow>(SHOP_FLOOR_CONFIRMATION_TABLE, ORDER_CONFIRMATION_FIELDS, {
        varDefs: "$o: [String!]",
        filterArg: "filter: { ORDER_NO: { in: $o } }",
        variables: { o },
      }),
    ),
  );
  return pages.flat().map(toOrderConfirmation);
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

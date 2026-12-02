import { SITES, SP_SFB_AREAS_LIST_ID, USE_MOCK } from "./config";
import { graphFetch, graphFetchAll, GraphError } from "./graph";
import { mockDelay } from "./mockLatency";
import { parsePeopleLines, serializePeopleLines } from "@/lib/peopleLines";
import {
  parseWorkCenterLines,
  serializeWorkCenterLines,
  sortAreas,
  type ShopFloorArea,
} from "@/lib/shopFloorAreas";
import type { Person } from "@/types/task";

// =============================================================================
// SFB Areas (Altronic_PMO) — groups of work centers and the supervisors who
// look after them (Tim, 2026-11-13). A handful of rows, read whole. Created by
// scripts/create-shop-floor-lists.ps1; managed by ARC admins on
// /operations/shop-floor/settings. The rules are lib/shopFloorAreas.ts.
//
//   Title        the area's name
//   WorkCenters  work center codes, one per line (plain text — a work center
//                may be in several areas, and SAP's list isn't a SharePoint
//                list a lookup could point at)
//   Supervisors  "Name <email>" per line (lib/peopleLines.ts — the ECN / MCN
//                distribution-group shape; picked from the directory, never
//                typed, and matched by address, so no per-site lookupId)
//   SortOrder    the order on the picker
//   BuildRequests  yes/no (2026-12-02): its supervisors — the Manufacturing
//                Engineer — open the build-request page; work centers are
//                optional on such an area. Added after the list, so a read
//                asks for it and, on a 400 only, reads without it and
//                remembers (the MRB Watchers arrangement); a save that ticks
//                it is then refused, naming the script.
//
// It HAS a delete: nothing points at an area, and removing one only changes
// what the overview opens on.
// =============================================================================

export const SFB_AREAS_CONFIGURED = !!SP_SFB_AREAS_LIST_ID;

/** Readable and editable: always in the demo, in real mode once the id is set. */
export const SFB_AREAS_AVAILABLE = USE_MOCK || SFB_AREAS_CONFIGURED;

const BASE_FIELDS = "Title,WorkCenters,Supervisors,SortOrder";
export const BUILD_REQUESTS_COLUMN = "BuildRequests";

/** Null until a read says; false once a read without it succeeded after one with it was refused. */
let buildRequestsColumn: boolean | null = null;

/** Tests: forget what was learned about the BuildRequests column. */
export function __resetSfbAreasColumnProbe(): void {
  buildRequestsColumn = null;
}

/** Whether SFB Areas has the BuildRequests column (null = not read yet). */
export function sfbAreasBuildRequestsAvailable(): boolean | null {
  return USE_MOCK ? true : buildRequestsColumn;
}

export const BUILD_REQUESTS_COLUMN_MISSING =
  "SFB Areas has no Build requests column yet — run scripts/create-shop-floor-lists.ps1 to add it.";

interface AreaItem {
  id: string;
  fields?: Record<string, unknown>;
}

function toOrder(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function toShopFloorArea(item: AreaItem): ShopFloorArea {
  const f = item.fields ?? {};
  return {
    id: Number(item.id),
    name: String(f.Title ?? "").trim(),
    workCenters: parseWorkCenterLines(f.WorkCenters),
    supervisors: parsePeopleLines(f.Supervisors),
    sortOrder: toOrder(f.SortOrder),
    buildRequests: f.BuildRequests === true || f.BuildRequests === "true" || f.BuildRequests === 1,
  };
}

function listPath(): string {
  if (!SFB_AREAS_CONFIGURED) throw new Error("VITE_SP_SFB_AREAS_LIST_ID isn't set.");
  return `/sites/${SITES.pmo}/lists/${SP_SFB_AREAS_LIST_ID}/items`;
}

// ---------------------------------------------------------------------------
// Demo store — invented. The demo user supervises Electronics, so the
// overview opens on it; the test cell is in two areas.
// ---------------------------------------------------------------------------

const DEMO_USER: Person = { displayName: "Demo User", email: "demo.user@altronic-llc.com" };
const OTHER_SUPERVISOR: Person = { displayName: "Pat Example", email: "pat.example@altronic-llc.com" };

let mockRows: ShopFloorArea[] | null = null;
let mockNextId = 1;

function mockStore(): ShopFloorArea[] {
  if (!mockRows) {
    mockRows = [
      {
        id: mockNextId++,
        name: "Electronics",
        workCenters: ["90100001", "90100002", "90300001"],
        supervisors: [DEMO_USER],
        sortOrder: 1,
        buildRequests: false,
      },
      {
        id: mockNextId++,
        name: "Assembly",
        workCenters: ["90200001", "90300001", "90500001"],
        supervisors: [OTHER_SUPERVISOR],
        sortOrder: 2,
        buildRequests: false,
      },
      // The Manufacturing Engineer's key to the build-request page — no work centers.
      {
        id: mockNextId++,
        name: "Build requests",
        workCenters: [],
        supervisors: [DEMO_USER],
        sortOrder: 9,
        buildRequests: true,
      },
    ];
  }
  return mockRows;
}

/** Tests: back to the seeded rows. */
export function __resetSfbAreasMock(): void {
  mockRows = null;
  mockNextId = 1;
}

// ---------------------------------------------------------------------------

export async function listSfbAreas(): Promise<ShopFloorArea[]> {
  if (USE_MOCK) return mockDelay(sortAreas(mockStore()).map(copy));
  if (!SFB_AREAS_CONFIGURED) return [];
  const read = (fields: string) => graphFetchAll<AreaItem>(`${listPath()}?$expand=fields($select=${fields})&$top=999`);
  if (buildRequestsColumn !== false) {
    try {
      const rows = await read(`${BASE_FIELDS},${BUILD_REQUESTS_COLUMN}`);
      buildRequestsColumn = true;
      return sortAreas(rows.map(toShopFloorArea));
    } catch (err) {
      // Only a 400 can mean the column is missing — and only if the read
      // without it then works. A throttle or an outage propagates.
      if (!(err instanceof GraphError) || err.status !== 400 || buildRequestsColumn === true) throw err;
      const rows = await read(BASE_FIELDS);
      buildRequestsColumn = false;
      return sortAreas(rows.map(toShopFloorArea));
    }
  }
  const rows = await read(BASE_FIELDS);
  return sortAreas(rows.map(toShopFloorArea));
}

function copy(a: ShopFloorArea): ShopFloorArea {
  return { ...a, workCenters: [...a.workCenters], supervisors: a.supervisors.map((p) => ({ ...p })) };
}

export interface SaveSfbAreaInput {
  /** The area being changed; absent = a new area. */
  id?: number;
  name: string;
  workCenters: string[];
  supervisors: Person[];
  sortOrder: number | null;
  /** A build-request area (blank = no). */
  buildRequests?: boolean;
}

/**
 * Add or change an area. Read FRESH first, so two admins can't make two areas
 * with one name, and an area deleted meanwhile isn't silently re-created.
 */
export async function saveSfbArea(input: SaveSfbAreaInput): Promise<ShopFloorArea> {
  const name = input.name.trim();
  if (!name) throw new Error("Give the area a name.");
  const workCenters = parseWorkCenterLines(serializeWorkCenterLines(input.workCenters));
  const buildRequests = input.buildRequests ?? false;
  if (workCenters.length === 0 && !buildRequests) {
    throw new Error("Pick at least one work center, or tick Build requests.");
  }
  const current = await listSfbAreas();
  if (buildRequests && sfbAreasBuildRequestsAvailable() === false) throw new Error(BUILD_REQUESTS_COLUMN_MISSING);
  if (input.id && !current.some((a) => a.id === input.id)) {
    throw new Error("That area was removed by somebody else. Reload and try again.");
  }
  const clash = current.find((a) => a.id !== input.id && a.name.trim().toLowerCase() === name.toLowerCase());
  if (clash) throw new Error(`There's already an area called ${clash.name}.`);

  const supervisors = parsePeopleLines(serializePeopleLines(input.supervisors));
  const area: ShopFloorArea = {
    id: input.id ?? 0,
    name,
    workCenters,
    supervisors,
    sortOrder: input.sortOrder,
    buildRequests,
  };

  if (USE_MOCK) {
    const rows = mockStore();
    if (input.id) {
      const i = rows.findIndex((r) => r.id === input.id);
      rows[i] = { ...area, id: input.id };
      return mockDelay(copy(rows[i]));
    }
    const created = { ...area, id: mockNextId++ };
    rows.push(created);
    return mockDelay(copy(created));
  }

  const fields: Record<string, unknown> = {
    Title: area.name,
    WorkCenters: serializeWorkCenterLines(area.workCenters),
    Supervisors: serializePeopleLines(area.supervisors),
    SortOrder: area.sortOrder,
  };
  // Naming a column the list hasn't got 400s the whole write; it's only
  // sent once a read has seen the column.
  if (sfbAreasBuildRequestsAvailable() === true) fields[BUILD_REQUESTS_COLUMN] = area.buildRequests;
  if (input.id) {
    await graphFetch(`${listPath()}/${input.id}/fields`, { method: "PATCH", body: JSON.stringify(fields) });
    return { ...area, id: input.id };
  }
  const created = await graphFetch<AreaItem>(listPath(), { method: "POST", body: JSON.stringify({ fields }) });
  return { ...area, id: Number(created.id) };
}

/** Remove an area. Its work centers stay where they are in SAP; nothing else changes. */
export async function removeSfbArea(id: number): Promise<void> {
  if (USE_MOCK) {
    mockRows = mockStore().filter((r) => r.id !== id);
    return mockDelay(undefined);
  }
  try {
    await graphFetch(`${listPath()}/${id}`, { method: "DELETE" });
  } catch (err) {
    if (err instanceof GraphError && err.status === 404) return; // already gone
    throw err;
  }
}

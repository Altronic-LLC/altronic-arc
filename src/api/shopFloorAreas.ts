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
//
// It HAS a delete: nothing points at an area, and removing one only changes
// what the overview opens on.
// =============================================================================

export const SFB_AREAS_CONFIGURED = !!SP_SFB_AREAS_LIST_ID;

/** Readable and editable: always in the demo, in real mode once the id is set. */
export const SFB_AREAS_AVAILABLE = USE_MOCK || SFB_AREAS_CONFIGURED;

const FIELDS = "Title,WorkCenters,Supervisors,SortOrder";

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
      },
      {
        id: mockNextId++,
        name: "Assembly",
        workCenters: ["90200001", "90300001", "90500001"],
        supervisors: [OTHER_SUPERVISOR],
        sortOrder: 2,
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
  const rows = await graphFetchAll<AreaItem>(`${listPath()}?$expand=fields($select=${FIELDS})&$top=999`);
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
}

/**
 * Add or change an area. Read FRESH first, so two admins can't make two areas
 * with one name, and an area deleted meanwhile isn't silently re-created.
 */
export async function saveSfbArea(input: SaveSfbAreaInput): Promise<ShopFloorArea> {
  const name = input.name.trim();
  if (!name) throw new Error("Give the area a name.");
  const workCenters = parseWorkCenterLines(serializeWorkCenterLines(input.workCenters));
  if (workCenters.length === 0) throw new Error("Pick at least one work center.");
  const current = await listSfbAreas();
  if (input.id && !current.some((a) => a.id === input.id)) {
    throw new Error("That area was removed by somebody else. Reload and try again.");
  }
  const clash = current.find((a) => a.id !== input.id && a.name.trim().toLowerCase() === name.toLowerCase());
  if (clash) throw new Error(`There's already an area called ${clash.name}.`);

  const supervisors = parsePeopleLines(serializePeopleLines(input.supervisors));
  const area: ShopFloorArea = { id: input.id ?? 0, name, workCenters, supervisors, sortOrder: input.sortOrder };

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

  const fields = {
    Title: area.name,
    WorkCenters: serializeWorkCenterLines(area.workCenters),
    Supervisors: serializePeopleLines(area.supervisors),
    SortOrder: area.sortOrder,
  };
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

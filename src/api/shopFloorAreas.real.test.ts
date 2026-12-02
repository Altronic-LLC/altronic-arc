import { beforeEach, describe, expect, it, vi } from "vitest";

// =============================================================================
// SFB Areas in REAL mode — the request shapes, invisible from the demo store.
// Work centers and supervisors are plain text, one per line; a save reads the
// list fresh first and refuses a second area with the same name.
// =============================================================================

const mocks = vi.hoisted(() => ({
  graphFetch: vi.fn(),
  graphFetchAll: vi.fn(),
}));

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, USE_MOCK: false, SP_SFB_AREAS_LIST_ID: "areas-list" };
});
vi.mock("./graph", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./graph")>();
  return { ...actual, graphFetch: mocks.graphFetch, graphFetchAll: mocks.graphFetchAll };
});

import {
  __resetSfbAreasColumnProbe,
  BUILD_REQUESTS_COLUMN_MISSING,
  listSfbAreas,
  removeSfbArea,
  saveSfbArea,
} from "./shopFloorAreas";
import { GraphError } from "./graph";

const ROWS = [
  {
    id: "4",
    fields: {
      Title: "Assembly",
      WorkCenters: "90200001\r\n90300001",
      Supervisors: "Example, Pat <pat.example@altronic-llc.com>",
      SortOrder: 2,
    },
  },
  { id: "7", fields: { Title: "Electronics", WorkCenters: "90100001", Supervisors: "", SortOrder: 1 } },
];

beforeEach(() => {
  __resetSfbAreasColumnProbe();
  mocks.graphFetch.mockReset();
  mocks.graphFetchAll.mockReset();
  mocks.graphFetchAll.mockResolvedValue(ROWS);
});

describe("SFB Areas (real mode)", () => {
  it("reads the PMO list whole, selecting its five columns, sorted by order", async () => {
    const areas = await listSfbAreas();
    expect(mocks.graphFetchAll.mock.calls[0][0]).toMatch(
      /^\/sites\/[^/]+\/lists\/areas-list\/items\?\$expand=fields\(\$select=Title,WorkCenters,Supervisors,SortOrder,BuildRequests\)&\$top=999$/,
    );
    expect(areas.map((a) => a.name)).toEqual(["Electronics", "Assembly"]);
    expect(areas[1]).toMatchObject({
      id: 4,
      workCenters: ["90200001", "90300001"],
      supervisors: [{ displayName: "Example, Pat", email: "pat.example@altronic-llc.com" }],
      sortOrder: 2,
    });
  });

  it("an edit PATCHes the fields as plain text, one per line", async () => {
    mocks.graphFetch.mockResolvedValue({});
    await saveSfbArea({
      id: 4,
      name: " Assembly ",
      workCenters: ["90500001", "90200001", "90200001"],
      supervisors: [{ displayName: "Sam Other", email: "sam.other@altronic-llc.com" }],
      sortOrder: null,
    });
    const [url, init] = mocks.graphFetch.mock.calls[0];
    expect(url).toMatch(/\/lists\/areas-list\/items\/4\/fields$/);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body)).toEqual({
      Title: "Assembly",
      WorkCenters: "90200001\n90500001",
      Supervisors: "Sam Other <sam.other@altronic-llc.com>",
      SortOrder: null,
      BuildRequests: false,
    });
  });

  it("a build-request area needs no work centers, and saves its tick", async () => {
    mocks.graphFetch.mockResolvedValue({ id: "11" });
    await saveSfbArea({ name: "Build requests", workCenters: [], supervisors: [], sortOrder: null, buildRequests: true });
    expect(JSON.parse(mocks.graphFetch.mock.calls[0][1].body).fields).toMatchObject({ WorkCenters: "", BuildRequests: true });
    // An ordinary area still needs one.
    await expect(saveSfbArea({ name: "Empty", workCenters: [], supervisors: [], sortOrder: null })).rejects.toThrow(
      /at least one work center, or tick Build requests/,
    );
  });

  it("before the BuildRequests column exists: reads without it (on a 400 only), and won't write it", async () => {
    mocks.graphFetchAll.mockImplementation(async (url: string) => {
      if (url.includes("BuildRequests")) throw new GraphError(400, "Bad Request", "field not found", url);
      return ROWS;
    });
    const areas = await listSfbAreas();
    expect(areas.map((a) => [a.name, a.buildRequests])).toEqual([
      ["Electronics", false],
      ["Assembly", false],
    ]);
    // Remembered: the next read doesn't ask again.
    await listSfbAreas();
    expect(mocks.graphFetchAll.mock.calls.filter(([u]) => String(u).includes("BuildRequests"))).toHaveLength(1);

    // An ordinary save leaves the column out; ticking it is refused, naming the script.
    mocks.graphFetch.mockResolvedValue({});
    await saveSfbArea({ id: 4, name: "Assembly", workCenters: ["90200001"], supervisors: [], sortOrder: 2 });
    expect(JSON.parse(mocks.graphFetch.mock.calls[0][1].body)).not.toHaveProperty("BuildRequests");
    await expect(
      saveSfbArea({ name: "Build requests", workCenters: [], supervisors: [], sortOrder: null, buildRequests: true }),
    ).rejects.toThrow(BUILD_REQUESTS_COLUMN_MISSING);
  });

  it("a throttle is not read as a missing column", async () => {
    mocks.graphFetchAll.mockRejectedValue(new GraphError(429, "Too Many Requests", "slow down", "url"));
    await expect(listSfbAreas()).rejects.toThrow();
    expect(mocks.graphFetchAll).toHaveBeenCalledTimes(1);
  });

  it("a new area POSTs; a name already taken is refused before any write", async () => {
    mocks.graphFetch.mockResolvedValue({ id: "9" });
    const created = await saveSfbArea({ name: "Coils", workCenters: ["90400001"], supervisors: [], sortOrder: 3 });
    expect(created.id).toBe(9);
    expect(mocks.graphFetch.mock.calls[0][1].method).toBe("POST");

    mocks.graphFetch.mockClear();
    await expect(
      saveSfbArea({ name: "electronics", workCenters: ["90400001"], supervisors: [], sortOrder: null }),
    ).rejects.toThrow(/already an area called Electronics/);
    expect(mocks.graphFetch).not.toHaveBeenCalled();
  });

  it("removing an area already gone is what was asked for", async () => {
    mocks.graphFetch.mockRejectedValue(new GraphError(404, "Not Found", "gone", "url"));
    await expect(removeSfbArea(4)).resolves.toBeUndefined();
  });
});

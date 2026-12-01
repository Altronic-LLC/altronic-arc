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

import { listSfbAreas, removeSfbArea, saveSfbArea } from "./shopFloorAreas";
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
  mocks.graphFetch.mockReset();
  mocks.graphFetchAll.mockReset();
  mocks.graphFetchAll.mockResolvedValue(ROWS);
});

describe("SFB Areas (real mode)", () => {
  it("reads the PMO list whole, selecting its four columns, sorted by order", async () => {
    const areas = await listSfbAreas();
    expect(mocks.graphFetchAll.mock.calls[0][0]).toMatch(
      /^\/sites\/[^/]+\/lists\/areas-list\/items\?\$expand=fields\(\$select=Title,WorkCenters,Supervisors,SortOrder\)&\$top=999$/,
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
    });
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

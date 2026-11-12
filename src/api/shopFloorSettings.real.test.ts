import { beforeEach, describe, expect, it, vi } from "vitest";

// SFB Work Center Settings + the claim read in REAL mode — the request shapes
// the settings screen and the kiosk sweep send. Values invented.

const graphFetch = vi.hoisted(() => vi.fn());
const graphFetchAll = vi.hoisted(() => vi.fn());

vi.mock("./graph", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./graph")>();
  return { ...actual, graphFetch, graphFetchAll };
});

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return { ...actual, USE_MOCK: false, SP_SFB_SETTINGS_LIST_ID: "settings-list", SP_SFB_CLAIMS_LIST_ID: "claims-list" };
});

import { GraphError } from "./graph";
import { listSfbSettings, removeSfbSetting, saveSfbSetting, toWorkCenterSetting } from "./shopFloorSettings";
import { getSfbClaim } from "./shopFloorClaims";

const LIVE = [
  { id: "1", fields: { Title: "DEFAULT", CleanupEnabled: true, CloseAfterHours: 16, Note: "" } },
  { id: "2", fields: { Title: "90400001", CleanupEnabled: false, CloseAfterHours: 40 } },
];

beforeEach(() => {
  graphFetch.mockReset();
  graphFetchAll.mockReset();
  graphFetchAll.mockResolvedValue(LIVE);
});

describe("SFB Work Center Settings requests", () => {
  it("reads the whole list from PMO with the four columns", async () => {
    const rows = await listSfbSettings();
    expect(rows.map((r) => r.workCenter)).toEqual(["DEFAULT", "90400001"]);
    const path: string = graphFetchAll.mock.calls[0][0];
    expect(path).toMatch(/^\/sites\/[^/]+\/lists\/settings-list\/items\?/);
    expect(path).toContain("$select=Title,CleanupEnabled,CloseAfterHours,Note");
  });

  it("reads a missing boolean as OFF and a blank limit as null", () => {
    expect(toWorkCenterSetting({ id: "3", fields: { Title: " 1 " } })).toEqual({
      id: 3,
      workCenter: "1",
      cleanupOn: false,
      closeAfterHours: null,
      note: "",
    });
  });

  it("adds a work center with a POST, a blank limit written as null", async () => {
    graphFetch.mockResolvedValue({ id: "9" });
    const saved = await saveSfbSetting({ workCenter: "90200001", cleanupOn: true, closeAfterHours: null, note: " x " });
    expect(saved.id).toBe(9);
    const [path, init] = graphFetch.mock.calls[0];
    expect(path).toMatch(/\/lists\/settings-list\/items$/);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      fields: { Title: "90200001", CleanupEnabled: true, CloseAfterHours: null, Note: "x" },
    });
  });

  it("changes a row with a PATCH to its fields; DEFAULT keeps its name", async () => {
    graphFetch.mockResolvedValue({});
    await saveSfbSetting({ id: 1, workCenter: "default", cleanupOn: false, closeAfterHours: 20, note: "" });
    const [path, init] = graphFetch.mock.calls[0];
    expect(path).toMatch(/\/items\/1\/fields$/);
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body).Title).toBe("DEFAULT");
  });

  it("refuses a second row for a work center — read fresh, before writing", async () => {
    await expect(
      saveSfbSetting({ workCenter: "90400001", cleanupOn: true, closeAfterHours: 8, note: "" }),
    ).rejects.toThrow(/already has a setting/);
    expect(graphFetch).not.toHaveBeenCalled();
  });

  it("deletes a work center's row, never DEFAULT's; a 404 is already done", async () => {
    graphFetch.mockResolvedValue(undefined);
    await removeSfbSetting(2);
    expect(graphFetch.mock.calls[0][0]).toMatch(/\/items\/2$/);
    expect(graphFetch.mock.calls[0][1].method).toBe("DELETE");

    await expect(removeSfbSetting(1)).rejects.toThrow(/default row can't be removed/);

    graphFetch.mockReset();
    graphFetch.mockRejectedValue(new GraphError(404, "Not Found", "{}", "x"));
    await expect(removeSfbSetting(2)).resolves.toBeUndefined();
  });
});

describe("getSfbClaim", () => {
  it("reads one claim fresh by id; a 404 is null", async () => {
    graphFetch.mockResolvedValue({
      id: "5",
      createdDateTime: "2026-11-11T20:00:00Z",
      fields: { ORDER_NO: "1", OPERATION: "0010", WORK_CENTER: "90400001", CLAIM_STATE: "open" },
    });
    const claim = await getSfbClaim(5);
    expect(claim).toMatchObject({ id: 5, open: true, workCenter: "90400001" });
    expect(graphFetch.mock.calls[0][0]).toMatch(/\/lists\/claims-list\/items\/5\?\$select=id,createdDateTime&\$expand=fields/);

    graphFetch.mockRejectedValue(new GraphError(404, "Not Found", "{}", "x"));
    expect(await getSfbClaim(5)).toBeNull();
  });
});

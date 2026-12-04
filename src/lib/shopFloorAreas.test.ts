import { describe, expect, it } from "vitest";
import {
  areaDraftProblem,
  areaNamesFor,
  areaSelectionLabel,
  areasSupervisedBy,
  boardAreas,
  canSeeBuildRequests,
  canReleaseClaim,
  jobsNeedingAttention,
  parseAreaSelection,
  parseWorkCenterLines,
  serializeWorkCenterLines,
  sortAreas,
  summarizeAreas,
  unassignedWorkCenters,
  workCentersForSelection,
  type ShopFloorArea,
} from "./shopFloorAreas";
import { emptyCounts, type ShopFloorOp, type WorkCenterSummary } from "./shopFloor";

const pat = { displayName: "Pat Example", email: "pat.example@altronic-llc.com" };
const sam = { displayName: "Sam Other", email: "sam.other@altronic-llc.com" };

const ELEC: ShopFloorArea = { id: 1, name: "Electronics", workCenters: ["100", "200", "300"], supervisors: [pat], sortOrder: 1, buildRequests: false };
const ASSY: ShopFloorArea = { id: 2, name: "Assembly", workCenters: ["300", "400"], supervisors: [sam], sortOrder: 2, buildRequests: false };
const COIL: ShopFloorArea = { id: 3, name: "Coils", workCenters: ["500"], supervisors: [pat], sortOrder: null, buildRequests: false };
const AREAS = [ELEC, ASSY, COIL];

describe("work center lines", () => {
  it("reads one per line, and the separators a pasted list arrives with; de-duplicated", () => {
    expect(parseWorkCenterLines("100\n200, 300;400 100\r\n\n")).toEqual(["100", "200", "300", "400"]);
    expect(parseWorkCenterLines(null)).toEqual([]);
  });

  it("stores them in code order, one per line", () => {
    expect(serializeWorkCenterLines(["9010", "200", "200", "44120001"])).toBe("200\n9010\n44120001");
  });
});

describe("areas", () => {
  it("sort by their order, the unnumbered after, by name", () => {
    expect(sortAreas([COIL, ASSY, ELEC]).map((a) => a.name)).toEqual(["Electronics", "Assembly", "Coils"]);
  });

  it("a supervisor is matched on any address they answer to", () => {
    expect(areasSupervisedBy(AREAS, ["Pat.Example@altronic-llc.com"]).map((a) => a.id)).toEqual([1, 3]);
    expect(areasSupervisedBy(AREAS, [])).toEqual([]);
  });

  it("a work center in two areas names both; one in none is unassigned", () => {
    expect(areaNamesFor("300", AREAS)).toEqual(["Electronics", "Assembly"]);
    expect(unassignedWorkCenters(["100", "300", "600"], AREAS)).toEqual(["600"]);
  });
});

describe("?area= — what the overview shows", () => {
  const mine = [ELEC, COIL];

  it("opens on the supervisor's own areas; one area of your own IS that area", () => {
    expect(parseAreaSelection(null, AREAS, mine)).toEqual({ kind: "mine" });
    expect(parseAreaSelection(null, AREAS, [ASSY])).toEqual({ kind: "area", id: 2 });
    expect(parseAreaSelection("mine", AREAS, [ASSY])).toEqual({ kind: "area", id: 2 });
  });

  it("somebody who supervises nothing opens on the whole plant", () => {
    expect(parseAreaSelection(null, AREAS, [])).toEqual({ kind: "all" });
    expect(parseAreaSelection("mine", AREAS, [])).toEqual({ kind: "all" });
  });

  it("an area that no longer exists falls back rather than showing nothing", () => {
    expect(parseAreaSelection("99", AREAS, mine)).toEqual({ kind: "mine" });
    expect(parseAreaSelection("2", AREAS, mine)).toEqual({ kind: "area", id: 2 });
    expect(parseAreaSelection("ALL", AREAS, mine)).toEqual({ kind: "all" });
    expect(parseAreaSelection("unassigned", AREAS, mine)).toEqual({ kind: "unassigned" });
  });

  it("each selection's work centers — overlapping areas don't double a work center", () => {
    const codes = ["100", "200", "300", "400", "500", "600"];
    expect(workCentersForSelection({ kind: "all" }, AREAS, mine, codes)).toBeNull();
    expect([...workCentersForSelection({ kind: "mine" }, AREAS, mine, codes)!]).toEqual(["100", "200", "300", "500"]);
    expect([...workCentersForSelection({ kind: "area", id: 2 }, AREAS, mine, codes)!]).toEqual(["300", "400"]);
    expect([...workCentersForSelection({ kind: "unassigned" }, AREAS, mine, codes)!]).toEqual(["600"]);
  });

  it("labels say what's shown", () => {
    expect(areaSelectionLabel({ kind: "mine" }, AREAS, mine)).toBe("My areas");
    expect(areaSelectionLabel({ kind: "area", id: 3 }, AREAS, mine)).toBe("Coils");
    expect(areaSelectionLabel({ kind: "unassigned" }, AREAS, mine)).toBe("Work centers in no area");
  });
});

describe("summarizeAreas", () => {
  const wc = (code: string, late: number, queued: number): WorkCenterSummary => ({
    ...emptyCounts(),
    code,
    name: code,
    late,
    queued,
    nextUp: null,
    nextUpTiming: null,
  });

  it("adds each area's work centers; a shared one counts in both; a code SAP doesn't list is named", () => {
    const rows = summarizeAreas([ELEC, ASSY], [wc("100", 1, 3), wc("300", 2, 5), wc("400", 0, 1)]);
    expect(rows.map((r) => [r.area.name, r.late, r.queued, r.workCenterCount, r.unknownCodes])).toEqual([
      ["Electronics", 3, 8, 2, ["200"]],
      ["Assembly", 2, 6, 2, []],
    ]);
  });
});

describe("canReleaseClaim", () => {
  it("an ARC admin releases anything; a supervisor only in their own areas", () => {
    expect(canReleaseClaim({ workCenter: "999" }, { isAdmin: true, supervised: [] })).toBe(true);
    expect(canReleaseClaim({ workCenter: "300" }, { isAdmin: false, supervised: [ASSY] })).toBe(true);
    expect(canReleaseClaim({ workCenter: "100" }, { isAdmin: false, supervised: [ASSY] })).toBe(false);
    expect(canReleaseClaim({ workCenter: "100" }, { isAdmin: false, supervised: [] })).toBe(false);
  });
});

describe("jobsNeedingAttention", () => {
  const now = new Date("2026-11-10T19:00:00Z");
  let id = 0;
  const op = (wc: string, over: Partial<ShopFloorOp>): ShopFloorOp => ({
    id: ++id,
    key: `k${id}`,
    orderNo: `O${id}`,
    operation: "0010",
    operationText: "",
    workCenter: wc,
    workCenterName: wc,
    controlKey: "ZP02",
    material: "",
    materialDesc: "",
    uom: "ST",
    opQty: 1,
    qtyRemaining: 1,
    schedStart: null,
    schedFinish: null,
    orderDueDate: null,
    prodSupervisor: "",
    mrpController: "",
    stdMinRemaining: null,
    noStdTime: true,
    repairOrder: false,
    missingParts: false,
    partiallyConfirmed: false,
    stale: false,
    nonWork: false,
    qtyComplete: false,
    blocksNext: false,
    waitingOnOp: null,
    waitingOnPrevOp: false,
    queueSeq: 1,
    orderPriority: null,
    hot: false,
    priorityM: false,
    orderType: "ZP01",
    kioskOrderType: true,
    buildRequest: false,
    ...over,
  });

  it("late first, most days first; then behind; only the scope; old orders left out", () => {
    const behind = op("100", { schedStart: new Date("2026-11-08T12:00:00Z"), orderDueDate: "2026-11-20" });
    const late2 = op("100", { orderDueDate: "2026-11-08" });
    const late5 = op("300", { orderDueDate: "2026-11-05" });
    const onTime = op("100", { orderDueDate: "2026-11-20", schedStart: new Date("2026-11-12T12:00:00Z") });
    const elsewhere = op("400", { orderDueDate: "2026-11-01" });
    const old = op("100", { orderDueDate: "2026-06-01", stale: true });
    const missing = op("100", { orderDueDate: "2026-11-01", missingParts: true });

    const jobs = jobsNeedingAttention(
      [behind, late2, late5, onTime, elsewhere, old, missing],
      new Set(["100", "300"]),
      now,
    );
    expect(jobs.map((j) => [j.op.id, j.timing.kind, j.timing.days])).toEqual([
      [late5.id, "late", 5],
      [late2.id, "late", 2],
      [behind.id, "behind", 2],
    ]);
    expect(jobsNeedingAttention([elsewhere], null, now)).toHaveLength(1);
  });
});

describe("areaDraftProblem", () => {
  const draft = { name: "Coils", workCenters: ["500"], supervisors: [], sortOrder: "" };

  it("needs a unique name, a work center, and a whole-number order", () => {
    expect(areaDraftProblem(draft, [ELEC])).toBeNull();
    expect(areaDraftProblem({ ...draft, name: " " }, [])).toMatch(/name/);
    expect(areaDraftProblem({ ...draft, name: "electronics" }, [ELEC])).toMatch(/already an area called electronics/);
    expect(areaDraftProblem({ ...draft, workCenters: [] }, [])).toMatch(/at least one work center/);
    expect(areaDraftProblem({ ...draft, sortOrder: "1.5" }, [])).toMatch(/whole number/);
  });
});

describe("build-request areas (Tim, 2026-12-02)", () => {
  const BR: ShopFloorArea = { id: 9, name: "Build requests", workCenters: [], supervisors: [sam], sortOrder: null, buildRequests: true };

  it("an ARC admin, or a supervisor of a build-request area, sees the build requests — nobody else", () => {
    expect(canSeeBuildRequests({ isAdmin: true, supervised: [] })).toBe(true);
    expect(canSeeBuildRequests({ isAdmin: false, supervised: [BR] })).toBe(true);
    // Supervising an ordinary area isn't enough.
    expect(canSeeBuildRequests({ isAdmin: false, supervised: [ELEC, ASSY] })).toBe(false);
  });

  it("the board screens leave out an area with no work centers", () => {
    expect(boardAreas([ELEC, BR, ASSY])).toEqual([ELEC, ASSY]);
  });

  it("a build-request area needs no work centers; any other area still does", () => {
    const draft = { name: "Build requests", workCenters: [], supervisors: [], sortOrder: "" };
    expect(areaDraftProblem({ ...draft, buildRequests: true }, AREAS)).toBeNull();
    expect(areaDraftProblem(draft, AREAS)).toMatch(/or tick Build requests/);
  });
});

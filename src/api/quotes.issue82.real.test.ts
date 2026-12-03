import { beforeEach, describe, expect, it, vi } from "vitest";

// =============================================================================
// Quotes' BusinessIT#82 columns in REAL mode — LeadTime, CustomerDataRev,
// StatusNote and AssignedTo (a SINGLE person). Invisible from mock mode, which
// never builds a request.
// =============================================================================

const graphFetch = vi.hoisted(() => vi.fn());
const graphFetchAll = vi.hoisted(() => vi.fn());
const resolvePersonLookupId = vi.hoisted(() => vi.fn());

vi.mock("./graph", () => {
  class GraphError extends Error {
    constructor(
      public status: number,
      public statusText: string,
      public body: string,
      public url: string,
    ) {
      super(`Graph ${status}`);
    }
  }
  return { graphFetch, graphFetchAll, GraphError };
});

vi.mock("./siteUsers", () => ({
  resolvePeopleLookupIds: vi.fn(async (_s: string, _u: string, p: unknown) => p),
  resolvePersonLookupId,
  listSiteUserDirectory: vi.fn(async () => new Map([[46, { displayName: "Keith Brooks", email: "keith@x.com", lookupId: 46 }]])),
}));

vi.mock("./config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./config")>();
  return {
    ...actual,
    USE_MOCK: false,
    SITES: { ...actual.SITES, pmo: "pmo-site" },
    SP_QUOTES_LIST_ID: "quotes-list",
  };
});

import { GraphError } from "./graph";
import {
  __resetQuoteFolderColumn,
  listQuotes,
  quoteIssue82ColumnsAvailable,
  setQuoteAssignedTo,
  updateQuoteFields,
} from "./quotes";
import { toQuote } from "@/lib/quoteMapper";
import type { GraphListItem } from "@/types/task";

const ITEM = {
  id: "7",
  fields: {
    Title: "IQ-COO-0042-R1",
    QuoteBase: "IQ-COO-0042",
    Rev: 1,
    AssignedToLookupId: "46",
    Watchers: [{ LookupId: 97, LookupValue: "Katie", Email: "katie@x.com" }],
  },
};
const bad = () => new GraphError(400, "Bad Request", "", "");

beforeEach(() => {
  graphFetch.mockReset();
  graphFetchAll.mockReset();
  resolvePersonLookupId.mockReset();
  __resetQuoteFolderColumn();
});

describe("Quotes — BusinessIT#82 columns", () => {
  it("selects BOTH halves of AssignedTo and names a bare id from the PMO directory", async () => {
    graphFetchAll.mockResolvedValueOnce([ITEM]);
    const [q] = await listQuotes();
    const url = graphFetchAll.mock.calls[0][0] as string;
    for (const c of ["LeadTime", "CustomerDataRev", "StatusNote", "AssignedTo", "AssignedToLookupId"]) {
      expect(url).toContain(c);
    }
    expect(q.assignedTo).toMatchObject({ displayName: "Keith Brooks", lookupId: 46 });
  });

  it("Assigned is written as a BARE integer, and the person joins Watchers in the SAME PATCH", async () => {
    graphFetchAll.mockResolvedValueOnce([ITEM]);
    await listQuotes();
    resolvePersonLookupId.mockResolvedValueOnce({ displayName: "Keith Brooks", email: "keith@x.com", lookupId: 46 });
    // getQuote (fresh watchers), the PATCH, then the read-back.
    graphFetch.mockResolvedValueOnce(ITEM).mockResolvedValueOnce({}).mockResolvedValueOnce(ITEM);
    await setQuoteAssignedTo(7, { displayName: "Keith Brooks", email: "keith@x.com" });
    const patch = graphFetch.mock.calls.find(([, init]) => init?.method === "PATCH")!;
    const body = JSON.parse(patch[1].body);
    expect(body.AssignedToLookupId).toBe(46);
    expect(body["WatchersLookupId@odata.type"]).toBe("Collection(Edm.Int32)");
    expect(body.WatchersLookupId).toEqual([97, 46]);
  });

  it("clearing Assigned writes null and removes nobody from Watchers", async () => {
    graphFetchAll.mockResolvedValueOnce([ITEM]);
    await listQuotes();
    graphFetch.mockResolvedValueOnce({}).mockResolvedValueOnce(ITEM);
    await setQuoteAssignedTo(7, null);
    expect(JSON.parse(graphFetch.mock.calls[0][1].body)).toEqual({ AssignedToLookupId: null });
  });

  it("an unresolvable person is REFUSED, never written as null", async () => {
    graphFetchAll.mockResolvedValueOnce([ITEM]);
    await listQuotes();
    resolvePersonLookupId.mockResolvedValueOnce(null);
    await expect(setQuoteAssignedTo(7, { displayName: "Ghost", email: "ghost@x.com" })).rejects.toThrow(
      /Couldn't assign the quote to Ghost/,
    );
    expect(graphFetch).not.toHaveBeenCalled();
  });

  it("a 400 drops ONLY these columns, remembers, and then refuses to write them, naming the script", async () => {
    graphFetchAll.mockRejectedValueOnce(bad()).mockResolvedValueOnce([ITEM]);
    expect(await listQuotes()).toHaveLength(1);
    expect(graphFetchAll.mock.calls[1][0]).toContain("ProjectFolder");
    expect(graphFetchAll.mock.calls[1][0]).not.toContain("LeadTime");
    expect(quoteIssue82ColumnsAvailable()).toBe(false);
    await expect(updateQuoteFields(7, { statusNote: "x" }, toQuote(ITEM as unknown as GraphListItem))).rejects.toThrow(/create-quote-lists\.ps1/);
    await expect(setQuoteAssignedTo(7, null)).rejects.toThrow(/create-quote-lists\.ps1/);
    expect(graphFetch).not.toHaveBeenCalled();
  });
});

describe("Quotes — choice pickers read SharePoint's LIVE choices", () => {
  it("Customer type and Status are read from their columns", async () => {
    const { listQuoteCustomerTypeChoices, listQuoteStatusChoices } = await import("./quotes");
    graphFetch.mockResolvedValue({
      value: [
        { name: "CustomerType", choice: { choices: ["Cooper", "Arcline", "External", "Distributor"] } },
        { name: "Status", choice: { choices: ["Ready to quote", "Sent"] } },
      ],
    });
    expect(await listQuoteCustomerTypeChoices()).toEqual(["Cooper", "Arcline", "External", "Distributor"]);
    expect(await listQuoteStatusChoices()).toEqual(["Ready to quote", "Sent"]);
  });
});

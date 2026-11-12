import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import { act, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// =============================================================================
// The Shop Floor admin side (Tim, 2026-11-12), in mock mode against the demo
// claims and settings stores:
//  - settings writes and release are ARC-admin only, asked INSIDE the
//    mutationFn (the Admins list awaited);
//  - release reads the claim fresh and refuses one already closed;
//  - the kiosk sweep closes claims past their work center's limit where the
//    close is on — and nothing at all without the settings.
// =============================================================================

const mocks = vi.hoisted(() => ({
  emails: ["someone@altronic-llc.com"],
  admins: [] as Array<{ email: string; displayName: string; id: number }>,
}));

vi.mock("./useCurrentUser", () => ({
  useCurrentUserEmails: () => mocks.emails,
  useCurrentUser: () => ({ displayName: "Pat Admin", email: mocks.emails[0], lookupId: 1 }),
}));
vi.mock("./useIsAdmin", () => ({
  useIsAdmin: () => false,
  useAdminAccess: () => ({ isAdmin: false, isResolving: false }),
}));
vi.mock("@/api/admins", () => ({ listAdmins: vi.fn(async () => mocks.admins) }));

import {
  ClaimAlreadyClosedError,
  useReleaseSfbClaim,
  useRemoveSfbSetting,
  useSaveSfbSetting,
  useStaleClaimSweep,
} from "./useShopFloorSettings";
import { __resetSfbClaimsMock, finishSfbClaim, getSfbClaim, listOpenSfbClaims, type SfbClaim } from "@/api/shopFloorClaims";
import { __resetSfbSettingsMock, listSfbSettings } from "@/api/shopFloorSettings";
import type { WorkCenterCleanupSetting } from "@/lib/shopFloorCleanup";

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const asAdmin = () => {
  mocks.admins = [{ id: 1, email: mocks.emails[0], displayName: "Pat Admin" }];
};

const T0 = new Date("2026-11-12T15:00:00Z");

beforeEach(() => {
  mocks.admins = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(T0);
  __resetSfbClaimsMock();
  __resetSfbSettingsMock();
});
afterEach(() => {
  vi.useRealTimers();
});

const claimOf = async (orderNo: string) => (await listOpenSfbClaims()).find((c) => c.orderNo === orderNo)!;

describe("useReleaseSfbClaim", () => {
  it("refuses anyone who isn't an ARC admin, and the job stays running", async () => {
    const claim = await claimOf("1009100106");
    const { result } = renderHook(() => useReleaseSfbClaim(), { wrapper });
    await act(() => expect(result.current.mutateAsync(claim)).rejects.toThrow(/Only ARC admins can release a job/));
    expect((await getSfbClaim(claim.id))?.open).toBe(true);
  });

  it("an admin releases it: closed as released, by them, and the badge is free", async () => {
    asAdmin();
    const claim = await claimOf("1009100106");
    const { result } = renderHook(() => useReleaseSfbClaim(), { wrapper });
    await act(() => result.current.mutateAsync(claim));
    const after = await getSfbClaim(claim.id);
    expect(after).toMatchObject({ open: false, finishReason: "released", closedBy: "Pat Admin" });
    expect((await listOpenSfbClaims()).some((c) => c.badgeId === claim.badgeId)).toBe(false);
  });

  it("says so when the operator finished it first — never closes it twice", async () => {
    asAdmin();
    const claim = await claimOf("1009100106");
    await finishSfbClaim(claim, "finished");
    const { result } = renderHook(() => useReleaseSfbClaim(), { wrapper });
    await act(() => expect(result.current.mutateAsync(claim)).rejects.toBeInstanceOf(ClaimAlreadyClosedError));
    expect((await getSfbClaim(claim.id))?.finishReason).toBe("finished");
  });
});

describe("settings writes", () => {
  it("are refused for anyone who isn't an ARC admin", async () => {
    const { result } = renderHook(() => ({ save: useSaveSfbSetting(), remove: useRemoveSfbSetting() }), { wrapper });
    await act(() =>
      expect(
        result.current.save.mutateAsync({ workCenter: "44120001", cleanupOn: false, closeAfterHours: null, note: "" }),
      ).rejects.toThrow(/Only ARC admins can change the shop floor settings/),
    );
    const coil = (await listSfbSettings()).find((s) => s.workCenter === "90400001")!;
    await act(() => expect(result.current.remove.mutateAsync(coil.id)).rejects.toThrow(/Only ARC admins/));
    expect((await listSfbSettings()).map((s) => s.workCenter)).toEqual(["DEFAULT", "90400001", "90200001"]);
  });

  it("an admin adds a work center and puts another back on the default", async () => {
    asAdmin();
    const { result } = renderHook(() => ({ save: useSaveSfbSetting(), remove: useRemoveSfbSetting() }), { wrapper });
    await act(() =>
      result.current.save.mutateAsync({ workCenter: "44120001", cleanupOn: false, closeAfterHours: 48, note: "" }),
    );
    const coil = (await listSfbSettings()).find((s) => s.workCenter === "90400001")!;
    await act(() => result.current.remove.mutateAsync(coil.id));
    expect((await listSfbSettings()).map((s) => s.workCenter)).toEqual(["DEFAULT", "90200001", "44120001"]);
  });
});

describe("useStaleClaimSweep", () => {
  /** The demo claims as they stand, then the clock moved on `hours`. */
  async function sweepAfter(hours: number, settings: WorkCenterCleanupSetting[] | null) {
    const claims = await listOpenSfbClaims(); // seeds the store at T0
    vi.setSystemTime(new Date(T0.getTime() + hours * 3_600_000));
    renderHook(
      ({ c }: { c: SfbClaim[] }) => useStaleClaimSweep({ claims: c, settings, deviceId: "kiosk-test", enabled: true }),
      { wrapper, initialProps: { c: claims } },
    );
  }

  it("closes claims past their limit where the close is on, and leaves the rest", async () => {
    // 17 h later: SMT and HAND ASSEMBLY (default 16 h) are over; COIL WINDING's
    // close is off in the demo settings, so S. Chen stays — amber, not closed.
    await sweepAfter(17, await listSfbSettings());
    await waitFor(async () => expect((await listOpenSfbClaims()).map((c) => c.employeeName)).toEqual(["S. Chen"]));
    const lopez = (await getSfbClaim(1))!;
    expect(lopez).toMatchObject({ open: false, finishReason: "stale", closedBy: "kiosk kiosk-test" });
  });

  it("closes nothing under the limit", async () => {
    await sweepAfter(1, await listSfbSettings());
    await new Promise((r) => setTimeout(r, 20));
    expect(await listOpenSfbClaims()).toHaveLength(5);
  });

  it("closes nothing without the settings list — a rule nobody can change must not close jobs", async () => {
    await sweepAfter(100, null);
    await new Promise((r) => setTimeout(r, 20));
    expect(await listOpenSfbClaims()).toHaveLength(5);
  });
});

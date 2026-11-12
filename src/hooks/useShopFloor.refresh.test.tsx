import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

// The kiosk must pick up a new SAP load by itself (Tim, 2026-11-12: it didn't
// until the page was reloaded). Drives the real hooks with the API mocked.

const api = vi.hoisted(() => ({
  getShopFloorBoardStatus: vi.fn(),
  listShopFloorWorkCenterOps: vi.fn(),
  listShopFloorWorkCenters: vi.fn(),
  listShopFloorSchedule: vi.fn(),
  findShopFloorEmployee: vi.fn(),
}));
vi.mock("@/api/shopFloor", () => api);

import { useShopFloorWorkCenterOps } from "./useShopFloor";

const status = (iso: string) => ({ lastLoad: new Date(iso), lastStatus: "OK", lastMessage: "", lastAttempt: null, scheduleRows: 1 });

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 120_000, refetchOnWindowFocus: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date("2026-11-12T12:40:00Z"));
  api.listShopFloorWorkCenterOps.mockResolvedValue([]);
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

describe("a new SAP load reaches an open board", () => {
  it("re-reads the work center once SAP's last-load time changes", async () => {
    // Loaded at 12:35; the next load lands at 13:05.
    api.getShopFloorBoardStatus.mockImplementation(async () =>
      status(Date.now() >= Date.parse("2026-11-12T13:05:30Z") ? "2026-11-12T13:05:20Z" : "2026-11-12T12:35:20Z"),
    );
    renderHook(() => useShopFloorWorkCenterOps("90100001"), { wrapper });
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(api.listShopFloorWorkCenterOps).toHaveBeenCalledTimes(1);

    // Nothing new before 13:05 — no re-read of the schedule.
    await act(() => vi.advanceTimersByTimeAsync(20 * 60_000));
    expect(api.listShopFloorWorkCenterOps).toHaveBeenCalledTimes(1);

    // SAP reloads at 13:05; within a couple of minutes the board has it.
    await act(() => vi.advanceTimersByTimeAsync(7 * 60_000));
    expect(api.listShopFloorWorkCenterOps).toHaveBeenCalledTimes(2);
  });

  it("keeps checking even when the kiosk's tab isn't the visible one", async () => {
    api.getShopFloorBoardStatus.mockResolvedValue(status("2026-11-12T12:35:20Z"));
    renderHook(() => useShopFloorWorkCenterOps("90100001"), { wrapper });
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    const before = api.getShopFloorBoardStatus.mock.calls.length;

    const hidden = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    // Past 13:05, when the next load is due.
    await act(() => vi.advanceTimersByTimeAsync(30 * 60_000));
    expect(api.getShopFloorBoardStatus.mock.calls.length).toBeGreaterThan(before);
    hidden.mockRestore();
  });
});

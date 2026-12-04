import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { isRetryableFabricFailure } from "@/api/fabric";
import {
  findShopFloorEmployee,
  getShopFloorBoardStatus,
  listBuildRequestOps,
  listOrderConfirmations,
  listShopFloorOrderOps,
  listShopFloorConfirmations,
  listShopFloorSchedule,
  listShopFloorWorkCenterOps,
  listShopFloorWorkCenters,
} from "@/api/shopFloor";
import { nextLoadCheckMs } from "@/lib/shopFloor";

// =============================================================================
// Shop Floor Management queries.
//
// The pipeline reloads SAP into Fabric every 30 minutes, so re-reading 11,000
// operations on a timer would mostly fetch the same rows. Instead (contract
// §2, "Polling pattern"): the tiny board-status view is asked when a new load
// is due (30 minutes after the last one, then every minute until it lands),
// and the schedule's query KEY carries the last load time — a new load is a
// new key, which is the only thing that triggers a re-read. Between loads the
// cached schedule is used as-is.
// =============================================================================

export const SHOP_FLOOR_KEY = ["shopFloor"] as const;

const retry = (count: number, err: unknown) => isRetryableFabricFailure(err) && count < 1;

export function useShopFloorBoardStatus() {
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "status"],
    queryFn: getShopFloorBoardStatus,
    // Timed off SAP's own last load, not off when the page opened (Tim,
    // 2026-11-12): wake 30 minutes after it, then check every minute until
    // the next one lands (nextLoadCheckMs).
    refetchInterval: (query) => nextLoadCheckMs(query.state.data?.lastLoad ?? null, Date.now()),
    // A kiosk must keep checking when its tab isn't the visible one — React
    // Query stops a refetchInterval in a hidden tab by default, and the board
    // then sat on old SAP data until somebody reloaded it.
    refetchIntervalInBackground: true,
    // …and coming back to the tab checks at once.
    refetchOnWindowFocus: "always",
    staleTime: 10_000,
    retry,
  });
}

/**
 * The key the schedule is cached under: the last good load, or a fallback
 * when the status view itself couldn't be read (the schedule may still be).
 * Null while the status is still being asked for — nothing is read until
 * we know which load we'd be reading.
 */
export function useShopFloorLoadKey(): string | null {
  const status = useShopFloorBoardStatus();
  if (status.isPending) return null;
  if (status.isError) return "status-unavailable";
  return status.data.lastLoad?.toISOString() ?? "never-loaded";
}

export function useShopFloorWorkCenters() {
  const loadKey = useShopFloorLoadKey();
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "workCenters", loadKey],
    queryFn: listShopFloorWorkCenters,
    enabled: loadKey !== null,
    staleTime: Infinity,
    retry,
  });
}

export function useShopFloorSchedule() {
  const loadKey = useShopFloorLoadKey();
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "schedule", loadKey],
    queryFn: listShopFloorSchedule,
    enabled: loadKey !== null,
    staleTime: Infinity,
    // A new SAP load is a new key: keep showing the last copy while it's read,
    // rather than a loading screen every 30 minutes.
    placeholderData: keepPreviousData,
    // The previous load's copy is a few MB; drop it promptly once replaced.
    gcTime: 60_000,
    retry,
  });
}

export function useShopFloorWorkCenterOps(workCenter: string) {
  const loadKey = useShopFloorLoadKey();
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "workCenterOps", workCenter, loadKey],
    queryFn: () => listShopFloorWorkCenterOps(workCenter),
    enabled: loadKey !== null && workCenter !== "",
    staleTime: Infinity,
    // The last load's copy while the next is read (a kiosk must not flash
    // "loading" every 30 minutes) — but only for the SAME work center, never
    // another one's jobs under this one's name.
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[2] === workCenter ? prev : undefined),
    retry,
  });
}

/**
 * Every build-request order's operations (the engineer's page). Reloaded by
 * Fabric with the schedule, so keyed on the SAP load the same way.
 */
export function useBuildRequestOps() {
  const loadKey = useShopFloorLoadKey();
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "buildRequests", loadKey],
    queryFn: listBuildRequestOps,
    enabled: loadKey !== null,
    staleTime: Infinity,
    placeholderData: keepPreviousData,
    retry,
  });
}

/**
 * The Orders view's data for these orders: every open step with every column
 * (`detail`), and their confirmations (the done steps). Only read while the
 * view is on (`enabled`), keyed on the SAP load like the schedule.
 */
export function useOrderTreeData(orderNos: readonly string[], enabled: boolean) {
  const loadKey = useShopFloorLoadKey();
  const orders = useMemo(() => [...new Set(orderNos)].sort(), [orderNos]);
  const key = orders.join(",");
  const on = enabled && loadKey !== null && orders.length > 0;
  const orderOps = useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "orderOpsDetail", loadKey, key],
    queryFn: () => listShopFloorOrderOps(orders, true),
    enabled: on,
    staleTime: Infinity,
    placeholderData: (prev) => prev,
    retry,
  });
  const confirmations = useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "orderConfirmations", loadKey, key],
    queryFn: () => listOrderConfirmations(orders),
    enabled: on,
    staleTime: Infinity,
    placeholderData: (prev) => prev,
    retry,
  });
  return { orderOps, confirmations };
}

export type ShopFloorViewMode = "queue" | "orders";
const VIEW_MODE_STORAGE = "arc-shopfloor-view";

/**
 * Queue or Orders on a work center's page and an area's (Tim, 2026-12-02).
 * In the address (`?view=orders`) so it can be bookmarked; remembered per
 * browser when a person picks it, never by a link they followed.
 */
export function useShopFloorViewMode(): [ShopFloorViewMode, (next: ShopFloorViewMode) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const param = searchParams.get("view");
  let mode: ShopFloorViewMode = "queue";
  if (param === "orders" || param === "queue") mode = param;
  else {
    try {
      if (localStorage.getItem(VIEW_MODE_STORAGE) === "orders") mode = "orders";
    } catch {
      // Storage blocked: the queue, as before.
    }
  }
  const setMode = useCallback(
    (next: ShopFloorViewMode) => {
      try {
        localStorage.setItem(VIEW_MODE_STORAGE, next);
      } catch {
        // Not remembered this time; the address still carries it.
      }
      const params = new URLSearchParams(searchParams);
      params.set("view", next);
      setSearchParams(params, { replace: true });
    },
    [searchParams, setSearchParams],
  );
  return [mode, setMode];
}

/**
 * One work center's SAP confirmations for the Performance tab, from
 * `sinceDay` on. Keyed on the SAP load like the schedule (confirmations
 * arrive with it), and on the day, so a new day reads afresh. Only read when
 * the tab is open (`enabled`); once read it stays cached for that load.
 */
export function useShopFloorConfirmations(workCenter: string, sinceDay: string, enabled: boolean) {
  const loadKey = useShopFloorLoadKey();
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "confirmations", workCenter, sinceDay, loadKey],
    queryFn: () => listShopFloorConfirmations(workCenter, sinceDay),
    enabled: enabled && loadKey !== null && workCenter !== "",
    staleTime: Infinity,
    placeholderData: (prev, prevQuery) => (prevQuery?.queryKey[2] === workCenter ? prev : undefined),
    retry,
  });
}

/**
 * The employee behind a scanned badge (already normalised to six digits).
 * Cached for the shift, so the same operator scanning again costs nothing.
 */
export function useShopFloorEmployee(number: string | null) {
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "employee", number],
    queryFn: () => findShopFloorEmployee(number as string),
    enabled: number !== null,
    staleTime: 8 * 60 * 60_000,
    retry,
  });
}

/**
 * "Now", ticking. Late and the load's age change with the clock, not with the
 * data, so the screen re-renders on its own every `everyMs`.
 *
 * The browser's clock — the contract asks for a server clock, and ARC has no
 * server. A kiosk PC with a wrong clock would misjudge "late"; that's for the
 * kiosk build to check against the load time.
 */
export function usePlantClock(everyMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), everyMs);
    return () => clearInterval(t);
  }, [everyMs]);
  return now;
}

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { isRetryableFabricFailure } from "@/api/fabric";
import {
  getShopFloorBoardStatus,
  listShopFloorSchedule,
  listShopFloorWorkCenterOps,
  listShopFloorWorkCenters,
} from "@/api/shopFloor";

// =============================================================================
// Shop Floor Management queries.
//
// The pipeline reloads SAP into Fabric every 30 minutes, so re-reading 11,000
// operations on a timer would mostly fetch the same rows. Instead (contract
// §2, "Polling pattern"): the tiny board-status view is polled every minute,
// and the schedule's query KEY carries the last load time — a new load is a
// new key, which is the only thing that triggers a re-read. Between loads the
// cached schedule is used as-is.
// =============================================================================

export const SHOP_FLOOR_KEY = ["shopFloor"] as const;

const STATUS_POLL_MS = 60_000;

const retry = (count: number, err: unknown) => isRetryableFabricFailure(err) && count < 1;

export function useShopFloorBoardStatus() {
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "status"],
    queryFn: getShopFloorBoardStatus,
    refetchInterval: STATUS_POLL_MS,
    staleTime: STATUS_POLL_MS / 2,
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

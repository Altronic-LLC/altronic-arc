import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { isRetryableFabricFailure } from "@/api/fabric";
import { SFB_SETTINGS_AVAILABLE } from "@/api/shopFloorSettings";
import { listLastConfirmations, listShopFloorOrderOps, listWorkCenterCapacity, listWorkdayCalendar } from "@/api/shopFloor";
import { plantDayKey } from "@/lib/plantTime";
import { activeInSapSince, needsSapActivity, withSapActivity } from "@/lib/shopFloorSapActivity";
import type { BoardClaim, OrderWorkLeft, ShopFloorOp } from "@/lib/shopFloor";
import { buildAtRiskContext, type AtRiskContext } from "@/lib/shopFloorRisk";
import { SHOP_FLOOR_KEY, useShopFloorLoadKey } from "./useShopFloor";
import { useSfbSettings } from "./useShopFloorSettings";

// =============================================================================
// "At risk" for the shop floor screens (lib/shopFloorRisk). Four inputs:
// SAP's factory calendar and SAP's work center capacity (Fabric, refreshed
// with the 30-minute load but they change a few times a year, so re-read
// every six hours), the shift settings (SFB Work Center Settings, already
// polled for the kiosks), and the ops that make up each order — the
// overview's whole schedule, or for a kiosk just its orders
// (useShopFloorOrderOps).
// =============================================================================

const SIX_HOURS = 6 * 60 * 60_000;

export function useWorkdayCalendar() {
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "workdayCalendar"],
    queryFn: listWorkdayCalendar,
    staleTime: SIX_HOURS,
    refetchInterval: SIX_HOURS,
    refetchIntervalInBackground: true,
    retry: (count, err) => isRetryableFabricFailure(err) && count < 1,
  });
}

/** SAP's shift, breaks and people per work center (wc_capacity). */
export function useWorkCenterCapacity() {
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "wcCapacity"],
    queryFn: listWorkCenterCapacity,
    staleTime: SIX_HOURS,
    refetchInterval: SIX_HOURS,
    refetchIntervalInBackground: true,
    retry: (count, err) => isRetryableFabricFailure(err) && count < 1,
  });
}

/**
 * Every open op on the given orders, wherever it's done — so a kiosk knows an
 * order's later steps. Keyed on the SAP load and the orders, so it re-reads
 * when either changes; the last copy stays while the next is read.
 */
export function useShopFloorOrderOps(orderNos: readonly string[]) {
  const loadKey = useShopFloorLoadKey();
  const orders = useMemo(() => [...new Set(orderNos)].sort(), [orderNos]);
  return useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "orderOps", loadKey, orders.join(",")],
    queryFn: () => listShopFloorOrderOps(orders),
    enabled: loadKey !== null && orders.length > 0,
    staleTime: Infinity,
    placeholderData: (prev) => prev,
    retry: (count, err) => isRetryableFabricFailure(err) && count < 1,
  });
}

/**
 * The ops with Started-in-SAP split into active and idle
 * (lib/shopFloorSapActivity): each one's last confirmation, looked up once
 * per SAP load. Until the lookup lands — or if it fails — the ops come back
 * as they are, and those jobs show as plain "Started in SAP".
 */
export function useWithSapActivity(ops: ShopFloorOp[] | undefined, now: Date): ShopFloorOp[] | undefined {
  const loadKey = useShopFloorLoadKey();
  const calendar = useWorkdayCalendar();
  const keys = useMemo(() => [...new Set((ops ?? []).filter(needsSapActivity).map((o) => o.key))].sort(), [ops]);
  const last = useQuery({
    queryKey: [...SHOP_FLOOR_KEY, "lastConfirmed", loadKey, keys.join(",")],
    queryFn: () => listLastConfirmations(keys),
    enabled: loadKey !== null && keys.length > 0,
    staleTime: Infinity,
    placeholderData: (prev) => prev,
    retry: (count, err) => isRetryableFabricFailure(err) && count < 1,
  });
  const today = plantDayKey(now);
  const since = useMemo(() => activeInSapSince(today, calendar.data ?? null), [today, calendar.data]);
  return useMemo(
    () => (ops && last.data ? withSapActivity(ops, last.data, since) : ops),
    [ops, last.data, since],
  );
}

export interface AtRiskState {
  /** Pass to jobTiming / countOps; null while loading or when it can't be judged. */
  ctx: AtRiskContext | null;
  /** Why at risk isn't shown, when that's a fault worth saying; null otherwise. */
  problem: string | null;
}

/**
 * The context, from work left computed over WHOLE orders (orderWorkLeft) and
 * each work center's whole queue with its open claims (`queue` — the jobs
 * ahead of a job count against it; null = none counted). Settings that can't
 * be read fall back to the built-ins (one shift a day, the starting times,
 * one job at a time) — the cautious side. SAP's capacity that can't be read
 * falls back to the plant shift times, and `problem` says so. A calendar that
 * can't be read means nothing is flagged, and `problem` says so.
 */
export function useAtRiskContext(
  workLeft: ReadonlyMap<string, OrderWorkLeft> | null,
  now: Date,
  queue: { ops: ShopFloorOp[]; claims: readonly BoardClaim[] } | null,
): AtRiskState {
  const calendar = useWorkdayCalendar();
  const capacity = useWorkCenterCapacity();
  const settings = useSfbSettings();
  const settingsReady = !SFB_SETTINGS_AVAILABLE || !settings.isPending;
  // Wait for SAP's shifts — flags flipping a second later read as a fault —
  // unless they can't be read, when the plant shift times stand in.
  const capacityReady = !capacity.isPending || capacity.isError;
  const ctx = useMemo(() => {
    if (!calendar.data || !workLeft || !settingsReady || !capacityReady) return null;
    return buildAtRiskContext({
      calendar: calendar.data,
      settings: settings.data ?? [],
      capacity: capacity.data ?? null,
      workLeft,
      now,
      queue,
    });
  }, [calendar.data, workLeft, settingsReady, capacityReady, settings.data, capacity.data, now, queue]);
  const problem = calendar.isError
    ? "At risk isn't shown — SAP's factory calendar couldn't be read."
    : capacity.isError
      ? "SAP's work center shift hours couldn't be read — at risk uses the plant shift times."
      : null;
  return { ctx, problem };
}

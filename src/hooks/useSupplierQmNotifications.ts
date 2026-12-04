import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { describeQmNotificationsFailure, listSapQmNotifications } from "@/api/supplierQmNotifications";
import { isRetryableFabricFailure } from "@/api/fabric";
import {
  indexSapQmNotifications,
  latestQmLoad,
  type SapQmNotification,
} from "@/lib/supplierQmNotifications";

export const SAP_QM_NOTIFICATIONS_KEY = ["sap-qm-notifications"] as const;

/**
 * The warehouse reloads these nightly at 12:30 AM (Tim, 2026-12-01), so a
 * half-hour cache costs nothing; it's what the performance table uses too.
 */
const STALE_MS = 30 * 60_000;

/**
 * SAP's quality notifications, keyed by BP number — ONE read of the whole
 * table, shared by every supplier page. `index` is null until SAP has
 * answered, and stays null if it couldn't — `failure` then says why.
 */
export function useSupplierQmNotifications() {
  const q = useQuery<SapQmNotification[], Error>({
    queryKey: SAP_QM_NOTIFICATIONS_KEY,
    queryFn: listSapQmNotifications,
    staleTime: STALE_MS,
    gcTime: 2 * STALE_MS,
    retry: (count, err) => isRetryableFabricFailure(err) && count < 1,
  });
  const index = useMemo(() => (q.data ? indexSapQmNotifications(q.data) : null), [q.data]);
  const loadedOn = useMemo(() => (q.data ? latestQmLoad(q.data) : null), [q.data]);
  return {
    index,
    loadedOn,
    loading: q.isPending,
    failure: q.isError ? describeQmNotificationsFailure(q.error) : null,
    refetch: q.refetch,
  };
}

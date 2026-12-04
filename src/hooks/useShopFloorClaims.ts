import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  findOpenSfbClaimForBadge,
  finishSfbClaim,
  listOpenSfbClaims,
  listSfbClaimsFinishedSince,
  SFB_CLAIMS_AVAILABLE,
  startSfbClaim,
  type SfbClaim,
  type StartSfbClaimInput,
} from "@/api/shopFloorClaims";
import { recentlyFinishedKeys } from "@/lib/shopFloor";

// =============================================================================
// Operator claims (SFB Claims) for the Shop Floor screens.
//
// The OPEN claims are read plant-wide (one row per operator working — small)
// every 10 s, so a job started at one kiosk shows on every screen within
// seconds; the contract's "ARC server polls every ~5 s and fans out" has no
// server to live on, so each screen polls for itself. Recent finishes are
// read every minute.
// =============================================================================

export const SFB_CLAIMS_KEY = ["shopFloor", "claims"] as const;

const OPEN_POLL_MS = 10_000;
const FINISHED_POLL_MS = 60_000;
const DAY_MS = 24 * 60 * 60_000;

export function useOpenSfbClaims() {
  return useQuery({
    queryKey: [...SFB_CLAIMS_KEY, "open"],
    queryFn: listOpenSfbClaims,
    enabled: SFB_CLAIMS_AVAILABLE,
    refetchInterval: OPEN_POLL_MS,
    // A kiosk keeps polling when its tab isn't visible (the SAP load lesson).
    refetchIntervalInBackground: true,
    staleTime: OPEN_POLL_MS / 2,
  });
}

/**
 * Keys of ops finished on a board in the last day. `since` is rounded to the
 * hour so the query key doesn't change on every render.
 */
export function useRecentlyFinishedKeys(): Set<string> {
  const hour = Math.floor((Date.now() - DAY_MS) / 3_600_000) * 3_600_000;
  const q = useQuery({
    queryKey: [...SFB_CLAIMS_KEY, "finished", hour],
    queryFn: () => listSfbClaimsFinishedSince(new Date(hour)),
    enabled: SFB_CLAIMS_AVAILABLE,
    refetchInterval: FINISHED_POLL_MS,
    refetchIntervalInBackground: true,
    staleTime: FINISHED_POLL_MS / 2,
  });
  return useMemo(() => recentlyFinishedKeys(q.data ?? []), [q.data]);
}

export interface StartResult {
  claim: SfbClaim;
  /** The operator's previous job, closed as "switched" to start this one. */
  switchedFrom: SfbClaim | null;
}

/**
 * Start a job. One job per operator: if this badge already has a job open,
 * that one is closed as "switched" first (contract §3). The new claim is then
 * created; SharePoint's lock refuses it if somebody got there first
 * (SfbClaimTakenError says who).
 */
export function useStartSfbClaim() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: StartSfbClaimInput): Promise<StartResult> => {
      const previous = await findOpenSfbClaimForBadge(input.badge);
      let switchedFrom: SfbClaim | null = null;
      if (previous && previous.orderOpKey !== input.orderOpKey) {
        await finishSfbClaim(previous, "switched");
        switchedFrom = previous;
      }
      const claim = await startSfbClaim(input);
      return { claim, switchedFrom };
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_CLAIMS_KEY }),
  });
}

export function useFinishSfbClaim() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (claim: SfbClaim) => finishSfbClaim(claim, "finished"),
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_CLAIMS_KEY }),
  });
}

/** A per-browser id for DEVICE_ID, until kiosks are registered (SFB Devices). */
export function kioskDeviceId(): string {
  const KEY = "arc-sfb-device-id";
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = `kiosk-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "kiosk";
  }
}

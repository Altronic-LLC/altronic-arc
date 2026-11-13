import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SHOP_FLOOR_LIVE } from "@/api/config";
import { finishSfbClaim, getSfbClaim, type SfbClaim } from "@/api/shopFloorClaims";
import {
  listSfbSettings,
  removeSfbSetting,
  saveSfbSetting,
  SFB_SETTINGS_AVAILABLE,
  type SaveSfbSettingInput,
} from "@/api/shopFloorSettings";
import { claimsToClose, type WorkCenterCleanupSetting } from "@/lib/shopFloorCleanup";
import { canReleaseClaim } from "@/lib/shopFloorAreas";
import { useCurrentUser } from "./useCurrentUser";
import { useAdminAccess } from "./useIsAdmin";
import { useRequireArcAdmin } from "./useRequireArcAdmin";
import { useResolveSupervisedAreas } from "./useShopFloorAreas";
import { SFB_CLAIMS_KEY } from "./useShopFloorClaims";

// =============================================================================
// The Shop Floor's admin side (Tim, 2026-11-12):
//
//   - who may open the overview (ARC admins during the pilot, everyone once
//     SHOP_FLOOR_LIVE) — the KIOSK is never gated;
//   - SFB Work Center Settings: when the kiosks close a job left running;
//   - releasing a claim by hand;
//   - the kiosk's sweep that closes claims past their work center's limit.
//
// Settings are ARC-admin writes; release is an ARC admin, or a supervisor of
// an area holding the job's work center (SFB Areas, 2026-11-13). Both are
// asked INSIDE each mutationFn (the Admins and areas lists awaited), so a
// screen that forgot to grey its button still can't write. SharePoint's
// permission on the lists is the real boundary.
// =============================================================================

export const SFB_SETTINGS_KEY = ["shopFloor", "settings"] as const;

/** Kiosks pick a changed setting up within this — no reload. ~70 rows. */
const SETTINGS_POLL_MS = 5 * 60_000;

/** A claim the sweep couldn't close is tried again after this, not every 10 s. */
const SWEEP_RETRY_MS = 5 * 60_000;

export interface ShopFloorAccess {
  /** May open the overview and the work center pages. */
  canOpen: boolean;
  /** May change the settings and release a claim. */
  canManage: boolean;
  /** The Admins list is still loading — neither yes nor no. */
  resolving: boolean;
}

export function useShopFloorAccess(): ShopFloorAccess {
  const { isAdmin, isResolving } = useAdminAccess();
  return {
    canOpen: SHOP_FLOOR_LIVE || isAdmin,
    canManage: isAdmin,
    resolving: isResolving,
  };
}

export function useSfbSettings() {
  return useQuery({
    queryKey: SFB_SETTINGS_KEY,
    queryFn: listSfbSettings,
    enabled: SFB_SETTINGS_AVAILABLE,
    refetchInterval: SETTINGS_POLL_MS,
    // A kiosk keeps polling with its tab hidden (the SAP load lesson).
    refetchIntervalInBackground: true,
    staleTime: SETTINGS_POLL_MS / 2,
  });
}

export function useSaveSfbSetting() {
  const qc = useQueryClient();
  const requireAdmin = useRequireArcAdmin();
  return useMutation({
    mutationFn: async (input: SaveSfbSettingInput) => {
      await requireAdmin("change the shop floor settings");
      return saveSfbSetting(input);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_SETTINGS_KEY }),
  });
}

export function useRemoveSfbSetting() {
  const qc = useQueryClient();
  const requireAdmin = useRequireArcAdmin();
  return useMutation({
    mutationFn: async (id: number) => {
      await requireAdmin("change the shop floor settings");
      await removeSfbSetting(id);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_SETTINGS_KEY }),
  });
}

/** Thrown when a release finds the claim already closed (finished, switched, released). */
export class ClaimAlreadyClosedError extends Error {
  constructor(claim: SfbClaim) {
    super(`Order ${claim.orderNo} · Op ${claim.operation} was already closed.`);
    this.name = "ClaimAlreadyClosedError";
  }
}

/** Who may release this job — an ARC admin, or a supervisor of an area holding its work center. */
export class ReleaseNotAllowedError extends Error {
  constructor(claim: SfbClaim) {
    super(
      `Only an ARC admin, or a supervisor of an area with work center ${claim.workCenter}, can release this job.`,
    );
    this.name = "ReleaseNotAllowedError";
  }
}

/**
 * Release a job by hand: close the claim as "released", freeing the job (back
 * to the queue) and the operator's badge. An ARC admin may release any job; a
 * supervisor only one on a work center in an area they supervise. Read FRESH
 * first — an operator may have pressed Finish while the supervisor was deciding.
 */
export function useReleaseSfbClaim() {
  const qc = useQueryClient();
  const requireAdmin = useRequireArcAdmin();
  const resolveSupervised = useResolveSupervisedAreas();
  const me = useCurrentUser();
  const meRef = useRef(me);
  meRef.current = me;
  return useMutation({
    mutationFn: async (claim: SfbClaim) => {
      const isAdmin = await requireAdmin("release a job").then(
        () => true,
        () => false,
      );
      if (!isAdmin && !canReleaseClaim(claim, { isAdmin, supervised: await resolveSupervised() })) {
        throw new ReleaseNotAllowedError(claim);
      }
      const fresh = await getSfbClaim(claim.id);
      if (!fresh || !fresh.open) throw new ClaimAlreadyClosedError(claim);
      await finishSfbClaim(fresh, "released", meRef.current.displayName || meRef.current.email || "supervisor");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_CLAIMS_KEY }),
  });
}

/**
 * The kiosk's sweep: whenever the open claims arrive, close those past their
 * work center's limit where the close is on (lib/shopFloorCleanup.ts).
 *
 * - Runs ONLY with settings in hand (`settings` non-null). A list that isn't
 *   set up, or hasn't loaded, closes nothing: a rule nobody can change must
 *   not close jobs.
 * - Each claim is read FRESH and closed only if still open, so two kiosks
 *   sweeping at once close it once (the second sees it closed).
 * - One claim at a time; a failure is retried after SWEEP_RETRY_MS, not on
 *   every 10-second poll.
 */
export function useStaleClaimSweep({
  claims,
  settings,
  deviceId,
  enabled,
}: {
  claims: SfbClaim[] | undefined;
  settings: WorkCenterCleanupSetting[] | null | undefined;
  deviceId: string;
  enabled: boolean;
}): void {
  const qc = useQueryClient();
  const busy = useRef(false);
  const failedAt = useRef(new Map<number, number>());

  useEffect(() => {
    if (!enabled || !claims || !settings || busy.current) return;
    const now = new Date();
    const due = claimsToClose(claims, settings, now).filter((c) => {
      const failed = failedAt.current.get(c.id);
      return failed === undefined || now.getTime() - failed >= SWEEP_RETRY_MS;
    });
    if (due.length === 0) return;
    busy.current = true;
    void (async () => {
      let closed = 0;
      for (const claim of due) {
        try {
          const fresh = await getSfbClaim(claim.id);
          if (!fresh || !fresh.open) continue;
          await finishSfbClaim(fresh, "stale", `kiosk ${deviceId}`);
          failedAt.current.delete(claim.id);
          closed++;
        } catch (err) {
          failedAt.current.set(claim.id, Date.now());
          console.warn(`Shop floor: couldn't close stale claim ${claim.id}`, err instanceof Error ? err.message : err);
        }
      }
      busy.current = false;
      if (closed > 0) await qc.invalidateQueries({ queryKey: SFB_CLAIMS_KEY });
    })();
  }, [claims, settings, deviceId, enabled, qc]);
}

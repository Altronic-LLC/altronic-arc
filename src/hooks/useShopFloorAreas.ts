import { useCallback, useMemo, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { SHOP_FLOOR_LIVE } from "@/api/config";
import {
  listSfbAreas,
  removeSfbArea,
  saveSfbArea,
  SFB_AREAS_AVAILABLE,
  type SaveSfbAreaInput,
} from "@/api/shopFloorAreas";
import { areasSupervisedBy, boardAreas, canSeeBuildRequests, type ShopFloorArea } from "@/lib/shopFloorAreas";
import { useCurrentUserEmails } from "./useCurrentUser";
import { useAdminAccess } from "./useIsAdmin";
import { useRequireArcAdmin } from "./useRequireArcAdmin";

// =============================================================================
// Shop floor areas (lib/shopFloorAreas.ts) — who supervises which work
// centers. Read ONLY by the shop floor screens, never by the header or the
// Dashboard: those keep asking useShopFloorAccess (ARC admin / live), so the
// rest of ARC doesn't read a PMO list on every page.
// =============================================================================

export const SFB_AREAS_KEY = ["shopFloor", "areas"] as const;

export function useSfbAreas() {
  return useQuery({
    queryKey: SFB_AREAS_KEY,
    queryFn: listSfbAreas,
    enabled: SFB_AREAS_AVAILABLE,
    staleTime: 5 * 60_000,
  });
}

export interface ShopFloorPageAccess {
  /**
   * Every area WITH WORK CENTERS, sorted (boardAreas) — a build-request area
   * with none is only a key to that page. Empty when the list isn't set up
   * or couldn't be read.
   */
  areas: ShopFloorArea[];
  /** Of those, the ones the signed-in person supervises. */
  supervised: ShopFloorArea[];
  /** May open the build-request page: an ARC admin or a build-request area's supervisor. */
  canSeeBuildRequests: boolean;
  /** May open the overview and work center pages: live, an ARC admin, or a supervisor. */
  canOpen: boolean;
  /** ARC admin: settings and areas. */
  canManage: boolean;
  /** May release SOME job (an admin, or a supervisor of any area). */
  canRelease: boolean;
  isAdmin: boolean;
  /** The Admins or areas list is still loading — neither yes nor no. */
  resolving: boolean;
  /** The areas list alone is still loading (the overview waits for it before picking a default). */
  areasLoading: boolean;
}

/** Access on the shop floor screens, areas included. */
export function useShopFloorPageAccess(): ShopFloorPageAccess {
  const { isAdmin, isResolving } = useAdminAccess();
  const emails = useCurrentUserEmails();
  const areasQ = useSfbAreas();
  const allAreas = useMemo(() => areasQ.data ?? [], [areasQ.data]);
  const allSupervised = useMemo(() => areasSupervisedBy(allAreas, emails), [allAreas, emails]);
  const areas = useMemo(() => boardAreas(allAreas), [allAreas]);
  const supervised = useMemo(() => boardAreas(allSupervised), [allSupervised]);
  const supervisor = supervised.length > 0;
  const areasLoading = SFB_AREAS_AVAILABLE && areasQ.isPending;
  return {
    areasLoading,
    areas,
    supervised,
    canOpen: SHOP_FLOOR_LIVE || isAdmin || supervisor,
    canSeeBuildRequests: canSeeBuildRequests({ isAdmin, supervised: allSupervised }),
    canManage: isAdmin,
    canRelease: isAdmin || supervisor,
    isAdmin,
    resolving: isResolving || areasLoading,
  };
}

/**
 * The areas the signed-in person supervises, AWAITED — for use inside a
 * mutationFn, so a write isn't decided by a list still loading. A list that
 * can't be read supervises nothing (the safe direction for a release).
 */
export function useResolveSupervisedAreas(): () => Promise<ShopFloorArea[]> {
  const qc = useQueryClient();
  const emails = useCurrentUserEmails();
  const ref = useRef(emails);
  ref.current = emails;
  return useCallback(async () => {
    if (!SFB_AREAS_AVAILABLE) return [];
    const areas = await qc
      .ensureQueryData({ queryKey: SFB_AREAS_KEY, queryFn: listSfbAreas })
      .catch(() => [] as ShopFloorArea[]);
    return areasSupervisedBy(areas, ref.current);
  }, [qc]);
}

export function useSaveSfbArea() {
  const qc = useQueryClient();
  const requireAdmin = useRequireArcAdmin();
  return useMutation({
    mutationFn: async (input: SaveSfbAreaInput) => {
      await requireAdmin("change the shop floor areas");
      return saveSfbArea(input);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_AREAS_KEY }),
  });
}

export function useRemoveSfbArea() {
  const qc = useQueryClient();
  const requireAdmin = useRequireArcAdmin();
  return useMutation({
    mutationFn: async (id: number) => {
      await requireAdmin("change the shop floor areas");
      await removeSfbArea(id);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SFB_AREAS_KEY }),
  });
}

import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Camera,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Building2,
  Calculator,
  CalendarDays,
  ChevronDown,
  Cable,
  Ruler,
  Weight,
  CircuitBoard,
  ClipboardCheck,
  ClipboardX,
  ClipboardList,
  Cog,
  Cpu,
  DollarSign,
  FileCheck,
  Wrench,
  FileDiff,
  FileSpreadsheet,
  FileStack,
  FileText,
  FolderKanban,
  FolderOpen,
  Factory,
  Warehouse,
  Hammer,
  HardHat,
  LayoutDashboard,
  Layers,
  ListChecks,
  Gauge,
  Package,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  PackageSearch,
  PhoneCall,
  Receipt,
  Sparkles,
  TestTubes,
  Timer,
  Users,
  UserPlus,
  ShieldCheck,
  Loader2,
  Map as MapIcon,
} from "lucide-react";
import { useProjects, useTasks } from "@/hooks/useTasks";
import { useEirs } from "@/hooks/useEirs";
import { useTestSheets } from "@/hooks/useTestSheets";
import { useProjectFolderEntries } from "@/hooks/useProjectFolders";
import { useOperationsTasks } from "@/hooks/useOperationsTasks";
import { useMaintenanceTasks } from "@/hooks/useMaintenanceTasks";
import { isClosedMaintenanceStatus } from "@/lib/maintenanceShared";
import type { MaintenanceTask } from "@/types/task";
import { useCsaListings } from "@/hooks/useCsaListings";
import { useEcns } from "@/hooks/useEcns";
import { useFaits } from "@/hooks/useFaits";
import { useMrbEntries } from "@/hooks/useMrb";
import { needsDisposition } from "@/lib/mrbMapper";
import { useScns } from "@/hooks/useScns";
import { isOpenScn } from "@/components/scnAtoms";
import { useQuickLinksFor } from "@/hooks/useQuickLinks";
import { useQuotes } from "@/hooks/useQuotes";
import { useMyQuoteAccess } from "@/hooks/useQuoteRoles";
import { useMyPricingAccess } from "@/hooks/usePricingRoles";
import { useMyMcnAccess } from "@/hooks/useMcnRoles";
import { canSeeHr, useMyHrAccess } from "@/hooks/useHrRoles";
import { useMyPlantMapAccess } from "@/hooks/usePlantMapRoles";
import { useShopFloorAccess } from "@/hooks/useShopFloorSettings";
import { MCNS_CONFIGURED, PANEL_BOM_LIVE, PANEL_PLANNING_LIVE, PLANT_MAP_CONFIGURED } from "@/api/config";
import { latestRevisions } from "@/lib/quoteNumber";
import { QUOTE_OUTCOME_STATUSES } from "@/types/quote";
import { QuickLinksRow } from "@/components/QuickLinksRow";
import { isEcnOnHold } from "@/lib/ecnMapper";
import { isFaitOpen } from "@/lib/faitFields";
import { useBuildRequestStatusChoices, useBuildRequests } from "@/hooks/useBuildRequests";
import { withCurrentChoice } from "@/api/columnChoices";
import { usePanelOrders } from "@/hooks/usePanelOrders";
import { usePanelTasks } from "@/hooks/usePanelTasks";
import { usePanelTeamAccess } from "@/hooks/usePanelRoles";
import { isPanelTaskOpen } from "@/lib/panelTaskStatus";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useCollapsedSections } from "@/hooks/useCollapsedSections";
import { isSessionExpiredError } from "@/hooks/useSessionExpiry";
import { useAccessDenials } from "@/hooks/useListAccess";
import { pathAccessState } from "@/api/appAccess";
import { SingleSelect } from "@/components/SearchableSelect";
import {
  DASHBOARD_DEPARTMENTS,
  type DashboardDepartment,
  EIR_STATUSES,
  OPERATIONS_STATUSES,
  PANEL_ORDER_STATUSES,
  PANEL_TASK_STATUSES,
  STATUSES,
  type BuildRequest,
  type Ecn,
  type Fait,
  type Eir,
  type EirStatus,
  type OperationsStatus,
  type OperationsTask,
  type PanelOrder,
  type PanelOrderStatus,
  type PanelTask,
  type PanelTaskStatus,
  type Person,
  type Status,
  type Task,
  type TestSheet,
} from "@/types/task";
import { cn } from "@/lib/cn";

// =============================================================================
// Dashboard — the landing page after sign-in. One card per work TYPE (Tasks,
// EIRs, Test Sheets, …). Each wired card shows its count of ACTIVE items, a
// graphical status mini-bar, and clicks through to that type's page.
//
// Scope: a Mine / Company switch (default Mine) flips every count + bar
// between the signed-in user's own items and the whole company's. "Mine" =
// assigned to me (tasks: an assignee; EIRs: an assigned engineer; test sheets:
// the tester). A Project picker sits alongside it and works the same way —
// it's a second, independent scope dimension. Picking a project narrows every
// card's count + mini-bar down to items tied to that project reference; it
// combines with Mine/Company (e.g. "my active tasks on Project X"), rather
// than navigating anywhere. Clicking a card still drills into that type's
// full list, carrying both the scope and the project forward in the URL.
//
// Types whose SharePoint list isn't built yet render as disabled "Coming soon"
// placeholders. To promote one: add a hook, compute count + segments, and
// point `to` at the new route.
// =============================================================================

type Scope = "mine" | "company";

// Every DeptSection title on the page, in the order they appear. Used to drive
// the "Collapse all / Expand all" toggle without hardcoding the count twice.
// Shared with the Quick Links feature as `DASHBOARD_DEPARTMENTS` (types/task.ts)
// so the two never name a department differently.
const SECTION_TITLES: string[] = [...DASHBOARD_DEPARTMENTS];

function personMatches(list: Person[], email: string): boolean {
  if (!email) return false;
  return list.some((p) => (p.email ?? "").toLowerCase() === email);
}

function taskMatchesProject(t: Task, projectId: number | null): boolean {
  if (projectId == null) return true;
  return (
    t.parentProject?.lookupId === projectId ||
    t.relatedProjects.some((r) => r.lookupId === projectId)
  );
}

function eirMatchesProject(e: Eir, projectId: number | null): boolean {
  if (projectId == null) return true;
  return e.parentProjects.some((p) => p.lookupId === projectId);
}

function faitMatchesProject(f: Fait, projectId: number | null): boolean {
  if (projectId == null) return true;
  return f.parentProject?.lookupId === projectId;
}

function ecnMatchesProject(e: Ecn, projectId: number | null): boolean {
  if (projectId == null) return true;
  return e.parentProject?.lookupId === projectId;
}

function testSheetMatchesProject(s: TestSheet, projectId: number | null): boolean {
  if (projectId == null) return true;
  return s.parentProject?.lookupId === projectId;
}

function operationsTaskMatchesProject(t: OperationsTask, projectId: number | null): boolean {
  if (projectId == null) return true;
  return t.parentProject?.lookupId === projectId;
}

function buildRequestMatchesProject(b: BuildRequest, projectId: number | null): boolean {
  if (projectId == null) return true;
  return b.parentProjects.some((p) => p.lookupId === projectId);
}

// Bar-segment colours per status — each status gets a visually distinct hue so
// neighbouring segments never blur together (BACKLOG grey vs On Hold purple,
// etc.). Solid colours read clearly in both light and dark themes.
// Complete/Closed are listed for completeness but excluded from "active".
const TASK_BAR_COLOR: Record<Status, string> = {
  BACKLOG: "bg-slate-400",
  "SELECTED FOR DEVELOPMENT": "bg-superior-blue",
  "In Progress": "bg-ajax-yellow",
  "On Hold": "bg-violet-500",
  Blocked: "bg-cooper-red",
  Complete: "bg-cooper-green",
};

const EIR_BAR_COLOR: Record<EirStatus, string> = {
  "Under Review": "bg-ajax-yellow",
  "EIR Not Accepted": "bg-cooper-red",
  "Response Accepted": "bg-cooper-green",
  "Response Not Accepted": "bg-orange-500",
  Closed: "bg-slate-400",
};

const OPERATIONS_BAR_COLOR: Record<OperationsStatus, string> = {
  Backlog: "bg-slate-400",
  WIP: "bg-ajax-yellow",
  "On Hold": "bg-violet-500",
  Complete: "bg-cooper-green",
  Canceled: "bg-cooper-red",
};

/** Bar colour per BRStatus; a status added in SharePoint gets the neutral grey. */
const BUILD_REQUEST_BAR_COLOR: Record<string, string> = {
  "Pending Submission": "bg-superior-blue",
  "In-process": "bg-ajax-yellow",
  // Production hand-off (2026-09-29) — both still OPEN, so they count in the
  // card; only "Complete" is done. Kept off the four brand tones the other
  // statuses already use so each bar segment reads distinctly.
  "Ready for Production": "bg-cyan-500",
  "Production Complete": "bg-teal-500",
  Blocked: "bg-cooper-red",
  Complete: "bg-cooper-green",
  "Information Needed": "bg-orange-500",
  "On Hold": "bg-violet-500",
};

const PANEL_ORDER_BAR_COLOR: Record<PanelOrderStatus, string> = {
  Submitted: "bg-slate-400",
  "In Engineering": "bg-superior-blue",
  "In Production": "bg-ajax-yellow",
  Testing: "bg-orange-500",
  Shipped: "bg-cooper-green",
  "On Hold": "bg-violet-500",
};

const PANEL_TASK_BAR_COLOR: Record<PanelTaskStatus, string> = {
  New: "bg-slate-400",
  "Pending Scheduling": "bg-slate-500",
  Ready: "bg-cooper-green",
  "In Progress": "bg-ajax-yellow",
  "Revision Needed": "bg-cooper-red",
  "Awaiting Pre-Req": "bg-superior-blue",
  "Possible Support": "bg-violet-500",
  Completed: "bg-cooper-green",
  "On Hold - Approval": "bg-orange-500",
  "On Hold - Internal": "bg-orange-400",
  Canceled: "bg-slate-300",
};

/** Operations tasks have a single Assigned person, not Engineering's multi-person array. */
function personMatchesSingle(person: Person | null, email: string): boolean {
  if (!email || !person) return false;
  return (person.email ?? "").toLowerCase() === email;
}

/**
 * True when a query failed because the signed-in USER lacks SharePoint
 * permission on the site (Graph 403 accessDenied). Delegated auth means
 * effective access = app grant ∩ user's own site permission, so this is a
 * per-user onboarding state, not an app/config failure.
 */
function isAccessDenied(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /\b403\b|accessdenied|access denied/i.test(msg);
}

interface Segment {
  label: string;
  count: number;
  color: string;
}

/**
 * A card's load state, from its own query.
 *
 * `loading` — nothing to show yet: the card says "Loading…" and can't be
 * opened, because a 0 there would be a claim nobody has checked.
 * `refreshing` — a background refetch over data already shown (the header's
 * Refresh, or coming back after an edit). The card keeps its last count and
 * STAYS clickable, with an "Updating" spinner: that number is still right,
 * and locking every card on every refetch would block navigation for a beat
 * many times a day.
 */
export function cardLoad(q: { isLoading: boolean; isFetching: boolean }): {
  loading: boolean;
  refreshing: boolean;
} {
  return { loading: q.isLoading, refreshing: !q.isLoading && q.isFetching };
}

export function DashboardView() {
  const navigate = useNavigate();
  // Each card follows ITS OWN list (Tim, 2026-10-13). The page used to sit
  // behind one full-screen loading screen until six lists had all arrived,
  // and the cards fed by the other lists showed a confident 0 while theirs
  // were still on the way. Now the page renders at once and a card whose list
  // hasn't arrived says "Loading…" — see `cardLoad` and TypeCard.
  const tasksQ = useTasks();
  const {
    data: tasks = [],
    isError: tasksError,
    error: tasksErrorObj,
    refetch: refetchTasks,
  } = tasksQ;
  const eirsQ = useEirs();
  const {
    data: eirs = [],
    isError: eirsError,
    error: eirsErrorObj,
    refetch: refetchEirs,
  } = eirsQ;
  const operationsTasksQ = useOperationsTasks();
  const {
    data: operationsTasks = [],
    isError: operationsTasksError,
    error: operationsTasksErrorObj,
    refetch: refetchOperationsTasks,
  } = operationsTasksQ;
  const maintenanceTasksQ = useMaintenanceTasks();
  const { data: maintenanceTasks = [] } = maintenanceTasksQ;
  // Certification register — small, changes rarely, and like Teradyne it has no
  // status workflow, so the card is a plain count with no segments.
  const csaQ = useCsaListings();
  const {
    data: csaListings = [],
    isError: csaError,
    error: csaErrorObj,
    refetch: refetchCsa,
  } = csaQ;
  const ecnsQ = useEcns();
  const { data: ecns = [] } = ecnsQ;
  const faitsQ = useFaits();
  const { data: faits = [] } = faitsQ;
  const mrbQ = useMrbEntries();
  const { data: mrbEntries = [] } = mrbQ;
  const scnsQ = useScns();
  const { data: scns = [] } = scnsQ;
  const testSheetsQ = useTestSheets();
  const {
    data: testSheets = [],
    isError: testSheetsError,
    error: testSheetsErrorObj,
    refetch: refetchTestSheets,
  } = testSheetsQ;
  const buildRequestsQ = useBuildRequests();
  const {
    data: buildRequests = [],
    isError: buildRequestsError,
    error: buildRequestsErrorObj,
    refetch: refetchBuildRequests,
  } = buildRequestsQ;
  const { data: buildRequestStatuses = [] } = useBuildRequestStatusChoices();
  const panelOrdersQ = usePanelOrders();
  const {
    data: panelOrders = [],
    isError: panelOrdersError,
    error: panelOrdersErrorObj,
    refetch: refetchPanelOrders,
  } = panelOrdersQ;
  const panelTasksQ = usePanelTasks();
  const panelTeam = usePanelTeamAccess();
  const showPanelPlanning = !panelTeam.planningResolving && panelTeam.canOpenPlanning;
  // Their "Coming soon" cards, for everyone the live test doesn't include.
  const panelPlanningSoon = !PANEL_PLANNING_LIVE && !panelTeam.planningResolving && !panelTeam.canOpenPlanning;
  const {
    data: panelTasks = [],
    isError: panelTasksError,
    error: panelTasksErrorObj,
    refetch: refetchPanelTasks,
  } = panelTasksQ;
  const foldersQ = useProjectFolderEntries(undefined);
  const {
    data: folderEntries = [],
    isError: foldersError,
    error: foldersErrorObj,
    refetch: refetchFolders,
  } = foldersQ;
  const { data: projects = [] } = useProjects();
  const currentUser = useCurrentUser();
  const [scope, setScope] = useState<Scope>("mine");
  const [projectFilter, setProjectFilter] = useState<string | null>(null);
  // Which department sections are collapsed, by title — persisted to localStorage
  // (same pattern as useTheme) so the layout survives a refresh or new session.
  const { collapsedSections, toggleSection, setAllCollapsed } = useCollapsedSections();
  const allSectionsCollapsed = collapsedSections.size >= SECTION_TITLES.length;

  function toggleAllSections() {
    setAllCollapsed(SECTION_TITLES, !allSectionsCollapsed);
  }

  const projectOptions = useMemo(
    () =>
      [...projects]
        .sort((a, b) => a.title.localeCompare(b.title))
        .map((p) => ({ value: String(p.lookupId), label: p.title })),
    [projects],
  );
  const projectId = projectFilter ? parseInt(projectFilter, 10) : null;
  const projectTitle = projectId != null
    ? projects.find((p) => p.lookupId === projectId)?.title ?? null
    : null;

  const folderCount = useMemo(() => {
    const folders = folderEntries.filter((e) => e.isFolder);
    // Each top-level folder is tagged with a Project Reference lookupId
    // (readLookupId in projectFiles.ts). When a project is picked, only
    // count the one folder tagged for it instead of the whole library.
    if (projectId == null) return folders.length;
    return folders.filter((f) => f.projectLookupId === projectId).length;
  }, [folderEntries, projectId]);

  const myEmail = (currentUser.email ?? "").toLowerCase();
  const mine = scope === "mine";

  const taskCard = useMemo(() => {
    const active = tasks.filter(
      (t: Task) =>
        t.status !== "Complete" &&
        (!mine || personMatches(t.assigned, myEmail)) &&
        taskMatchesProject(t, projectId),
    );
    const segments: Segment[] = STATUSES.filter((s) => s !== "Complete").map((s) => ({
      label: s,
      count: active.filter((t) => t.status === s).length,
      color: TASK_BAR_COLOR[s],
    }));
    return { count: active.length, segments };
  }, [tasks, mine, myEmail, projectId]);

  /**
   * ECNs. The count is every notice for the picked project — with no project
   * picked that's the whole 1,813-row register, which is the honest number
   * even if it's a big one. The bar carries the figure that actually stops
   * work: how many of them are on hold.
   *
   * "Mine" reads submittedBy, which for the rows that came in with the
   * migration is whoever ran it rather than the original author — see the
   * note in types/task.ts.
   */
  const ecnCard = useMemo(() => {
    const shown = ecns.filter(
      (e: Ecn) =>
        (!mine || (e.submittedBy?.email ?? "").toLowerCase() === myEmail) &&
        ecnMatchesProject(e, projectId),
    );
    const onHold = shown.filter(isEcnOnHold).length;
    const segments: Segment[] = onHold
      ? [{ label: "On hold", count: onHold, color: "bg-cooper-red" }]
      : [];
    return { count: shown.length, segments };
  }, [ecns, mine, myEmail, projectId]);

  /**
   * FAITs. The count is what's still open — a closed inspection is history,
   * and the register is small enough that "open" is the useful number.
   *
   * "Mine" reads the initiator, the assigned engineer and the KAM: a FAIT is
   * yours if you raised it or you're one of the people it's waiting on.
   */
  const faitCard = useMemo(() => {
    const open = faits.filter(
      (f: Fait) =>
        isFaitOpen(f.status) &&
        (!mine ||
          [f.initiator, f.assignedEngineer, f.kam].some(
            (p) => (p?.email ?? "").toLowerCase() === myEmail,
          )) &&
        faitMatchesProject(f, projectId),
    );
    const failed = open.filter((f) => f.values.failedFirstPass === "Yes").length;
    const segments: Segment[] = failed
      ? [{ label: "Failed first pass", count: failed, color: "bg-cooper-red" }]
      : [];
    return { count: open.length, segments };
  }, [faits, mine, myEmail, projectId]);

  /**
   * MRB — live entries with no disposition recorded, or explicitly "To be
   * Determined". Material sitting in a bin that nobody has decided about.
   *
   * **Deliberately NOT scoped by Mine/Company.** The list has no person
   * column of any kind, so there is nothing a "mine" filter could read —
   * unlike FAITs above, which scopes on initiator / engineer / KAM. The
   * `unit` says "need a disposition" so the number describes the register
   * rather than the reader, which is what keeps it honest under either
   * scope. Archive rows are excluded by `needsDisposition`.
   */
  const mrbCard = useMemo(
    () => ({ count: mrbEntries.filter(needsDisposition).length }),
    [mrbEntries],
  );

  /**
   * SCNs: every notice not yet CLOSED or Cancelled. Like MRB, deliberately
   * NOT scoped by Mine/Company — a notice is worked by Supply Chain as a
   * whole, and `unit` says "open" so the number describes the register
   * rather than the reader.
   */
  const scnCard = useMemo(
    () => ({ count: scns.filter((s) => isOpenScn(s.status)).length }),
    [scns],
  );

  const eirCard = useMemo(() => {
    const active = eirs.filter(
      (e: Eir) =>
        e.status !== "Closed" &&
        (!mine || personMatches(e.assignedEngineers, myEmail)) &&
        eirMatchesProject(e, projectId),
    );
    const segments: Segment[] = EIR_STATUSES.filter((s) => s !== "Closed").map((s) => ({
      label: s,
      count: active.filter((e) => e.status === s).length,
      color: EIR_BAR_COLOR[s],
    }));
    return { count: active.length, segments };
  }, [eirs, mine, myEmail, projectId]);

  const operationsTaskCard = useMemo(() => {
    const active = operationsTasks.filter(
      (t: OperationsTask) =>
        t.status !== "Complete" &&
        t.status !== "Canceled" &&
        (!mine || personMatchesSingle(t.assigned, myEmail)) &&
        operationsTaskMatchesProject(t, projectId),
    );
    const segments: Segment[] = OPERATIONS_STATUSES.filter(
      (s) => s !== "Complete" && s !== "Canceled",
    ).map((s) => ({
      label: s,
      count: active.filter((t) => t.status === s).length,
      color: OPERATIONS_BAR_COLOR[s],
    }));
    return { count: active.length, segments };
  }, [operationsTasks, mine, myEmail, projectId]);

  // Maintenance work orders. Counted like the Operations task card (active
  // work) rather than as a register — a work-order backlog IS a queue, and its
  // size is what people open the dashboard for.
  //
  // `mine` scopes on `assigned`, a genuine single-person assignee here, so the
  // Mine/Company switch means something. There is no project axis on a work
  // order, so `projectId` deliberately does not narrow it.
  const maintenanceCard = useMemo(() => {
    const active = maintenanceTasks.filter(
      (t: MaintenanceTask) =>
        !isClosedMaintenanceStatus(t.status) &&
        (!mine || personMatchesSingle(t.assigned, myEmail)),
    );
    const now = Date.now();
    const overdue = active.filter((t) => t.dueDate !== null && t.dueDate.getTime() < now).length;
    return { count: active.length, overdue };
  }, [maintenanceTasks, mine, myEmail]);

  const testCount = useMemo(
    () =>
      testSheets.filter(
        (s) =>
          (!mine || (s.tester?.email ?? "").toLowerCase() === myEmail) &&
          testSheetMatchesProject(s, projectId),
      ).length,
    [testSheets, mine, myEmail, projectId],
  );

  const buildRequestCard = useMemo(() => {
    // "Mine" for a Build Request = I'm the requestor OR the assigned engineer.
    const active = buildRequests.filter(
      (b: BuildRequest) =>
        b.status !== "Complete" &&
        (!mine ||
          personMatchesSingle(b.requestor, myEmail) ||
          personMatchesSingle(b.engineerAssigned, myEmail)) &&
        buildRequestMatchesProject(b, projectId),
    );
    // SharePoint's live statuses, plus any an open request holds that the
    // column no longer offers — every counted request lands in a segment.
    const statuses = active.reduce((acc, b) => withCurrentChoice(acc, b.status), buildRequestStatuses);
    const segments: Segment[] = statuses.filter((s) => s !== "Complete").map((s) => ({
      label: s,
      count: active.filter((b) => b.status === s).length,
      color: BUILD_REQUEST_BAR_COLOR[s] ?? "bg-fg-muted",
    }));
    return { count: active.length, segments };
  }, [buildRequests, buildRequestStatuses, mine, myEmail, projectId]);

  const panelOrderCard = useMemo(() => {
    // "Mine" for a panel order = I'm the assigned engineer or a watcher.
    // The dashboard's Project picker is the ENGINEERING projects list —
    // panel orders reference their own Panel Project Reference list, so the
    // project filter deliberately doesn't narrow this card.
    const active = panelOrders.filter(
      (o: PanelOrder) =>
        o.status !== "Shipped" &&
        !o.archived &&
        (!mine ||
          personMatchesSingle(o.engineerAssigned, myEmail) ||
          personMatches(o.watchers, myEmail)),
    );
    const segments: Segment[] = PANEL_ORDER_STATUSES.filter((s) => s !== "Shipped").map((s) => ({
      label: s,
      count: active.filter((o) => o.status === s).length,
      color: PANEL_ORDER_BAR_COLOR[s],
    }));
    return { count: active.length, segments };
  }, [panelOrders, mine, myEmail]);

  const panelTaskCard = useMemo(() => {
    // "Mine" for a panel task = I'm the assignee or a watcher. Like panel
    // orders, the dashboard's (Engineering) Project picker doesn't narrow
    // this card — panel tasks reference the Panel Project Reference list.
    const active = panelTasks.filter(
      (t: PanelTask) =>
        isPanelTaskOpen(t.status) &&
        (!mine || personMatches(t.assigned, myEmail) || personMatches(t.watchers, myEmail)),
    );
    const segments: Segment[] = PANEL_TASK_STATUSES.filter(isPanelTaskOpen).map((s) => ({
      label: s,
      count: active.filter((t) => t.status === s).length,
      color: PANEL_TASK_BAR_COLOR[s],
    }));
    return { count: active.length, segments };
  }, [panelTasks, mine, myEmail]);

  // URLSearchParams encodes its values itself — don't pre-encode here, or
  // the email ends up double-encoded (e.g. "%2540" instead of "%40") and
  // never matches a task's assigned email on the other side.
  const meParam = currentUser.email ?? "";
  const projectParam = projectId != null ? String(projectId) : "";
  const tasksUrl = `/list?${new URLSearchParams({
    assigned: mine ? meParam : "",
    ...(projectParam ? { project: projectParam } : {}),
  }).toString()}`;
  /**
   * The EIR list opens showing EVERY EIR, however you arrive at it.
   *
   * This used to carry `engineer=<me>` whenever the dashboard was in Mine
   * scope — which is the default — so clicking the EIRs card landed people on
   * a list of only their own EIRs and it read as the filter being broken (Ray,
   * 2026-08-25: "you should see all EIRs, nothing should be filtered, not even
   * from the dashboard").
   *
   * Note the asymmetry with `tasksUrl` above, which does carry `assigned=<me>`:
   * the TASK list's Assigned filter defaults to the current user anyway, so
   * that param matches where the list would land on its own. The EIR list has
   * no such default, so injecting one made it behave differently depending on
   * which link you followed.
   *
   * A picked project still travels — that's an explicit choice made on this
   * screen, not a default applied on someone's behalf.
   */
  const eirsUrl = `/eirs${
    projectParam ? `?${new URLSearchParams({ project: projectParam }).toString()}` : ""
  }`;
  // The ECN list has no "mine" filter — there's no assignee on that list, and
  // its submitter is Graph's createdBy rather than a column you can search on.
  // So only the project carries across.
  const faitsUrl = `/supply-chain/faits${
    projectParam ? `?${new URLSearchParams({ project: projectParam }).toString()}` : ""
  }`;
  const ecnsUrl = `/engineering/ecns${
    projectParam ? `?${new URLSearchParams({ project: projectParam }).toString()}` : ""
  }`;
  const operationsTasksUrl = `/operations/tasks?${new URLSearchParams({
    assigned: mine ? meParam : "",
    ...(projectParam ? { project: projectParam } : {}),
  }).toString()}`;
  // BR "mine" = requestor OR engineer, so the click-through carries a `mine`
  // param (rendered as a visible, dismissible chip on the list) instead of a
  // single-role filter that wouldn't match the card's count.
  const buildRequestsUrl = `/build-requests${
    (mine && meParam) || projectParam
      ? `?${new URLSearchParams({
          ...(mine && meParam ? { mine: meParam } : {}),
          ...(projectParam ? { project: projectParam } : {}),
        }).toString()}`
      : ""
  }`;
  // Panel "mine" = engineer OR watcher — carried as the visible, dismissible
  // `mine` chip on the list (same convention as Build Requests). No project
  // param: the dashboard picker is the Engineering projects list, not the
  // Panel Project Reference list.
  const panelOrdersUrl = `/panels/orders${
    mine && meParam ? `?${new URLSearchParams({ mine: meParam }).toString()}` : ""
  }`;
  // Panel "mine" = assignee OR watcher — carried as the visible `mine` chip.
  // No project param (dashboard picker is the Engineering projects list).
  const panelTasksUrl = `/panels/tasks${
    mine && meParam ? `?${new URLSearchParams({ mine: meParam }).toString()}` : ""
  }`;

  // Name each failed source + its underlying error so the banner is
  // self-diagnosing — "something failed, refresh" was undebuggable for
  // users and maintainers alike. Permission failures (403) are split out
  // and shown as a calm per-department notice instead of the red banner:
  // a user simply not having access to another team's site is a normal
  // onboarding state, not an app failure.
  const allFailures = [
    { name: "Engineering Tasks", dept: "Engineering", failed: tasksError, error: tasksErrorObj, retry: refetchTasks },
    { name: "EIRs", dept: "Engineering", failed: eirsError, error: eirsErrorObj, retry: refetchEirs },
    {
      name: "Operations Tasks",
      dept: "Operations",
      failed: operationsTasksError,
      error: operationsTasksErrorObj,
      retry: refetchOperationsTasks,
    },
    {
      name: "CSA Listings",
      dept: "Engineering",
      failed: csaError,
      error: csaErrorObj,
      retry: refetchCsa,
    },
    {
      name: "Test Sheets",
      dept: "Engineering",
      failed: testSheetsError,
      error: testSheetsErrorObj,
      retry: refetchTestSheets,
    },
    {
      name: "Build Requests",
      dept: "Engineering",
      failed: buildRequestsError,
      error: buildRequestsErrorObj,
      retry: refetchBuildRequests,
    },
    {
      name: "Panel Orders",
      dept: "Panels",
      failed: panelOrdersError,
      error: panelOrdersErrorObj,
      retry: refetchPanelOrders,
    },
    {
      name: "Panel Tasks",
      dept: "Panels",
      failed: panelTasksError,
      error: panelTasksErrorObj,
      retry: refetchPanelTasks,
    },
    { name: "Project Folders", dept: "Engineering", failed: foldersError, error: foldersErrorObj, retry: refetchFolders },
    // A dead token fails every source at once, and naming all nine of them in
    // red is noise: AuthGate is already swapping this page for the sign-in
    // screen, which is the only action that actually helps.
  ].filter((s) => s.failed && !isSessionExpiredError(s.error));
  const failedSources = allFailures.filter((s) => !isAccessDenied(s.error));
  const engineeringDenied = allFailures.some(
    (s) => s.dept === "Engineering" && isAccessDenied(s.error),
  );
  const operationsDenied = allFailures.some(
    (s) => s.dept === "Operations" && isAccessDenied(s.error),
  );
  const panelsDenied = allFailures.some((s) => s.dept === "Panels" && isAccessDenied(s.error));

  return (
    <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-4 sm:px-6 sm:py-6">
      {failedSources.length > 0 && (
        <div className="rounded-lg border border-cooper-red/30 bg-cooper-red/10 px-4 py-2.5 text-sm text-cooper-red">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">
              Couldn't load {failedSources.map((s) => s.name).join(", ")} — those counts are
              missing from the numbers below.
            </span>
            <button
              onClick={() => failedSources.forEach((s) => void s.retry())}
              className="shrink-0 rounded-md border border-cooper-red/40 bg-surface px-2.5 py-1 text-xs font-medium text-cooper-red transition-colors hover:bg-cooper-red/10"
            >
              Retry
            </button>
          </div>
          {failedSources.some((s) => s.error) && (
            <div className="mt-1.5 wrap-break-word pl-6 font-mono text-[11px] opacity-80">
              {failedSources
                .filter((s) => s.error)
                .map((s) => `${s.name}: ${(s.error as Error).message}`)
                .join(" · ")
                .slice(0, 500)}
            </div>
          )}
        </div>
      )}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="flex items-center gap-2 font-display text-xl font-semibold text-fg sm:text-2xl">
            <Sparkles className="h-5 w-5 text-accent" />
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-fg-muted">
            {greet(currentUser.displayName)} —{" "}
            {mine ? "here's your active work" : "here's the whole company's active work"}
            {projectTitle ? ` on ${projectTitle}.` : " by type."}
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:mr-2 sm:flex-row sm:items-center">
          <div className="w-full sm:w-56">
            <SingleSelect
              allLabel="All projects"
              searchPlaceholder="Search projects…"
              options={projectOptions}
              selected={projectFilter}
              onChange={setProjectFilter}
            />
          </div>
          <ScopeToggle value={scope} onChange={setScope} className="shrink-0" />
          <button
            type="button"
            onClick={toggleAllSections}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-3 py-1.5 text-sm font-medium text-fg-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <ChevronDown
              className={cn("h-3.5 w-3.5 transition-transform", allSectionsCollapsed && "-rotate-90")}
            />
            {allSectionsCollapsed ? "Expand all" : "Collapse all"}
          </button>
        </div>
      </header>

      {/* Engineering — the only department with live data today. */}
      <DeptSection
        title="Engineering"
        collapsed={collapsedSections.has("Engineering")}
        onToggle={() => toggleSection("Engineering")}
        notice={
          engineeringDenied ? (
            <NoAccessNotice team="Engineering" site="Altronic_Engineering" />
          ) : undefined
        }
      >
        <TypeCard
          name="Engineering Tasks"
          icon={<ListChecks className="h-5 w-5" />}
          tone="superior-blue"
          count={taskCard.count}
          {...cardLoad(tasksQ)}
          unit="active"
          segments={taskCard.segments}
          to={tasksUrl}
          onClick={() => navigate(tasksUrl)}
        />
        <TypeCard
          name="EIRs"
          icon={<FileText className="h-5 w-5" />}
          tone="cooper-red"
          count={eirCard.count}
          {...cardLoad(eirsQ)}
          unit="open"
          segments={eirCard.segments}
          to={eirsUrl}
          onClick={() => navigate(eirsUrl)}
        />
        <TypeCard
          name="Test Sheets"
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="cooper-green"
          count={testCount}
          {...cardLoad(testSheetsQ)}
          unit="records"
          to={"/test-sheets"}
          onClick={() => navigate("/test-sheets")}
        />
        <TypeCard
          name="Project Folders"
          icon={<FolderOpen className="h-5 w-5" />}
          tone="ajax-yellow"
          count={folderCount}
          {...cardLoad(foldersQ)}
          unit="folders"
          to={"/project-folders"}
          onClick={() => navigate("/project-folders")}
        />
        <TypeCard
          name="Build Requests"
          icon={<HardHat className="h-5 w-5" />}
          tone="ajax-yellow"
          count={buildRequestCard.count}
          {...cardLoad(buildRequestsQ)}
          unit="open"
          segments={buildRequestCard.segments}
          to={buildRequestsUrl}
          onClick={() => navigate(buildRequestsUrl)}
        />
        <TypeCard
          name="Drawing File Logs"
          icon={<FileStack className="h-5 w-5" />}
          tone="superior-blue"
          description="CAD, CCC and CEC drawings plus Engineering Sketches — part numbers, revisions and change logs."
          // No count: four registers of different shapes have no one meaningful
          // number, and no `segments` either — a register has no active/done state.
          to={"/drawing-logs"}
          onClick={() => navigate("/drawing-logs")}
        />
        <TypeCard
          name="CSA Listings"
          icon={<BadgeCheck className="h-5 w-5" />}
          tone="cooper-green"
          count={csaListings.length}
          {...cardLoad(csaQ)}
          unit="on file"
          // No `segments` — a certification register has no active/done states.
          to={"/csa-listings"}
          onClick={() => navigate("/csa-listings")}
        />
        {/* superior-blue repeats Drawing File Logs' tone on purpose: every
            Engineering tone is taken, and part numbers and drawings are the
            pair of registers that go together. No count, deliberately — the
            Part List is ~14,000 rows, and the Dashboard must not download it
            just to print a number nobody needs to see. */}
        <TypeCard
          name="Parts List"
          icon={<Cpu className="h-5 w-5" />}
          tone="superior-blue"
          description="Every Altronic part number — the Parts Book, the HCO component lists, and Global Search."
          to={"/engineering/parts"}
          onClick={() => navigate("/engineering/parts")}
        />
        <TypeCard
          name="Where Am I?"
          icon={<CalendarDays className="h-5 w-5" />}
          tone="cooper-red"
          description="Who's out of the office and where the team is — a calendar on a computer, an agenda on your phone."
          to={"/engineering/where-am-i"}
          onClick={() => navigate("/engineering/where-am-i")}
        />
        <TypeCard
          name="ECNs"
          icon={<FileDiff className="h-5 w-5" />}
          tone="ajax-yellow"
          count={ecnCard.count}
          {...cardLoad(ecnsQ)}
          unit="on file"
          segments={ecnCard.segments}
          to={ecnsUrl}
          onClick={() => navigate(ecnsUrl)}
        />
      </DeptSection>

      <DeptSection
        title="Panels"
        collapsed={collapsedSections.has("Panels")}
        onToggle={() => toggleSection("Panels")}
        notice={
          panelsDenied ? <NoAccessNotice team="Panels" site="ALTRONICPANELTEAM" /> : undefined
        }
      >
        {/* BusinessIT#42 — the level above Orders and Tasks. A register you open
            to look a project up, so a description, not a count. */}
        {/* Panel Orders / Tasks / Capacity / Project Dashboard: panel Super Users
            only until PANEL_PLANNING_LIVE (their live test, 2026-11-19). */}
        {showPanelPlanning && (
          <TypeCard
            name="Panel Project Dashboard"
            icon={<FolderKanban className="h-5 w-5" />}
            tone="cooper-green"
            description="Everything on one panel project — its orders, tasks, BOMs and discussion, read-only, with links to each."
            to="/panels/projects"
            onClick={() => navigate("/panels/projects")}
          />
        )}
        {showPanelPlanning && (
          <TypeCard
            name="Panel Orders"
            icon={<LayoutDashboard className="h-5 w-5" />}
            tone="cooper-red"
            count={panelOrderCard.count}
            {...cardLoad(panelOrdersQ)}
            unit="open"
            segments={panelOrderCard.segments}
            to={panelOrdersUrl}
            onClick={() => navigate(panelOrdersUrl)}
          />
        )}
        {showPanelPlanning && (
          <TypeCard
            name="Panel Tasks"
            icon={<ListChecks className="h-5 w-5" />}
            tone="superior-blue"
            count={panelTaskCard.count}
            {...cardLoad(panelTasksQ)}
            unit="open"
            segments={panelTaskCard.segments}
            to={panelTasksUrl}
            onClick={() => navigate(panelTasksUrl)}
          />
        )}
        {/* Panel team only (BusinessIT#42). Blue like Panel Tasks: its numbers ARE those tasks. */}
        {panelTeam.canOpen && showPanelPlanning && (
          <TypeCard
            name="Panel Engineering Capacity"
            icon={<Gauge className="h-5 w-5" />}
            tone="superior-blue"
            description="Who on the panel team is overloaded, day by day — tasks' hours against capacity and time off."
            to="/panels/capacity"
            onClick={() => navigate("/panels/capacity")}
          />
        )}
        {/* BusinessIT#59 — panel Super Users during the limited demo, the panel team once
            PANEL_BOM_LIVE is on. Red like Panel Orders: a BOM belongs to an order. */}
        {panelTeam.canOpenBom && (
          <TypeCard
            name="Panel SAP BOM Builder"
            icon={<Package className="h-5 w-5" />}
            tone="cooper-red"
            description="Pick parts and kits from the panel parts list and copy SAP-ready BOM lines into SAP."
            to="/panels/bom-builder"
            onClick={() => navigate("/panels/bom-builder")}
          />
        )}
        <TypeCard
          name="QC Time Tracking"
          icon={<Timer className="h-5 w-5" />}
          tone="ajax-yellow"
          description="Hours QC spent on each panel — who did the work, when, and how long."
          to={"/panels/qc-time-tracking"}
          onClick={() => navigate("/panels/qc-time-tracking")}
        />
        <TypeCard
          name="Panel QC Issue Tracker"
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="cooper-green"
          description="Track panel and board defects from production through resolution."
          to={"/panels/qc-issues"}
          onClick={() => navigate("/panels/qc-issues")}
        />
        {/* "Coming soon" for everyone the Orders / Tasks / Capacity / Project
            Dashboard live test doesn't include. Capacity only for the team,
            who are the only ones it would ever show to. */}
        {panelPlanningSoon && (
          <>
            <PlaceholderCard name="Panel Project Dashboard" icon={<FolderKanban className="h-5 w-5" />} />
            <PlaceholderCard name="Panel Orders" icon={<LayoutDashboard className="h-5 w-5" />} />
            <PlaceholderCard name="Panel Tasks" icon={<ListChecks className="h-5 w-5" />} />
            {panelTeam.canOpen && (
              <PlaceholderCard name="Panel Engineering Capacity" icon={<Gauge className="h-5 w-5" />} />
            )}
          </>
        )}
        {/* "Coming soon" for everyone the BOM Builder's limited demo doesn't include. */}
        {!PANEL_BOM_LIVE && !panelTeam.bomResolving && !panelTeam.canOpenBom && (
          <PlaceholderCard name="Panel SAP BOM Builder" icon={<Package className="h-5 w-5" />} />
        )}
        <PlaceholderCard name="Project Folders" icon={<FolderOpen className="h-5 w-5" />} />
      </DeptSection>

      <DeptSection
        title="Operations"
        collapsed={collapsedSections.has("Operations")}
        onToggle={() => toggleSection("Operations")}
        notice={
          operationsDenied ? <NoAccessNotice team="Operations" site="Altronic_PMO" /> : undefined
        }
      >
        <TypeCard
          name="Operational Tasks"
          icon={<Cog className="h-5 w-5" />}
          tone="superior-blue"
          count={operationsTaskCard.count}
          {...cardLoad(operationsTasksQ)}
          unit="active"
          segments={operationsTaskCard.segments}
          to={operationsTasksUrl}
          onClick={() => navigate(operationsTasksUrl)}
        />
        <TypeCard
          name="Teradyne Log"
          icon={<CircuitBoard className="h-5 w-5" />}
          tone="cooper-red"
          description="Board test failures off the Teradyne / Spea stations — what failed, on which product, and who ran it."
          // No count, and no `segments` — an append-only log has no active/done
          // state, and the year's running total isn't what anyone comes here for.
          to={"/operations/teradyne"}
          onClick={() => navigate("/operations/teradyne")}
        />
        <TypeCard
          name="Maintenance"
          icon={<Hammer className="h-5 w-5" />}
          // ajax-yellow: the other two Operations cards are superior-blue and
          // cooper-red, and CLAUDE.md asks for a distinct tone per card within
          // a section. Yellow also reads as the right kind of caution here.
          tone="ajax-yellow"
          count={maintenanceCard.count}
          {...cardLoad(maintenanceTasksQ)}
          unit="open"
          description={
            maintenanceCard.overdue > 0
              ? `${maintenanceCard.overdue} overdue`
              : "Work orders, scheduled maintenance and the plant's asset register."
          }
          to={"/operations/maintenance/calendar"}
          onClick={() => navigate("/operations/maintenance/calendar")}
        />
        <TypeCard
          name="Conformal Coating Checks"
          icon={<Layers className="h-5 w-5" />}
          // cooper-green: the one tone the Operations section hadn't used.
          tone="cooper-green"
          description="Coating thickness at the start of each shift, in mm or inches, judged against the spec — out-of-spec boards are emailed."
          // No count, like the other logs.
          to={"/operations/coating-checks"}
          onClick={() => navigate("/operations/coating-checks")}
        />
        <ShopFloorCard onOpen={() => navigate("/operations/shop-floor")} />
        {/* MCNs — a real card once live (or for the pilot team), "Coming soon"
            for everyone else, so the pilot stays private. */}
        <McnCard onOpen={() => navigate("/operations/mcns")} />
        {/* Only people on Plant Map Roles see this card — no "Coming soon" for anyone else. */}
        <PlantMapCard onOpen={() => navigate("/operations/plant-map")} />
        <McnPlaceholder />
        <ShopFloorPlaceholder />
      </DeptSection>

      <DeptSection
        title="Harness"
        collapsed={collapsedSections.has("Harness")}
        onToggle={() => toggleSection("Harness")}
      >
        <TypeCard
          name="Harness Production Log"
          icon={<Cable className="h-5 w-5" />}
          tone="cooper-green"
          description="Every harness built — part, work order, quantity, rework, and who built and checked it."
          // No count: an append-only log has no open state.
          to={"/harness/production-log"}
          onClick={() => navigate("/harness/production-log")}
        />
        <TypeCard
          name="Crimp Height Checks"
          icon={<Ruler className="h-5 w-5" />}
          tone="superior-blue"
          description="Micrometer readings off the crimping area against each terminal's spec — out-of-spec crimps are emailed."
          // No count, like the production log.
          to={"/harness/crimp-checks"}
          onClick={() => navigate("/harness/crimp-checks")}
        />
        <TypeCard
          name="Pull Tests"
          icon={<Weight className="h-5 w-5" />}
          tone="ajax-yellow"
          description="Pulls on the Mark-10 tester, read straight off it over USB, against each terminal's minimum — failed pulls are emailed."
          // No count, like the other Harness logs.
          to={"/harness/pull-tests"}
          onClick={() => navigate("/harness/pull-tests")}
        />
      </DeptSection>

      <DeptSection
        title="Coils"
        collapsed={collapsedSections.has("Coils")}
        onToggle={() => toggleSection("Coils")}
      >
        <TypeCard
          name="Potting Sample Log"
          icon={<ClipboardList className="h-5 w-5" />}
          tone="cooper-red"
          description="Log potting sample weight and volume; out-of-limit samples email the PSR notification list."
          to={"/coils/potting-sample-log"}
          onClick={() => navigate("/coils/potting-sample-log")}
        />
        <TypeCard
          name="Coil Defect Log"
          icon={<FileText className="h-5 w-5" />}
          tone="superior-blue"
          description="Production failures, named defect counts, and Other-fault detail from the coil quality log."
          to={"/coils/defect-log"}
          onClick={() => navigate("/coils/defect-log")}
        />
      </DeptSection>

      <DeptSection
        title="Quality Control"
        collapsed={collapsedSections.has("Quality Control")}
        onToggle={() => toggleSection("Quality Control")}
      >
        <TypeCard
          name="Digital QC Defect Log"
          icon={<TestTubes className="h-5 w-5" />}
          tone="cooper-red"
          description="Product-family defect tracking with quick filtering and add-entry capture."
          to={"/digital-qc"}
          onClick={() => navigate("/digital-qc")}
        />
        <TypeCard
          name="Ignition QC Defect Log"
          icon={<TestTubes className="h-5 w-5" />}
          tone="cooper-red"
          description="Product-family defect tracking with quick filtering and add-entry capture."
          to={"/ignition-qc"}
          onClick={() => navigate("/ignition-qc")}
        />
        <TypeCard
          name="QC Forms"
          icon={<FileCheck className="h-5 w-5" />}
          tone="superior-blue"
          description="Digitized paper QC/test forms — start with QCFRM-012, the CPU-95 ignition module test sheet."
          to={"/qc-forms"}
          onClick={() => navigate("/qc-forms")}
        />
        <TypeCard
          name="Quality Fixture Log"
          icon={<Wrench className="h-5 w-5" />}
          tone="cooper-green"
          description="Every custom QC fixture, tester and gauge (QF numbers) — where it is, what it tests, photos."
          to={"/quality/fixtures"}
          onClick={() => navigate("/quality/fixtures")}
        />
      </DeptSection>

      <DeptSection
        title="Supply Chain"
        collapsed={collapsedSections.has("Supply Chain")}
        onToggle={() => toggleSection("Supply Chain")}
      >
        <TypeCard
          name="Gray Market Requests"
          icon={<PackageSearch className="h-5 w-5" />}
          tone="ajax-yellow"
          description="Parts bought outside normal distribution — request, purchasing, test, inspection and sign-off."
          to={"/supply-chain/gray-market-requests"}
          onClick={() => navigate("/supply-chain/gray-market-requests")}
        />
        <TypeCard
          name="Suppliers"
          icon={<Building2 className="h-5 w-5" />}
          tone="cooper-green"
          description="The SRM tool — every supplier, their contacts and their open issues in one place."
          to={"/supply-chain/suppliers"}
          onClick={() => navigate("/supply-chain/suppliers")}
        />
        {/* Shares cooper-green with Suppliers on purpose — it's part of the
            SRM tool, and the section's other cards already use the other
            three tones. Its own card so nobody has to go through Suppliers
            to reach it (Tim, 2026-11-24). */}
        <TypeCard
          name="Cold Call Log"
          icon={<PhoneCall className="h-5 w-5" />}
          tone="cooper-green"
          description="Suppliers we don't do business with yet — somewhere to look when a new source is needed."
          to={"/supply-chain/cold-call-log"}
          onClick={() => navigate("/supply-chain/cold-call-log")}
        />
        <TypeCard
          name="Cost Impact Notices"
          icon={<DollarSign className="h-5 w-5" />}
          tone="cooper-red"
          description="A purchased part's cost changed — original, new, the delta, and how soon it bites."
          to={"/supply-chain/cost-impact-notices"}
          onClick={() => navigate("/supply-chain/cost-impact-notices")}
        />
        <TypeCard
          name="FAITs"
          icon={<ClipboardCheck className="h-5 w-5" />}
          tone="superior-blue"
          count={faitCard.count}
          {...cardLoad(faitsQ)}
          unit="open"
          segments={faitCard.segments}
          to={faitsUrl}
          onClick={() => navigate(faitsUrl)}
        />
        {/* Shares superior-blue with FAITs on purpose. The section's four
            cards already use all four brand tones, so a fifth must repeat
            one — and these two are the pair worth pairing: both are quality
            dispositions on inspected material, FAIT at the gate and MRB when
            something fails. Repeating Cost Impact's red would instead blunt
            "red means a cost change". */}
        <TypeCard
          name="MRB"
          icon={<ClipboardX className="h-5 w-5" />}
          tone="superior-blue"
          count={mrbCard.count}
          {...cardLoad(mrbQ)}
          unit="need a disposition"
          to={"/supply-chain/mrb"}
          onClick={() => navigate("/supply-chain/mrb")}
        />
        {/* Shares cooper-green with Suppliers on purpose. Six cards over
            four tones means a repeat, and these two are the pair worth
            pairing: both are about what our SUPPLIERS do — the SRM tool is
            who supplies us, an SCN is what they tell us is going obsolete
            or being phased out. Red would blunt "red means a cost change",
            and blue already carries the FAIT/MRB inspection pair. */}
        <TypeCard
          name="SCNs"
          icon={<Megaphone className="h-5 w-5" />}
          tone="cooper-green"
          count={scnCard.count}
          {...cardLoad(scnsQ)}
          unit="open"
          to={"/supply-chain/scns"}
          onClick={() => navigate("/supply-chain/scns")}
        />
        {/* Supply Chain Files (BusinessIT#36) — a shared folder, so a description
            rather than a count. Blue repeats FAIT/MRB's tone; every section
            with more than four live cards has to repeat one. */}
        <TypeCard
          name="Supply Chain Files"
          icon={<FolderOpen className="h-5 w-5" />}
          tone="superior-blue"
          description="The team's shared folder — browse, add, edit and organise files."
          to={"/supply-chain/files"}
          onClick={() => navigate("/supply-chain/files")}
        />
        {/* Insourcing Quotes sits under Supply Chain on the Dashboard for now
            (Ray, 2026-10-09) — its routes stay /sales/quotes. */}
        <InsourcingQuotesCard onOpen={() => navigate("/sales/quotes")} />
      </DeptSection>

      <DeptSection
        title="Customer Service / Sales"
        collapsed={collapsedSections.has("Customer Service / Sales")}
        onToggle={() => toggleSection("Customer Service / Sales")}
      >
        <TypeCard
          name="Open Orders Report"
          icon={<FileSpreadsheet className="h-5 w-5" />}
          tone="superior-blue"
          description="The weekly open orders dashboard, and each customer's own workbook to send on."
          to={"/sales/open-orders"}
          onClick={() => navigate("/sales/open-orders")}
        />
        <TypeCard
          name="Visit Reports"
          icon={<MapPin className="h-5 w-5" />}
          tone="cooper-red"
          description="Customer visits filed by the regional managers — who they saw, why, and what needs doing next."
          to={"/sales/visit-reports"}
          onClick={() => navigate("/sales/visit-reports")}
        />
        <TypeCard
          name="Customers"
          icon={<Users className="h-5 w-5" />}
          tone="superior-blue"
          description="The CRM tool — a customer, their contacts, special pricing and capacity notes."
          to={"/sales/customers"}
          onClick={() => navigate("/sales/customers")}
        />
        {/* Sales Documentation (BusinessIT#24) — a shared folder, so a
            description rather than a count. Green is the one tone this
            section hadn't used. */}
        <TypeCard
          name="Sales Documentation"
          icon={<FolderOpen className="h-5 w-5" />}
          tone="cooper-green"
          description="Altronic's documentation folder — browse, add, edit and organise files."
          to={"/sales/documentation"}
          onClick={() => navigate("/sales/documentation")}
        />
        {/* Application Photos (BusinessIT#48) — a shared photo folder, so a
            description rather than a count. All four tones are taken here;
            green pairs it with Sales Documentation, the other Sales folder. */}
        <TypeCard
          name="Application Photos"
          icon={<Camera className="h-5 w-5" />}
          tone="cooper-green"
          description="The Sales photo storehouse — browse and organise pictures, or take one on a phone or iPad."
          to={"/sales/application-photos"}
          onClick={() => navigate("/sales/application-photos")}
        />
        {/* Pricing — only for someone on the Pricing Roles list (live 2026-11-23). */}
        <SalesPricingCard onOpen={() => navigate("/sales/pricing")} />
        <PlaceholderCard name="Customer Feedback" icon={<MessageSquare className="h-5 w-5" />} />
      </DeptSection>

      <HumanResourcesSection
        collapsed={collapsedSections.has("Human Resources")}
        onToggle={() => toggleSection("Human Resources")}
        navigate={navigate}
      />

      <p className="text-center text-xs text-fg-muted">
        Cards marked <span className="font-semibold">Coming soon</span> are
        placeholders — their SharePoint lists aren't wired up yet. Each will
        light up with live counts as its department comes online.
      </p>
    </div>
  );
}

/**
 * A department band: a titled divider line across the page + a card grid.
 * The whole header row (title + line + chevron) is a toggle — clicking it
 * collapses the section down to just its heading. Collapse state is owned by
 * the parent (rather than local state) so "Collapse all / Expand all" can
 * drive every section at once.
 */
function DeptSection({
  title,
  collapsed = false,
  onToggle,
  notice,
  children,
}: {
  /** One of `DASHBOARD_DEPARTMENTS` — also what admin-managed Quick Links are tagged with. */
  title: DashboardDepartment;
  collapsed?: boolean;
  onToggle?: () => void;
  /** Full-width note rendered between the heading and the cards (e.g. a no-access explainer). */
  notice?: React.ReactNode;
  children: React.ReactNode;
}) {
  // Quick Links render ABOVE the notice and the cards — an admin-picked
  // shortcut row, not something scoped to whatever's wrong with this
  // department's data load. Renders nothing when this department has none
  // configured (QuickLinksRow's own call).
  const { data: quickLinks = [] } = useQuickLinksFor(title);

  return (
    <section className="flex flex-col gap-3">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={!collapsed}
        className="group flex w-full items-center gap-3 text-left"
      >
        <h2 className="font-display text-base font-semibold uppercase tracking-wider text-fg transition-colors group-hover:text-accent">
          {title}
        </h2>
        <div className="h-px flex-1 bg-border" />
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-fg-muted transition-transform group-hover:text-fg",
            collapsed && "-rotate-90",
          )}
        />
      </button>
      {!collapsed && (
        <>
          <QuickLinksRow links={quickLinks} />
          {notice}
          {/* data-testid scopes the "no live card follows a placeholder" test to
              just the card grid — without it, a QuickLinksRow button sharing
              this <section> could be mistaken for a dashboard card. */}
          <div
            data-testid="dept-cards"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
          >
            {children}
          </div>
        </>
      )}
    </section>
  );
}

/**
 * Friendly per-department notice for users who don't have SharePoint
 * permission on that team's site (Graph 403). Deliberately calm — this is a
 * normal onboarding state, not an app failure, and the rest of ARC works.
 */
function NoAccessNotice({ team, site }: { team: string; site: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface px-4 py-3 text-sm">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" />
      <div className="min-w-0">
        <span className="font-medium text-fg">
          You don't have access to the {team} team's SharePoint site yet
        </span>{" "}
        <span className="text-fg-muted">
          — so these counts can't load. Everything else in ARC still works normally. To see{" "}
          {team} data, ask an admin to share the{" "}
          <span className="font-mono text-xs">{site}</span> site with you.
        </span>
      </div>
    </div>
  );
}

function ScopeToggle({
  value,
  onChange,
  className,
}: {
  value: Scope;
  onChange: (s: Scope) => void;
  className?: string;
}) {
  const opts: { value: Scope; label: string }[] = [
    { value: "mine", label: "Mine" },
    { value: "company", label: "Company" },
  ];
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border border-border bg-surface-2 p-0.5 text-sm",
        className,
      )}
    >
      {opts.map((o) => (
        <button
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={cn(
            "rounded-xs px-3 py-1 font-medium transition-colors",
            value === o.value ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// Map a brand tone to the icon-chip + accent classes. Kept explicit (rather
// than interpolated) so Tailwind's JIT sees every class literally.
const TONE: Record<string, { chip: string; text: string }> = {
  "superior-blue": { chip: "bg-superior-blue/10", text: "text-superior-blue" },
  "cooper-red": { chip: "bg-cooper-red/10", text: "text-cooper-red" },
  "cooper-green": { chip: "bg-cooper-green/10", text: "text-cooper-green" },
  "ajax-yellow": { chip: "bg-ajax-yellow/15", text: "text-ajax-yellow" },
};

function TypeCard({
  name,
  icon,
  tone,
  count,
  unit,
  description,
  segments,
  loading = false,
  refreshing = false,
  to,
  onClick,
}: {
  name: string;
  icon: React.ReactNode;
  tone: keyof typeof TONE | string;
  /** Headline number. Omit and pass `description` instead for reference data. */
  count?: number;
  unit?: string;
  /**
   * Shown instead of a count. For cards where a single number would be
   * arbitrary or misleading — a register of drawings has no meaningful "active"
   * figure, and a count across four differently-shaped lists says nothing.
   */
  description?: string;
  segments?: Segment[];
  /** Its list hasn't arrived yet — "Loading…", and not clickable. See `cardLoad`. */
  loading?: boolean;
  /** A background refetch over data already shown — stays clickable, shows "Updating". */
  refreshing?: boolean;
  /**
   * The route this card opens. Also how the card knows whether the user can
   * get in at all — a card whose SharePoint list has already been refused
   * renders locked instead of sending somebody to a screen that can only
   * tell them no. Kept as one prop rather than a separate `appKey` so the
   * destination and the access check can never disagree.
   */
  to: string;
  onClick: () => void;
}) {
  const t = TONE[tone] ?? TONE["superior-blue"];
  const denials = useAccessDenials();
  const state = pathAccessState(to, denials);

  if (state !== "ok") {
    return (
      <div
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface/60 p-4 opacity-70 sm:p-5"
        aria-disabled="true"
        title={
          state === "no-access"
            ? `${name} — you don't have SharePoint access to this list`
            : `${name} — ARC couldn't read this app's data`
        }
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-md", t.chip, t.text)}>
              {icon}
            </span>
            <span className="font-display text-sm font-semibold text-fg">{name}</span>
          </div>
          <Lock className="h-4 w-4 text-fg-muted" />
        </div>
        <p className="text-sm leading-snug text-fg-muted">
          {state === "no-access"
            ? "No access — ask an admin for access to this SharePoint list."
            : "Unavailable — ARC couldn't read this app's data. Open it for the details."}
        </p>
      </div>
    );
  }

  // Its list is still on the way. Disabled rather than clickable-with-a-0:
  // a number nobody has checked is worse than no number. aria-disabled on a
  // div, not a disabled <button>, so the reason stays readable and hoverable.
  if (loading) {
    return (
      <div
        className="flex flex-col gap-3 rounded-lg border border-border bg-surface/60 p-4 sm:p-5"
        aria-disabled="true"
        aria-busy="true"
        title={`${name} — loading from SharePoint`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 opacity-70">
            <span className={cn("flex h-9 w-9 items-center justify-center rounded-md", t.chip, t.text)}>
              {icon}
            </span>
            <span className="font-display text-sm font-semibold text-fg">{name}</span>
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-fg-muted">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading…
        </div>
        {segments && <div className="h-2 w-full animate-pulse rounded-full bg-surface-2" />}
      </div>
    );
  }

  return (
    <button
      onClick={onClick}
      aria-busy={refreshing || undefined}
      className="group flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 text-left transition-all hover:border-fg-muted hover:shadow-md sm:p-5"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={cn("flex h-9 w-9 items-center justify-center rounded-md", t.chip, t.text)}>
            {icon}
          </span>
          <span className="font-display text-sm font-semibold text-fg">{name}</span>
        </div>
        <span className="flex items-center gap-2">
          {refreshing && (
            <span
              className="inline-flex items-center gap-1 text-[11px] text-fg-muted"
              title="Updating from SharePoint"
            >
              <Loader2 className="h-3 w-3 animate-spin" />
              Updating
            </span>
          )}
          <ArrowRight className="h-4 w-4 text-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
        </span>
      </div>

      {description !== undefined ? (
        <p className="text-sm leading-snug text-fg-muted">{description}</p>
      ) : (
        <div className="flex items-baseline gap-1.5">
          <span className="font-display text-4xl font-bold tabular-nums text-fg">{count}</span>
          <span className="text-xs font-medium uppercase tracking-wider text-fg-muted">{unit}</span>
        </div>
      )}

      {segments && <MiniBar segments={segments} />}
    </button>
  );
}

function MiniBar({ segments }: { segments: Segment[] }) {
  const nonZero = segments.filter((s) => s.count > 0);
  const total = nonZero.reduce((sum, s) => sum + s.count, 0);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-2 w-full overflow-hidden rounded-full bg-surface-2">
        {total === 0
          ? null
          : nonZero.map((s) => (
              <div
                key={s.label}
                className={s.color}
                style={{ width: `${(s.count / total) * 100}%` }}
                title={`${s.label}: ${s.count}`}
              />
            ))}
      </div>
      {total === 0 ? (
        <span className="text-[11px] text-fg-muted">Nothing active right now.</span>
      ) : (
        <div className="flex flex-wrap gap-x-3 gap-y-1">
          {nonZero.map((s) => (
            <span key={s.label} className="inline-flex items-center gap-1 text-[11px] text-fg-muted">
              <span className={cn("h-2 w-2 shrink-0 rounded-full", s.color)} />
              {s.label} <span className="font-semibold tabular-nums text-fg">{s.count}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Insourcing Quotes — shown ONLY to someone holding a quote role. No role, no
 * card: the tool shows cost and margin, so it isn't advertised company-wide.
 * The quotes list is read only once the card is actually rendered, so a
 * reader without a role never fetches it.
 */
function InsourcingQuotesCard({ onOpen }: { onOpen: () => void }) {
  const { rights } = useMyQuoteAccess();
  if (!rights.canAccess) return null;
  return <InsourcingQuotesCardBody onOpen={onOpen} />;
}

function InsourcingQuotesCardBody({ onOpen }: { onOpen: () => void }) {
  const quotesQ = useQuotes();
  const { data: quotes = [] } = quotesQ;
  // Open = the LATEST rev of each quote that has no outcome yet (Won / Lost /
  // Expired) — Sent, any "Waiting on…" status, or none. An R1 that was
  // superseded by an R2 is history, not work.
  const open = useMemo(
    () => latestRevisions(quotes).filter((q) => !QUOTE_OUTCOME_STATUSES.includes(q.status)).length,
    [quotes],
  );
  // ajax-yellow: in Supply Chain, where the card lives for now, green
  // (Suppliers, SCNs), blue (FAITs, MRB) and red (Cost Impact) are already
  // taken twice or carry a meaning; yellow is the least used (Gray Market).
  return (
    <TypeCard
      name="Insourcing Quotes"
      icon={<Receipt className="h-5 w-5" />}
      tone="ajax-yellow"
      count={open}
      unit="open"
      {...cardLoad(quotesQ)}
      to={"/sales/quotes"}
      onClick={onOpen}
    />
  );
}

/**
 * Pricing — shown ONLY to someone the Pricing Roles list lets in. The requests list is read only once the card renders.
 */
function SalesPricingCard({ onOpen }: { onOpen: () => void }) {
  const { rights } = useMyPricingAccess();
  if (!rights.canOpen) return null;
  // "Pricing", with NO count (Ray, 2026-10-15) — a description card, like
  // Customers and Visit Reports, so the Dashboard reads no pricing list.
  // ajax-yellow: the one tone this section hadn't used.
  return (
    <TypeCard
      name="Pricing"
      icon={<Calculator className="h-5 w-5" />}
      tone="ajax-yellow"
      description="Price parts and new products from cost and margin, and build customer quotes."
      to={rights.canAccess ? "/sales/pricing" : "/sales/pricing/new-products"}
      onClick={onOpen}
    />
  );
}

/**
 * Manufacturing Change Notices — shown to whoever can open the section (the
 * pilot team, approvers, MCN admins and ARC admins until it goes live). A
 * description card, no count: the Dashboard reads no MCN list.
 *
 * superior-blue is repeated on purpose: the Operations section's four cards
 * already use all four tones, and blue pairs MCNs with Operational Tasks —
 * an MCN often starts as a task.
 */
function McnCard({ onOpen }: { onOpen: () => void }) {
  const { rights } = useMyMcnAccess();
  if (!MCNS_CONFIGURED || !rights.canOpen) return null;
  return (
    <TypeCard
      name="MCNs"
      icon={<Factory className="h-5 w-5" />}
      tone="superior-blue"
      description="Manufacturing Change Notices — process and equipment changes, approved and distributed."
      to={"/operations/mcns"}
      onClick={onOpen}
    />
  );
}

/**
 * Human Resources (Tim, 2026-11-17) — the whole section is HIDDEN from anyone
 * without an HR role, and each card from anyone without that app's tag. Not
 * "Coming soon": what HR runs isn't advertised. Description cards, no counts —
 * the Dashboard reads no HR list.
 */
function HumanResourcesSection({
  collapsed,
  onToggle,
  navigate,
}: {
  collapsed: boolean;
  onToggle: () => void;
  navigate: (to: string) => void;
}) {
  const access = useMyHrAccess();
  if (!canSeeHr(access)) return null;
  return (
    <DeptSection title="Human Resources" collapsed={collapsed} onToggle={onToggle}>
      {access.rights.canNewHire && (
        <TypeCard
          name="New Hires"
          icon={<UserPlus className="h-5 w-5" />}
          tone="cooper-green"
          description="Kick off SAP and the IT ticket for somebody starting, and see when they're ready."
          to={"/hr/new-hires"}
          onClick={() => navigate("/hr/new-hires")}
        />
      )}
      {access.rights.canManage && (
        <TypeCard
          name="HR Access"
          icon={<ShieldCheck className="h-5 w-5" />}
          tone="superior-blue"
          description="Who can see each HR app, and who is emailed about new hires."
          to={"/hr/access"}
          onClick={() => navigate("/hr/access")}
        />
      )}
    </DeptSection>
  );
}

/**
 * Shop Floor Management — ARC admins during the pilot, everyone once
 * SHOP_FLOOR_LIVE. No count: it would mean reading ~11,000 SAP operations on
 * every Dashboard load; the overview carries the numbers.
 *
 * cooper-green, shared with Conformal Coating: every tone is taken in this
 * section, and green is the board's own "running" colour.
 */
function ShopFloorCard({ onOpen }: { onOpen: () => void }) {
  const access = useShopFloorAccess();
  if (!access.canOpen) return null;
  return (
    <TypeCard
      name="Shop Floor Management"
      icon={<Warehouse className="h-5 w-5" />}
      tone="cooper-green"
      description="Every work center's open SAP operations: what's running, what's next, what's late and what's waiting on parts."
      to={"/operations/shop-floor"}
      onClick={onOpen}
    />
  );
}

/** "Shop Floor Management — Coming soon" during the pilot, for everyone but ARC admins. Sorted last. */
function ShopFloorPlaceholder() {
  const access = useShopFloorAccess();
  if (access.resolving || access.canOpen) return null;
  return <PlaceholderCard name="Shop Floor Management" icon={<Warehouse className="h-5 w-5" />} />;
}

/** "MCNs — Coming soon" for everyone the pilot doesn't include. Sorted last. */
function McnPlaceholder() {
  const { rights, resolving } = useMyMcnAccess();
  if (resolving || (MCNS_CONFIGURED && rights.canOpen)) return null;
  return <PlaceholderCard name="MCNs" icon={<Factory className="h-5 w-5" />} />;
}

/**
 * Plant Map — shown to whoever can open it (people on Plant Map Roles and ARC
 * admins until it goes live). A description card, no count: the Dashboard
 * reads no layout.
 *
 * ajax-yellow is repeated on purpose: the Operations section already uses all
 * four tones, and yellow pairs the map with Maintenance — the asset register
 * whose machines it will show.
 */
function PlantMapCard({ onOpen }: { onOpen: () => void }) {
  const { rights } = useMyPlantMapAccess();
  if (!PLANT_MAP_CONFIGURED || !rights.canOpen) return null;
  return (
    <TypeCard
      name="Plant Map"
      icon={<MapIcon className="h-5 w-5" />}
      tone="ajax-yellow"
      description="The plant's layouts drawn to scale — every machine, bench and rack where it stands."
      to={"/operations/plant-map"}
      onClick={onOpen}
    />
  );
}

function PlaceholderCard({ name, icon }: { name: string; icon: React.ReactNode }) {
  return (
    <div
      className="flex flex-col gap-3 rounded-lg border border-dashed border-border bg-surface/60 p-4 opacity-80 sm:p-5"
      aria-disabled="true"
      title={`${name} — coming soon`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-md bg-surface-2 text-fg-muted">
            {icon}
          </span>
          <span className="font-display text-sm font-semibold text-fg-muted">{name}</span>
        </div>
        <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
          Coming soon
        </span>
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="font-display text-4xl font-bold tabular-nums text-fg-muted">—</span>
      </div>
      <div className="h-2 w-full rounded-full bg-surface-2" />
    </div>
  );
}

function greet(name: string): string {
  if (!name) return "Welcome back";
  const first = name.split(" ")[0];
  const hr = new Date().getHours();
  const slot = hr < 12 ? "Good morning" : hr < 18 ? "Good afternoon" : "Good evening";
  return `${slot}, ${first}`;
}

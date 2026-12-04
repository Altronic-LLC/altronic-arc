import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useIsFetching, useQueryClient } from "@tanstack/react-query";
import {
  Camera,
  BadgeCheck,
  Building2,
  Calculator,
  CalendarClock,
  CalendarDays,
  ChevronDown,
  Cable,
  Ruler,
  Weight,
  Factory,
  Warehouse,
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
  Hammer,
  HardHat,
  LayoutDashboard,
  LayoutGrid,
  Layers,
  Library,
  Lightbulb,
  List,
  ListChecks,
  Lock,
  MapPin,
  Megaphone,
  MessageSquare,
  Moon,
  Receipt,
  PackageSearch,
  PhoneCall,
  RefreshCw,
  Shield,
  Sun,
  TestTubes,
  Timer,
  Users,
  CalendarOff,
  Package,
  Gauge,
  ShieldCheck,
  UserPlus,
  Map as MapIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { pathAccessState } from "@/api/appAccess";
import { useAccessDenials } from "@/hooks/useListAccess";
import { useMyQuoteAccess } from "@/hooks/useQuoteRoles";
import { useMyPricingAccess } from "@/hooks/usePricingRoles";
import { useMyMcnAccess } from "@/hooks/useMcnRoles";
import { canSeeHr, useMyHrAccess } from "@/hooks/useHrRoles";
import { useMyPlantMapAccess } from "@/hooks/usePlantMapRoles";
import { useShopFloorAccess } from "@/hooks/useShopFloorSettings";
import { usePanelTeamAccess } from "@/hooks/usePanelRoles";
import { useTheme } from "@/hooks/useTheme";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useKanbanAvailable } from "@/hooks/useIsPhone";
import { useAgendaAttentionCount } from "@/hooks/useAgenda";
import { filterSearch } from "@/hooks/useFilters";
import { eirFilterSearch } from "@/hooks/useEirFilters";
import { rememberView } from "@/hooks/useRememberedView";
import { visitReportFilterSearch } from "@/hooks/useVisitReportFilters";
import { MCNS_CONFIGURED, PANEL_BOM_LIVE, PANEL_PLANNING_LIVE, PLANT_MAP_CONFIGURED, USE_MOCK } from "@/api/config";
import { Brandmark } from "@/components/brand/Brandmark";
import { Wordmark } from "@/components/brand/Wordmark";
import { UserMenu } from "@/components/UserMenu";
import { OpenItemsBar } from "@/components/OpenItemsBar";
import { NotifyAppManagerButton } from "@/components/NotifyAppManagerButton";

// =============================================================================
// Top-level nav structure:
//   Dashboard | Departments ▼ | (Admin)
//
// The Departments dropdown mirrors the dashboard's department sections one-to-
// one (same groups, order, card names + icons). Engineering has the wired
// views (Engineering Tasks, EIRs, Test Sheets); everything else is a "Soon"
// placeholder until its SharePoint list exists. When the user is in the task
// context, List and Kanban appear as task views.
//
// Keep this in sync with the cards in src/views/DashboardView.tsx.
// =============================================================================

interface DepartmentItem {
  to?: string;
  label: string;
  icon: React.ReactNode;
  matchesPath: (pathname: string) => boolean;
  disabled?: boolean;
  /**
   * Shown ONLY to someone holding a quote role (or who can manage the roles
   * list). No role means the entry doesn't appear at all — Insourcing Quotes
   * shows cost and margin, so it isn't advertised to the whole company.
   * Navigation only; every quote screen and write asks its own gate.
   */
  requiresQuoteAccess?: boolean;
  /**
   * Sales Pricing: `"with"` is shown only to someone with pricing access (the
   * preview switch AND a pricing role); `"without"` only to everyone else —
   * the old "Coming soon" row, so the review stays private.
   */
  /** Shown only to someone with a Pricing role. */
  pricingAccess?: "with";
  /**
   * MCNs: `"with"` shown only to someone who can open them (everyone once
   * live; the pilot team, approvers and admins until then); `"without"` —
   * the "Coming soon" row — to everyone else.
   */
  mcnAccess?: "with" | "without";
  /**
   * Plant Map: `"with"` shown only to someone who can open it (everyone once
   * live; people on Plant Map Roles and ARC admins until then); `"without"` —
   * the "Coming soon" row — to everyone else.
   */
  plantMapAccess?: "with";
  /**
   * Shop Floor Management: `"with"` shown to whoever can open the overview
   * (ARC admins during the pilot, everyone once SHOP_FLOOR_LIVE); `"without"`
   * — the "Coming soon" row — to everyone else.
   */
  shopFloorAccess?: "with" | "without";
  /**
   * Panel SAP BOM Builder (BusinessIT#59): `"with"` shown to whoever can open
   * it (panel Super Users during the limited demo, the panel team once live);
   * `"without"` — the "Coming soon" row — to everyone else, during the demo
   * only. After go-live the builder is simply hidden from non-team people,
   * like Capacity.
   */
  panelBomAccess?: "with" | "without";
  /** Panel planning tools (BusinessIT#42): shown only to the panel team and ARC admins. */
  requiresPanelTeam?: boolean;
  /**
   * Human Resources: shown only to someone holding that app's HR Roles tag
   * (`manage` = HR admins and ARC admins). Hidden, never "Soon" — what HR
   * runs isn't advertised. Navigation only; each screen asks its own gate.
   */
  hrApp?: "newHire" | "manage";
  /**
   * Panel Orders / Tasks / Capacity / Project Dashboard during their live
   * test (PANEL_PLANNING_LIVE off, Tim 2026-11-19), the BOM Builder way:
   * `"with"` is the real row, for panel Super Users (everyone once live);
   * `"without"` is its "Coming soon" row for everyone else while testing.
   */
  panelPreview?: "with" | "without";
}

interface DepartmentGroup {
  name: string;
  items: DepartmentItem[];
}

const soon = (label: string, icon: React.ReactNode): DepartmentItem => ({
  label,
  icon,
  matchesPath: () => false,
  disabled: true,
});

const DEPARTMENTS: DepartmentGroup[] = [
  {
    name: "Engineering",
    items: [
      {
        to: "/list",
        label: "Engineering Tasks",
        icon: <List className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/list") || p.startsWith("/kanban") || p.startsWith("/task/"),
      },
      {
        to: "/eirs",
        label: "EIRs",
        icon: <FileText className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/eirs") || p.startsWith("/eir/"),
      },
      {
        to: "/test-sheets",
        label: "Test Sheets",
        icon: <ClipboardList className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/test-sheets") || p.startsWith("/test-sheet/"),
      },
      {
        to: "/project-folders",
        label: "Project Folders",
        icon: <FolderOpen className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/project-folders"),
      },
      {
        to: "/build-requests",
        label: "Build Requests",
        icon: <HardHat className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/build-request"),
      },
      {
        to: "/drawing-logs",
        label: "Drawing File Logs",
        icon: <FileStack className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/drawing-logs"),
      },
      {
        to: "/csa-listings",
        label: "CSA Listings",
        icon: <BadgeCheck className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/csa-listings"),
      },
      {
        to: "/engineering/parts",
        label: "Parts List",
        icon: <Cpu className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/engineering/parts"),
      },
      {
        to: "/engineering/where-am-i",
        label: "Where Am I?",
        icon: <CalendarDays className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/engineering/where-am-i"),
      },
      {
        to: "/engineering/ecns",
        label: "ECNs",
        icon: <FileDiff className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/engineering/ecn"),
      },
    ],
  },
  {
    name: "Panels",
    items: [
      {
        to: "/panels/projects",
        label: "Panel Project Dashboard",
        icon: <FolderKanban className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/projects"),
        panelPreview: "with",
      },
      { ...soon("Panel Project Dashboard", <FolderKanban className="h-4 w-4" />), panelPreview: "without" },
      {
        to: "/panels/orders",
        label: "Panel Orders",
        icon: <LayoutDashboard className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/order"),
        panelPreview: "with",
      },
      { ...soon("Panel Orders", <LayoutDashboard className="h-4 w-4" />), panelPreview: "without" },
      {
        to: "/panels/tasks",
        label: "Panel Tasks",
        icon: <ListChecks className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/task"),
        panelPreview: "with",
      },
      { ...soon("Panel Tasks", <ListChecks className="h-4 w-4" />), panelPreview: "without" },
      {
        to: "/panels/capacity",
        label: "Panel Engineering Capacity",
        icon: <Gauge className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/capacity"),
        requiresPanelTeam: true,
        panelPreview: "with",
      },
      {
        ...soon("Panel Engineering Capacity", <Gauge className="h-4 w-4" />),
        requiresPanelTeam: true,
        panelPreview: "without",
      },
      {
        to: "/panels/time-off",
        label: "Panel Time Off",
        icon: <CalendarOff className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/time-off"),
        requiresPanelTeam: true,
      },
      {
        to: "/panels/bom-builder",
        label: "Panel SAP BOM Builder",
        icon: <Package className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/bom"),
        panelBomAccess: "with",
      },
      { ...soon("Panel SAP BOM Builder", <Package className="h-4 w-4" />), panelBomAccess: "without" },
      {
        to: "/panels/qc-time-tracking",
        label: "QC Time Tracking",
        icon: <Timer className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/qc-time-tracking"),
      },
      {
        to: "/panels/qc-issues",
        label: "Panel QC Issue Tracker",
        icon: <ClipboardCheck className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/panels/qc-issues"),
      },
      soon("Project Folders", <FolderOpen className="h-4 w-4" />),
    ],
  },
  {
    name: "Operations",
    items: [
      {
        to: "/operations/tasks",
        label: "Operational Tasks",
        icon: <Cog className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/task"),
      },
      {
        to: "/operations/shop-floor",
        label: "Shop Floor Management",
        icon: <Warehouse className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/shop-floor"),
        shopFloorAccess: "with",
      },
      { ...soon("Shop Floor Management", <Warehouse className="h-4 w-4" />), shopFloorAccess: "without" },
      {
        to: "/operations/teradyne",
        label: "Teradyne Log",
        icon: <CircuitBoard className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/teradyne"),
      },
      {
        to: "/operations/mcns",
        label: "MCNs",
        icon: <Factory className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/mcns"),
        mcnAccess: "with",
      },
      { ...soon("MCNs", <Factory className="h-4 w-4" />), mcnAccess: "without" },
      {
        to: "/operations/plant-map",
        label: "Plant Map",
        icon: <MapIcon className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/plant-map"),
        // Only for people on Plant Map Roles — no "Coming soon" row for anyone else.
        plantMapAccess: "with",
      },
      {
        to: "/operations/coating-checks",
        label: "Conformal Coating Checks",
        icon: <Layers className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/coating-checks") || p.startsWith("/operations/alert-recipients"),
      },
      // CMMS. Four entries rather than one, because these are four different
      // jobs: raise/track a work order, see what's due, manage the recurring
      // rules, and look at the numbers. `matchesPath` is exact-ish per entry —
      // a bare startsWith("/operations/maintenance") on the first would light
      // up all four at once.
      {
        to: "/operations/maintenance/calendar",
        label: "Maintenance Calendar",
        icon: <CalendarDays className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/maintenance/calendar"),
      },
      {
        to: "/operations/maintenance",
        label: "Work Orders",
        icon: <Hammer className="h-4 w-4" />,
        // Also owns the board, the asset page and the work-order detail route
        // (which is /operations/maintenance-task/:id, not a child path).
        matchesPath: (p) =>
          p === "/operations/maintenance" ||
          p.startsWith("/operations/maintenance/board") ||
          p.startsWith("/operations/maintenance/asset") ||
          p.startsWith("/operations/maintenance-task"),
      },
      {
        to: "/operations/maintenance/schedules",
        label: "Maintenance Schedules",
        icon: <ListChecks className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/maintenance/schedules"),
      },
      {
        to: "/operations/maintenance/dashboard",
        label: "Maintenance Dashboard",
        icon: <LayoutDashboard className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/operations/maintenance/dashboard"),
      },
    ],
  },
  {
    // Its own department since 2026-10-27 (Tim) — the harness floor's logs
    // moved out of Operations. Same PMO site, own menu group and Dashboard section.
    name: "Harness",
    items: [
      {
        to: "/harness/production-log",
        label: "Harness Production Log",
        icon: <Cable className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/harness/production-log"),
      },
      {
        to: "/harness/crimp-checks",
        label: "Crimp Height Checks",
        icon: <Ruler className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/harness/crimp-checks"),
      },
      {
        to: "/harness/pull-tests",
        label: "Pull Tests",
        icon: <Weight className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/harness/pull-tests"),
      },
    ],
  },
  {
    name: "Coils",
    items: [
      {
        to: "/coils/defect-log",
        label: "Coil Defect Log",
        icon: <FileText className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/coils/defect-log"),
      },
      {
        to: "/coils/potting-sample-log",
        label: "Potting Sample Log",
        icon: <ClipboardList className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/coils/potting-sample-log"),
      },
    ],
  },
  {
    name: "Quality Control",
    items: [
      {
        to: "/digital-qc",
        label: "Digital QC Defect Log",
        icon: <TestTubes className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/digital-qc"),
      },
      {
        to: "/ignition-qc",
        label: "Ignition QC Defect Log",
        icon: <TestTubes className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/ignition-qc"),
      },
      {
        to: "/qc-forms",
        label: "QC Forms",
        icon: <FileCheck className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/qc-forms"),
      },
      {
        to: "/quality/fixtures",
        label: "Quality Fixture Log",
        icon: <Wrench className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/quality/fixtures"),
      },
    ],
  },
  {
    name: "Supply Chain",
    items: [
      {
        to: "/supply-chain/gray-market-requests",
        label: "Gray Market Requests",
        icon: <PackageSearch className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/supply-chain/gray-market-request"),
      },
      {
        to: "/supply-chain/suppliers",
        label: "Suppliers",
        icon: <Building2 className="h-4 w-4" />,
        // Contacts and Issue Tracking live on a supplier's own detail page,
        // not as separate screens — see CLAUDE.md.
        matchesPath: (p) => p.startsWith("/supply-chain/supplier"),
      },
      {
        to: "/supply-chain/cold-call-log",
        label: "Cold Call Log",
        icon: <PhoneCall className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/supply-chain/cold-call-log"),
      },
      {
        to: "/supply-chain/cost-impact-notices",
        label: "Cost Impact Notices",
        icon: <DollarSign className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/supply-chain/cost-impact-notice"),
      },
      {
        to: "/supply-chain/faits",
        label: "FAITs",
        icon: <ClipboardCheck className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/supply-chain/fait"),
      },
      {
        to: "/supply-chain/mrb",
        label: "MRB",
        icon: <ClipboardX className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/supply-chain/mrb"),
      },
      {
        to: "/supply-chain/scns",
        label: "SCNs",
        icon: <Megaphone className="h-4 w-4" />,
        // Covers both /supply-chain/scns and /supply-chain/scn/:id.
        matchesPath: (p) => p.startsWith("/supply-chain/scn"),
      },
      {
        to: "/supply-chain/files",
        label: "Supply Chain Files",
        icon: <FolderOpen className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/supply-chain/files"),
      },
      // Insourcing Quotes is listed under Supply Chain for now (Ray,
      // 2026-10-09), matching its Dashboard card; its routes stay
      // /sales/quotes so links already sent in emails keep working.
      {
        to: "/sales/quotes",
        label: "Insourcing Quotes",
        icon: <Receipt className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/sales/quotes"),
        requiresQuoteAccess: true,
      },
    ],
  },
  {
    name: "Customer Service / Sales",
    items: [
      soon("Customer Feedback", <MessageSquare className="h-4 w-4" />),
      {
        to: "/sales/open-orders",
        label: "Open Orders Report",
        icon: <FileSpreadsheet className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/sales/open-orders"),
      },
      {
        to: "/sales/visit-reports",
        label: "Visit Reports",
        icon: <MapPin className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/sales/visit-report"),
      },
      {
        to: "/sales/customers",
        label: "Customers",
        icon: <Users className="h-4 w-4" />,
        // Contacts, Special Pricing and Capacity live on a customer's own
        // detail page, not as separate screens — see CLAUDE.md.
        matchesPath: (p) => p.startsWith("/sales/customer"),
      },
      {
        to: "/sales/application-photos",
        label: "Application Photos",
        icon: <Camera className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/sales/application-photos"),
      },
      {
        to: "/sales/documentation",
        label: "Sales Documentation",
        icon: <FolderOpen className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/sales/documentation"),
      },
      {
        to: "/sales/pricing",
        label: "Pricing",
        icon: <Calculator className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/sales/pricing"),
        pricingAccess: "with",
      },
    ],
  },
  {
    // Human Resources (Tim, 2026-11-17) — every entry is gated by its own HR
    // Roles tag, and a person with none sees no HR group at all.
    name: "Human Resources",
    items: [
      {
        to: "/hr/new-hires",
        label: "New Hires",
        icon: <UserPlus className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/hr/new-hires"),
        hrApp: "newHire",
      },
      {
        to: "/hr/access",
        label: "HR Access",
        icon: <ShieldCheck className="h-4 w-4" />,
        matchesPath: (p) => p.startsWith("/hr/access"),
        hrApp: "manage",
      },
    ],
  },
];

export function Header() {
  const { theme, toggle } = useTheme();
  const { pathname, search } = useLocation();
  const isAdmin = useIsAdmin();
  const kanbanAvailable = useKanbanAvailable();

  const isDashboard = pathname === "/";
  const isList = pathname.startsWith("/list");
  const isKanban = pathname.startsWith("/kanban");
  const isDepartmentPage = DEPARTMENTS.some((group) =>
    group.items.some((item) => item.matchesPath(pathname)),
  );
  const isAdminPage = pathname.startsWith("/admin");
  const showTaskViews =
    isList || isKanban || pathname.startsWith("/task/");
  const isOpsList = pathname === "/operations/tasks";
  const isOpsKanban = pathname.startsWith("/operations/tasks/kanban");
  const showOpsTaskViews =
    isOpsList || isOpsKanban || pathname.startsWith("/operations/task/");
  const isEirList = pathname === "/eirs";
  const isEirKanban = pathname.startsWith("/eirs/kanban");
  const showEirViews = isEirList || isEirKanban || pathname.startsWith("/eir/");
  const isVisitList = pathname === "/sales/visit-reports";
  const isVisitCalendar = pathname.startsWith("/sales/visit-reports/calendar");
  const showVisitViews =
    isVisitList || isVisitCalendar || pathname.startsWith("/sales/visit-report/");

  // List and Kanban are two views of ONE filtered task list, so the switcher
  // hands the filter params on. Linking to a bare `/kanban` dropped them and
  // the filters reset to their defaults — and since Assigned defaults to the
  // signed-in user, anyone who had widened it to "Anyone" got snapped back to
  // just their own tasks on every switch.
  const filterQuery = filterSearch(search);
  // Same idea for the EIRs pair, but over the EIR filter keys — the task
  // helper doesn't know about reporter / engineer / view and would drop them.
  const eirFilterQuery = eirFilterSearch(search);
  // And again for Visit Reports' list / calendar pair.
  const visitFilterQuery = visitReportFilterSearch(search);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-surface shadow-xs">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-6 sm:gap-y-2 sm:px-6">
        <div className="flex items-center justify-between gap-3 sm:flex-1">
          <Link to="/" className="flex min-w-0 items-center gap-2 text-fg sm:gap-3">
            <Brandmark className="h-7 w-auto shrink-0 sm:h-9" />
            <div className="flex min-w-0 flex-col leading-tight">
              <Wordmark className="h-3 w-auto sm:h-3.5" />
              <p className="mt-0.5 hidden font-display text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-muted sm:mt-1 sm:inline sm:text-[11px]">
                ARC · Resource Center
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:hidden">
            <AgendaButton />
            <RefreshButton />
            <SuggestFeatureButton />
            <NotifyAppManagerButton />
            <button
              onClick={toggle}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <UserMenu />
          </div>
        </div>

        <nav className="flex items-center justify-center gap-1 rounded-lg bg-surface-2 p-1 sm:justify-start">
          <NavLink to="/" active={isDashboard} icon={<LayoutDashboard className="h-4 w-4" />}>
            <span className="hidden sm:inline">Dashboard</span>
            <span className="sm:hidden">Home</span>
          </NavLink>
          <DepartmentsMenu active={isDepartmentPage} pathname={pathname} />
          {/* No Reports tab (Tim, 2026-10-07): /reports and /reports/kiosk
              stay reachable by URL, but aren't advertised in the nav yet. */}
          {isAdmin && (
            <NavLink
              to="/admin"
              active={isAdminPage}
              icon={<Shield className="h-4 w-4" />}
            >
              Admin
            </NavLink>
          )}
        </nav>
        {showTaskViews && (
          <nav className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-surface-2 p-1 sm:justify-start">
            <NavLink
              to={`/list${filterQuery}`}
              active={isList}
              icon={<List className="h-4 w-4" />}
              onClick={() => rememberView("tasks", "list")}
            >
              List
            </NavLink>
            {kanbanAvailable && (
              <NavLink
                to={`/kanban${filterQuery}`}
                active={isKanban}
                onClick={() => rememberView("tasks", "board")}
                icon={<LayoutGrid className="h-4 w-4" />}
              >
                Kanban
              </NavLink>
            )}
          </nav>
        )}
        {showEirViews && (
          <nav className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-surface-2 p-1 sm:justify-start">
            <NavLink
              to={`/eirs${eirFilterQuery}`}
              active={isEirList}
              onClick={() => rememberView("eirs", "list")}
              icon={<List className="h-4 w-4" />}
            >
              List
            </NavLink>
            {kanbanAvailable && (
              <NavLink
                to={`/eirs/kanban${eirFilterQuery}`}
                active={isEirKanban}
                onClick={() => rememberView("eirs", "board")}
                icon={<LayoutGrid className="h-4 w-4" />}
              >
                Board
              </NavLink>
            )}
          </nav>
        )}
        {showVisitViews && (
          <nav className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-surface-2 p-1 sm:justify-start">
            <NavLink
              to={`/sales/visit-reports${visitFilterQuery}`}
              active={isVisitList}
              icon={<List className="h-4 w-4" />}
            >
              List
            </NavLink>
            {/* Calendar is desktop / large-tablet only — a seven-column month
                grid is unusable at phone width. Same gate as the boards. */}
            {kanbanAvailable && (
              <NavLink
                to={`/sales/visit-reports/calendar${visitFilterQuery}`}
                active={isVisitCalendar}
                icon={<CalendarDays className="h-4 w-4" />}
              >
                Calendar
              </NavLink>
            )}
          </nav>
        )}
        {showOpsTaskViews && (
          <nav className="mt-2 flex items-center justify-center gap-1 rounded-lg bg-surface-2 p-1 sm:justify-start">
            <NavLink
              to={`/operations/tasks${filterQuery}`}
              active={isOpsList}
              onClick={() => rememberView("operationsTasks", "list")}
              icon={<List className="h-4 w-4" />}
            >
              List
            </NavLink>
            {kanbanAvailable && (
              <NavLink
                to={`/operations/tasks/kanban${filterQuery}`}
                active={isOpsKanban}
                onClick={() => rememberView("operationsTasks", "board")}
                icon={<LayoutGrid className="h-4 w-4" />}
              >
                Kanban
              </NavLink>
            )}
          </nav>
        )}

        <div className="ml-auto hidden items-center gap-3 sm:flex">
          <span className="hidden whitespace-nowrap text-[11px] text-fg-muted xl:inline">
            {USE_MOCK ? "Demo mode · mock data" : "Connected to SharePoint"}
          </span>
          <AgendaButton />
          <RefreshButton />
          <SuggestFeatureButton />
          <NotifyAppManagerButton />
          <button
            onClick={toggle}
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <UserMenu />
        </div>
      </div>
      <OpenItemsBar />
    </header>
  );
}

/**
 * My agenda (BusinessIT#13) — a link to `/agenda`, badged with how many of
 * the person's tasks and EIRs are overdue or due today.
 *
 * The badge is hidden until BOTH lists have loaded (`null`), and hidden at
 * zero — a permanent "0" is noise. It reads queries `useMentionScanner`
 * already holds on every page, so it adds no request.
 */
function AgendaButton() {
  const count = useAgendaAttentionCount();
  const label =
    count && count > 0
      ? `My agenda — ${count} overdue or due today`
      : "My agenda";
  return (
    <Link
      to="/agenda"
      title={label}
      aria-label={label}
      className="relative flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <CalendarClock className="h-4 w-4" />
      <span className="hidden whitespace-nowrap 2xl:inline">My Agenda</span>
      {count != null && count > 0 && (
        <span
          data-testid="agenda-badge"
          className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-cooper-red px-1 text-[10px] font-semibold leading-none text-white"
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}

/**
 * "Suggest a feature" — a plain link to the ARC Feature Requests tool, next
 * to Report Issue. Unlike Report Issue (a modal, for something BROKEN), this
 * is a full page, since raising and tracking a feature request needs more
 * room than a modal offers.
 */
function SuggestFeatureButton() {
  return (
    <Link
      to="/feature-requests"
      title="Suggest a feature"
      aria-label="Suggest a feature"
      className="flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <Lightbulb className="h-4 w-4" />
      <span className="hidden whitespace-nowrap 2xl:inline">Suggest a feature</span>
    </Link>
  );
}

/**
 * Refresh — refetch every query, WITHOUT reloading the page.
 *
 * ARC's data is cached by React Query with a staleTime, so a list can sit a
 * minute or two behind SharePoint after somebody else edits a row, and the
 * only way to force the issue was a browser reload (Ray, 2026-09-09).
 *
 * `invalidateQueries()` with no key invalidates EVERYTHING, so this is
 * deliberately NOT `window.location.reload()` — a reload throws away the
 * bundle, the MSAL token cache and, more to the point, whatever the user is
 * in the middle of: an open modal, a half-typed comment, a set of filters.
 * Refetching keeps all of it and still gets fresh rows. (The reloads that DO
 * exist in ARC — the update banner, the error boundary, a session change —
 * each need a new bundle or a new session, which is a different job.)
 *
 * Only ACTIVE queries refetch; an inactive cached one is marked stale and
 * refetches when something mounts it again, which is React Query's default
 * and the cheaper behaviour on a 200-person tenant.
 *
 * It is deliberately NEVER `disabled`, only spinning. `useIsFetching()`
 * counts EVERY query in flight anywhere in the app — including the ones the
 * page loads on mount, and any background refetch — so disabling on it made
 * the button unclickable exactly when somebody would reach for it, on a slow
 * connection or a busy page. Invalidating twice is harmless (React Query
 * dedupes in-flight fetches per key); a dead button is not. Caught by test,
 * 2026-09-09.
 */
function RefreshButton() {
  const qc = useQueryClient();
  // Any query in flight anywhere spins the icon — the honest signal, since
  // this button's whole job is "everything is reloading". A local isPending
  // would stop spinning while refetches were still landing.
  const fetching = useIsFetching() > 0;

  return (
    <button
      type="button"
      onClick={() => void qc.invalidateQueries()}
      title={fetching ? "Refreshing…" : "Refresh data from SharePoint"}
      aria-label="Refresh data"
      className="flex h-9 items-center gap-1.5 rounded-md border border-border px-2.5 text-xs font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
    >
      <RefreshCw className={cn("h-4 w-4", fetching && "animate-spin")} />
      <span className="hidden whitespace-nowrap 2xl:inline">Refresh</span>
    </button>
  );
}

function NavLink({
  to,
  active,
  dimmed,
  icon,
  title,
  onClick,
  children,
}: {
  to: string;
  active: boolean;
  dimmed?: boolean;
  icon: React.ReactNode;
  title?: string;
  /** Runs before the navigation — the List / Kanban switcher saves the pick here. */
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      title={title}
      onClick={onClick}
      className={cn(
        "flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:flex-initial",
        active ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg",
        dimmed && !active && "opacity-40 hover:opacity-100",
      )}
    >
      {icon}
      {children}
    </Link>
  );
}

/**
 * Dropdown that opens to a small menu of SharePoint-list views. Closes on
 * outside click / Escape / item navigation. Highlighted when any of its
 * items match the current path.
 */
function DepartmentsMenu({
  active,
  pathname,
}: {
  active: boolean;
  pathname: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const denials = useAccessDenials();
  const { rights: quoteRights } = useMyQuoteAccess();
  const canSeeQuotes = quoteRights.canAccess || quoteRights.canManageRoles;
  const { rights: pricingRights } = useMyPricingAccess();
  const canSeePricing = pricingRights.canOpen;
  const mcnAccess = useMyMcnAccess();
  const canSeeMcns = MCNS_CONFIGURED && mcnAccess.rights.canOpen;
  const plantMapAccess = useMyPlantMapAccess();
  const canSeePlantMap = PLANT_MAP_CONFIGURED && plantMapAccess.rights.canOpen;
  const shopFloor = useShopFloorAccess();
  const panelTeam = usePanelTeamAccess();
  const hrAccess = useMyHrAccess();
  const hrVisible = canSeeHr(hrAccess);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative flex flex-1 sm:flex-initial">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={cn(
          "flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors sm:flex-initial",
          active ? "bg-surface text-fg shadow-xs" : "text-fg-muted hover:text-fg",
        )}
      >
        <Library className="h-4 w-4" />
        <span className="hidden sm:inline">Departments</span>
        <span className="sm:hidden">Depts</span>
        <ChevronDown
          className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")}
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute left-1/2 top-full z-30 mt-1 max-h-[70vh] w-[320px] -translate-x-1/2 overflow-y-auto rounded-lg border border-border bg-surface p-2 shadow-lg sm:left-0 sm:translate-x-0"
        >
          {DEPARTMENTS.map((group) => {
            // A group with nothing this person may see isn't shown at all.
            const visible = group.items
              .filter((item) => !item.hrApp || (hrVisible && (item.hrApp === "manage" ? hrAccess.rights.canManage : hrAccess.rights.canNewHire)))
              .filter((item) => !item.requiresQuoteAccess || canSeeQuotes)
              .filter((item) => !item.requiresPanelTeam || panelTeam.canOpen);
            if (visible.length === 0) return null;
            return (
            <div key={group.name} className="border-b border-border last:border-b-0 px-1 py-2">
              <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
                {group.name}
              </div>
              <div className="space-y-1">
                {visible
                  .filter(
                    (item) =>
                      !item.panelPreview ||
                      // Neither row while the roles list answers — no flash of "Coming soon".
                      (!panelTeam.planningResolving &&
                        (item.panelPreview === "with"
                          ? panelTeam.canOpenPlanning
                          : !PANEL_PLANNING_LIVE && !panelTeam.canOpenPlanning)),
                  )
                  .filter(
                    (item) =>
                      !item.pricingAccess || canSeePricing,
                  )
                  .filter(
                    (item) =>
                      !item.mcnAccess ||
                      // Neither row while the roles list answers — no flash of "Coming soon".
                      (!mcnAccess.resolving && (item.mcnAccess === "with" ? canSeeMcns : !canSeeMcns)),
                  )
                  .filter(
                    (item) =>
                      !item.plantMapAccess ||
                      // Hidden while the roles list answers, and for anyone not on it.
                      (!plantMapAccess.resolving && canSeePlantMap),
                  )
                  .filter(
                    (item) =>
                      !item.shopFloorAccess ||
                      // Neither row while the Admins list answers — no flash of "Coming soon".
                      (!shopFloor.resolving &&
                        (item.shopFloorAccess === "with" ? shopFloor.canOpen : !shopFloor.canOpen)),
                  )
                  .filter(
                    (item) =>
                      !item.panelBomAccess ||
                      // Neither row while the roles list answers — no flash of "Coming soon".
                      (!panelTeam.bomResolving &&
                        (item.panelBomAccess === "with"
                          ? panelTeam.canOpenBom
                          : !PANEL_BOM_LIVE && !panelTeam.canOpenBom)),
                  )
                  .map((item) => {
                  const itemActive = item.matchesPath(pathname);

                  // SharePoint has already refused this app's list for this
                  // user, so there is nothing behind the link but a notice.
                  // Rendered as a locked row rather than hidden: an app that
                  // vanishes reads as "ARC lost a feature", where a lock reads
                  // as "ask someone", which is the true and actionable one.
                  const accessState = item.disabled ? "ok" : pathAccessState(item.to, denials);
                  if (accessState !== "ok") {
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-fg-muted opacity-60"
                        title={
                          accessState === "no-access"
                            ? "You don't have SharePoint access to this list — ask an admin for access"
                            : "ARC couldn't read this app's data — open it for the details"
                        }
                      >
                        {item.icon}
                        <span>{item.label}</span>
                        <Lock className="ml-auto h-3.5 w-3.5" aria-label="No access" />
                      </div>
                    );
                  }

                  if (item.disabled || !item.to) {
                    return (
                      <div
                        key={item.label}
                        className="flex items-center gap-2 rounded-md px-2.5 py-2 text-sm text-fg-muted opacity-60"
                      >
                        {item.icon}
                        <span>{item.label}</span>
                        <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] text-fg-muted">
                          Soon
                        </span>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      role="menuitem"
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-2.5 py-2 text-sm transition-colors",
                        itemActive
                          ? "bg-accent/10 text-accent"
                          : "text-fg hover:bg-surface-2",
                      )}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

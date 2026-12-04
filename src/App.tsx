import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { MovedTo } from "@/components/MovedTo";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ToastContainer } from "@/components/Toast";
import { UpdateAvailableBanner } from "@/components/UpdateAvailableBanner";
import { useAccessProbe } from "@/hooks/useListAccess";
import { RequireAdmin } from "@/components/RequireAdmin";
import { RouteErrorBoundary } from "@/components/RouteErrorBoundary";
import { LoadingTasks } from "@/components/LoadingTasks";
// Panel Orders / Tasks / Capacity / Project Dashboard live test (PANEL_PLANNING_LIVE).
import { PanelPreviewGate } from "@/components/PanelTeamGate";
import { ListView } from "@/views/ListView";
import { DashboardView } from "@/views/DashboardView";
import { KanbanView } from "@/views/KanbanView";
import { DetailView } from "@/views/DetailView";
import { PrintTaskView } from "@/views/PrintTaskView";
import { ProjectView } from "@/views/ProjectView";
import { ProjectFoldersView } from "@/views/ProjectFoldersView";
import { AdminProjectsView } from "@/views/AdminProjectsView";
import { AdminAdminsView } from "@/views/AdminAdminsView";
import { AdminHomeView } from "@/views/AdminHomeView";
import { AdminEirRolesView } from "@/views/AdminEirRolesView";
import { AdminMaintenanceRolesView } from "@/views/AdminMaintenanceRolesView";
import { TestSheetsView } from "@/views/TestSheetsView";
import { TestSheetDetailView } from "@/views/TestSheetDetailView";
import { EirsView } from "@/views/EirsView";
import { WhereAmIView } from "@/views/WhereAmIView";
import { EcnsView } from "@/views/EcnsView";
import { FaitsView } from "@/views/FaitsView";
import { FaitDetailView } from "@/views/FaitDetailView";
import { EcnDetailView } from "@/views/EcnDetailView";
import { EcnDistributionGroupsView } from "@/views/EcnDistributionGroupsView";
import { VisitReportsView } from "@/views/VisitReportsView";
import { GrayMarketRequestsView } from "@/views/GrayMarketRequestsView";
import { GrayMarketRequestDetailView } from "@/views/GrayMarketRequestDetailView";
import { VisitReportsCalendarView } from "@/views/VisitReportsCalendarView";
import { VisitReportDetailView } from "@/views/VisitReportDetailView";
import { EirKanbanView } from "@/views/EirKanbanView";
import { EirDetailView } from "@/views/EirDetailView";
import { DigitalQcView } from "@/views/DigitalQcView";
import { IgnitionQcView } from "@/views/IgnitionQcView";
import { CoilsQcView } from "@/views/CoilsQcView";
import { PottingSampleLogView } from "@/views/PottingSampleLogView";
import { PottingLimitsView } from "@/views/PottingLimitsView";
import { PsrNotificationView } from "@/views/PsrNotificationView";
import { AboutView } from "@/views/AboutView";
import { ManualView } from "@/views/ManualView";
import { useMentionScanner } from "@/hooks/useUnseenMentions";
import { RememberedViewRoute } from "@/hooks/useRememberedView";
import { filterSearch } from "@/hooks/useFilters";
import { eirFilterSearch } from "@/hooks/useEirFilters";

// Operations is the first non-Engineering department — its views are code-
// split into their own lazy-loaded chunk (rather than eagerly bundled with
// everything else) per CLAUDE.md's "each department is a lazy-loaded route
// bundle" rule. No Operations file imports anything Engineering-specific;
// only the shared layer (components/hooks/lib) is imported by both.
const OperationsListView = lazy(() =>
  import("@/views/OperationsListView").then((m) => ({
    default: m.OperationsListView,
  })),
);
const OperationsKanbanView = lazy(() =>
  import("@/views/OperationsKanbanView").then((m) => ({
    default: m.OperationsKanbanView,
  })),
);
const OperationsDetailView = lazy(() =>
  import("@/views/OperationsDetailView").then((m) => ({
    default: m.OperationsDetailView,
  })),
);
// CMMS — the maintenance module, part of the same Operations bundle. Every
// view here is a default export, so no named-export unwrapping is needed.
const MaintenanceListView = lazy(() => import("@/views/MaintenanceListView"));
const MaintenanceBoardView = lazy(() => import("@/views/MaintenanceBoardView"));
const MaintenanceDetailView = lazy(() => import("@/views/MaintenanceDetailView"));
const MaintenanceCalendarView = lazy(() => import("@/views/MaintenanceCalendarView"));
const MaintenanceDashboardView = lazy(() => import("@/views/MaintenanceDashboardView"));
const PmLibraryView = lazy(() => import("@/views/PmLibraryView"));
const AssetDetailView = lazy(() => import("@/views/AssetDetailView"));
const MaintenanceAssetsView = lazy(() => import("@/views/MaintenanceAssetsView"));
const MaintenanceReferenceListsView = lazy(
  () => import("@/views/MaintenanceReferenceListsView"),
);
const AdminOperationsProjectsView = lazy(() =>
  import("@/views/AdminOperationsProjectsView").then((m) => ({
    default: m.AdminOperationsProjectsView,
  })),
);
const AdminQuickLinksView = lazy(() =>
  import("@/views/AdminQuickLinksView").then((m) => ({
    default: m.AdminQuickLinksView,
  })),
);
// Open Orders Report Tool — the Sales bundle. Pulls in ExcelJS (~950KB) only
// when someone actually generates or parses a workbook, via a dynamic import
// inside useOpenOrdersReports, so it never reaches the main chunk.
const OpenOrdersView = lazy(() =>
  import("@/views/OpenOrdersView").then((m) => ({ default: m.OpenOrdersView })),
);
const OpenOrdersCustomersView = lazy(() =>
  import("@/views/OpenOrdersCustomersView").then((m) => ({
    default: m.OpenOrdersCustomersView,
  })),
);
const AdminNotificationRecipientsView = lazy(() =>
  import("@/views/AdminNotificationRecipientsView").then((m) => ({
    default: m.AdminNotificationRecipientsView,
  })),
);
const CustomerNotesView = lazy(() =>
  import("@/views/CustomerNotesView").then((m) => ({ default: m.CustomerNotesView })),
);
const CustomerNoteDetailView = lazy(() =>
  import("@/views/CustomerNoteDetailView").then((m) => ({
    default: m.CustomerNoteDetailView,
  })),
);
const SuppliersView = lazy(() =>
  import("@/views/SuppliersView").then((m) => ({ default: m.SuppliersView })),
);
const SupplierColdCallsView = lazy(() => import("@/views/SupplierColdCallsView"));
const SupplierDetailView = lazy(() =>
  import("@/views/SupplierDetailView").then((m) => ({ default: m.SupplierDetailView })),
);
const SupplierContactRedirect = lazy(() =>
  import("@/views/SupplierContactRedirect").then((m) => ({
    default: m.SupplierContactRedirect,
  })),
);
const SupplierIssueRedirect = lazy(() =>
  import("@/views/SupplierIssueRedirect").then((m) => ({ default: m.SupplierIssueRedirect })),
);
const CostImpactNoticesView = lazy(() =>
  import("@/views/CostImpactNoticesView").then((m) => ({ default: m.CostImpactNoticesView })),
);
const CostImpactNoticeDetailView = lazy(() =>
  import("@/views/CostImpactNoticeDetailView").then((m) => ({
    default: m.CostImpactNoticeDetailView,
  })),
);
const MrbView = lazy(() =>
  import("@/views/MrbView").then((m) => ({ default: m.MrbView })),
);
const MrbDetailView = lazy(() =>
  import("@/views/MrbDetailView").then((m) => ({ default: m.MrbDetailView })),
);
const ScnsView = lazy(() =>
  import("@/views/ScnsView").then((m) => ({ default: m.ScnsView })),
);
const ScnDetailView = lazy(() =>
  import("@/views/ScnDetailView").then((m) => ({ default: m.ScnDetailView })),
);
const SupplyChainFilesView = lazy(() =>
  import("@/views/SupplyChainFilesView").then((m) => ({ default: m.SupplyChainFilesView })),
);
const ApplicationPhotosView = lazy(() =>
  import("@/views/ApplicationPhotosView").then((m) => ({ default: m.ApplicationPhotosView })),
);
const SalesDocumentationView = lazy(() =>
  import("@/views/SalesDocumentationView").then((m) => ({ default: m.SalesDocumentationView })),
);
const ScnDocumentsView = lazy(() =>
  import("@/views/ScnDocumentsView").then((m) => ({ default: m.ScnDocumentsView })),
);
const QuotesView = lazy(() =>
  import("@/views/QuotesView").then((m) => ({ default: m.QuotesView })),
);
const QuoteDetailView = lazy(() =>
  import("@/views/QuoteDetailView").then((m) => ({ default: m.QuoteDetailView })),
);
const QuoteCustomersView = lazy(() =>
  import("@/views/QuoteCustomersView").then((m) => ({ default: m.QuoteCustomersView })),
);
const QuoteRolesView = lazy(() =>
  import("@/views/QuoteRolesView").then((m) => ({ default: m.QuoteRolesView })),
);
// Sales Pricing (BusinessIT#47) — its own lazy chunk, like every department screen.
const PricingRequestsView = lazy(() =>
  import("@/views/PricingRequestsView").then((m) => ({ default: m.PricingRequestsView })),
);
const PricingRequestDetailView = lazy(() =>
  import("@/views/PricingRequestDetailView").then((m) => ({ default: m.PricingRequestDetailView })),
);
const PricingRolesView = lazy(() =>
  import("@/views/PricingRolesView").then((m) => ({ default: m.PricingRolesView })),
);
const NewProductPricingView = lazy(() =>
  import("@/views/NewProductPricingView").then((m) => ({ default: m.NewProductPricingView })),
);
const NewProductPricingDetailView = lazy(() =>
  import("@/views/NewProductPricingDetailView").then((m) => ({ default: m.NewProductPricingDetailView })),
);
const CustomerQuotesView = lazy(() =>
  import("@/views/CustomerQuotesView").then((m) => ({ default: m.CustomerQuotesView })),
);
const CustomerQuoteDetailView = lazy(() =>
  import("@/views/CustomerQuoteDetailView").then((m) => ({ default: m.CustomerQuoteDetailView })),
);
const AdminOpenOrdersRolesView = lazy(() =>
  import("@/views/AdminOpenOrdersRolesView").then((m) => ({
    default: m.AdminOpenOrdersRolesView,
  })),
);
// Teradyne — the board-test log, part of the Operations bundle. Its reference
// lists (Employees / Products / Remarks) all share one view, keyed by :kind.
const TeradyneLogView = lazy(() =>
  import("@/views/TeradyneLogView").then((m) => ({
    default: m.TeradyneLogView,
  })),
);
const TeradyneRefListView = lazy(() =>
  import("@/views/TeradyneRefListView").then((m) => ({
    default: m.TeradyneRefListView,
  })),
);

// Harness department — the Harness Production Log (replaced an Access database;
// its part numbers have their own admin-managed screen) and Crimp Height Checks.
const HarnessProductionLogView = lazy(() =>
  import("@/views/HarnessProductionLogView").then((m) => ({
    default: m.HarnessProductionLogView,
  })),
);
const HarnessPartNumbersView = lazy(() =>
  import("@/views/HarnessPartNumbersView").then((m) => ({
    default: m.HarnessPartNumbersView,
  })),
);

// Crimp Height Checks (BusinessIT#55) — replaced the paper Terminal Crimp
// Verification Chart. Its specs have their own admin-managed screen.
const CrimpChecksView = lazy(() =>
  import("@/views/CrimpChecksView").then((m) => ({ default: m.CrimpChecksView })),
);
const CrimpSpecsView = lazy(() =>
  import("@/views/CrimpSpecsView").then((m) => ({ default: m.CrimpSpecsView })),
);
// Pull Tests (BusinessIT#64) — the Mark-10 WT3-200 pull tester, the crimp
// checks' arrangement. Its specs have their own admin-managed screen.
const PullTestsView = lazy(() => import("@/views/PullTestsView").then((m) => ({ default: m.PullTestsView })));
const PullTestSpecsView = lazy(() =>
  import("@/views/PullTestSpecsView").then((m) => ({ default: m.PullTestSpecsView })),
);
// Who the Harness department's emails go to — ARC admins edit, no redeploy.
const HarnessAlertRecipientsView = lazy(() =>
  import("@/views/HarnessAlertRecipientsView").then((m) => ({ default: m.HarnessAlertRecipientsView })),
);

// Conformal Coating Checks — Operations (BusinessIT#60): the start-of-shift
// coating thickness log, its admin-managed specs, and who Operations emails.
const CoatingChecksView = lazy(() =>
  import("@/views/CoatingChecksView").then((m) => ({ default: m.CoatingChecksView })),
);
const CoatingSpecsView = lazy(() =>
  import("@/views/CoatingSpecsView").then((m) => ({ default: m.CoatingSpecsView })),
);
const OperationsAlertRecipientsView = lazy(() =>
  import("@/views/OperationsAlertRecipientsView").then((m) => ({ default: m.OperationsAlertRecipientsView })),
);

// Shop Floor Management — Operations: SAP's open operations per work center,
// read from Fabric. The plant-wide overview and one work center's queue.
const ShopFloorView = lazy(() => import("@/views/ShopFloorView").then((m) => ({ default: m.ShopFloorView })));
const ShopFloorKioskView = lazy(() =>
  import("@/views/ShopFloorKioskView").then((m) => ({ default: m.ShopFloorKioskView })),
);
const ShopFloorSettingsView = lazy(() =>
  import("@/views/ShopFloorSettingsView").then((m) => ({ default: m.ShopFloorSettingsView })),
);
const ShopFloorBuildRequestsView = lazy(() =>
  import("@/views/ShopFloorBuildRequestsView").then((m) => ({ default: m.ShopFloorBuildRequestsView })),
);
const ShopFloorWorkCenterView = lazy(() =>
  import("@/views/ShopFloorWorkCenterView").then((m) => ({ default: m.ShopFloorWorkCenterView })),
);

// Manufacturing Change Notices — Operations (BusinessIT#38), one lazy chunk each.
const McnsView = lazy(() => import("@/views/McnsView").then((m) => ({ default: m.McnsView })));
const McnDetailView = lazy(() => import("@/views/McnDetailView").then((m) => ({ default: m.McnDetailView })));
const McnSettingsView = lazy(() => import("@/views/McnSettingsView").then((m) => ({ default: m.McnSettingsView })));
const PlantLayoutsView = lazy(() => import("@/views/PlantLayoutsView").then((m) => ({ default: m.PlantLayoutsView })));
const PlantLayoutView = lazy(() => import("@/views/PlantLayoutView").then((m) => ({ default: m.PlantLayoutView })));
const PlantSymbolsView = lazy(() => import("@/views/PlantSymbolsView").then((m) => ({ default: m.PlantSymbolsView })));
const PlantMapRolesView = lazy(() => import("@/views/PlantMapRolesView").then((m) => ({ default: m.PlantMapRolesView })));
const PlantLayoutEditView = lazy(() => import("@/views/PlantLayoutEditView").then((m) => ({ default: m.PlantLayoutEditView })));

// Human Resources (Tim, 2026-11-17) — its own bundle; nothing else imports it.
const NewHiresView = lazy(() => import("@/views/NewHiresView").then((m) => ({ default: m.NewHiresView })));
const NewHireDetailView = lazy(() => import("@/views/NewHireDetailView").then((m) => ({ default: m.NewHireDetailView })));
const HrAccessView = lazy(() => import("@/views/HrAccessView").then((m) => ({ default: m.HrAccessView })));

// Reports — fixed KPI dashboards (a step up from Power BI for the numbers
// people want live inside ARC). Its own small bundle, not part of any one
// department's.
const ReportsView = lazy(() =>
  import("@/views/ReportsView").then((m) => ({ default: m.ReportsView })),
);
const TeradyneFpyReportView = lazy(() =>
  import("@/views/TeradyneFpyReportView").then((m) => ({
    default: m.TeradyneFpyReportView,
  })),
);
const TeradyneDefectBreakdownReportView = lazy(() =>
  import("@/views/TeradyneDefectBreakdownReportView").then((m) => ({
    default: m.TeradyneDefectBreakdownReportView,
  })),
);
const DigitalQcFpyReportView = lazy(() =>
  import("@/views/DigitalQcFpyReportView").then((m) => ({
    default: m.DigitalQcFpyReportView,
  })),
);
const DigitalQcDefectBreakdownReportView = lazy(() =>
  import("@/views/DigitalQcDefectBreakdownReportView").then((m) => ({
    default: m.DigitalQcDefectBreakdownReportView,
  })),
);
const IgnitionQcFpyReportView = lazy(() =>
  import("@/views/IgnitionQcFpyReportView").then((m) => ({
    default: m.IgnitionQcFpyReportView,
  })),
);
const IgnitionQcDefectBreakdownReportView = lazy(() =>
  import("@/views/IgnitionQcDefectBreakdownReportView").then((m) => ({
    default: m.IgnitionQcDefectBreakdownReportView,
  })),
);
const KioskReportsView = lazy(() =>
  import("@/views/KioskReportsView").then((m) => ({ default: m.KioskReportsView })),
);

// Build Requests — Engineering's master-detail feature (header + parts).
// Lazy-loaded like the Operations bundle to keep the main chunk lean.
const BuildRequestsView = lazy(() =>
  import("@/views/BuildRequestsView").then((m) => ({
    default: m.BuildRequestsView,
  })),
);
const BuildRequestDetailView = lazy(() =>
  import("@/views/BuildRequestDetailView").then((m) => ({
    default: m.BuildRequestDetailView,
  })),
);
const BuildRequestItemRedirect = lazy(() =>
  import("@/views/BuildRequestItemRedirect").then((m) => ({
    default: m.BuildRequestItemRedirect,
  })),
);
// Drawing File Logs — Engineering's four drawing registers behind one screen.
const DrawingLogsView = lazy(() =>
  import("@/views/DrawingLogsView").then((m) => ({
    default: m.DrawingLogsView,
  })),
);
// CSA Listings — Engineering's certification register. Lazy like the other
// Engineering extras so it stays out of the main chunk.
const CsaListingsView = lazy(() =>
  import("@/views/CsaListingsView").then((m) => ({
    default: m.CsaListingsView,
  })),
);
// Altronic Parts List — every Altronic part number (Part List + Component
// List). Lazy for the same reason; its three screens share one chunk family.
const PartsBookView = lazy(() =>
  import("@/views/PartsBookView").then((m) => ({ default: m.PartsBookView })),
);
const PartsListView = lazy(() =>
  import("@/views/PartsListView").then((m) => ({ default: m.PartsListView })),
);
const PartDetailView = lazy(() =>
  import("@/views/PartDetailView").then((m) => ({ default: m.PartDetailView })),
);
const PartDescriptionOptionsView = lazy(() =>
  import("@/views/PartDescriptionOptionsView").then((m) => ({ default: m.PartDescriptionOptionsView })),
);
const AdminPartsRolesView = lazy(() =>
  import("@/views/AdminPartsRolesView").then((m) => ({ default: m.AdminPartsRolesView })),
);
const PrintBuildRequestItemView = lazy(() =>
  import("@/views/PrintBuildRequestItemView").then((m) => ({
    default: m.PrintBuildRequestItemView,
  })),
);
const PrintDrawingSheetView = lazy(() =>
  import("@/views/PrintDrawingSheetView").then((m) => ({
    default: m.PrintDrawingSheetView,
  })),
);

// Panels — the panel production team's department bundle (ALTRONICPANELTEAM
// site). Code-split like Operations; no cross-department imports.
const PanelOrdersView = lazy(() =>
  import("@/views/PanelOrdersView").then((m) => ({
    default: m.PanelOrdersView,
  })),
);
const PanelOrderDetailView = lazy(() =>
  import("@/views/PanelOrderDetailView").then((m) => ({
    default: m.PanelOrderDetailView,
  })),
);
const PanelProjectsView = lazy(() =>
  import("@/views/PanelProjectsView").then((m) => ({ default: m.PanelProjectsView })),
);
const PanelProjectDashboardView = lazy(() =>
  import("@/views/PanelProjectDashboardView").then((m) => ({
    default: m.PanelProjectDashboardView,
  })),
);
const AdminPanelProjectsView = lazy(() =>
  import("@/views/AdminPanelProjectsView").then((m) => ({
    default: m.AdminPanelProjectsView,
  })),
);
const AdminPanelRolesView = lazy(() =>
  import("@/views/AdminPanelRolesView").then((m) => ({
    default: m.AdminPanelRolesView,
  })),
);
const PanelTasksView = lazy(() =>
  import("@/views/PanelTasksView").then((m) => ({ default: m.PanelTasksView })),
);
const PanelTaskDetailView = lazy(() =>
  import("@/views/PanelTaskDetailView").then((m) => ({
    default: m.PanelTaskDetailView,
  })),
);
const PanelCapacityView = lazy(() =>
  import("@/views/PanelCapacityView").then((m) => ({ default: m.PanelCapacityView })),
);
const PanelTaskTemplatesView = lazy(() =>
  import("@/views/PanelTaskTemplatesView").then((m) => ({ default: m.PanelTaskTemplatesView })),
);
// Panel SAP BOM Builder (BusinessIT#59) — builder, saved BOMs, parts & kits.
const PanelBomBuilderView = lazy(() =>
  import("@/views/PanelBomBuilderView").then((m) => ({ default: m.PanelBomBuilderView })),
);
const PanelBomsView = lazy(() =>
  import("@/views/PanelBomsView").then((m) => ({ default: m.PanelBomsView })),
);
const PanelBomPartsView = lazy(() =>
  import("@/views/PanelBomPartsView").then((m) => ({ default: m.PanelBomPartsView })),
);
const PanelTimeOffView = lazy(() =>
  import("@/views/PanelTimeOffView").then((m) => ({ default: m.PanelTimeOffView })),
);
const QcTimeTrackingView = lazy(() =>
  import("@/views/QcTimeTrackingView").then((m) => ({ default: m.QcTimeTrackingView })),
);
const PanelQcIssuesView = lazy(() =>
  import("@/views/PanelQcIssuesView").then((m) => ({ default: m.PanelQcIssuesView })),
);
const PanelQcIssueEditorView = lazy(() =>
  import("@/views/PanelQcIssueEditorView").then((m) => ({ default: m.PanelQcIssueEditorView })),
);
const PrintPanelQcIssueView = lazy(() =>
  import("@/views/PrintPanelQcIssueView").then((m) => ({ default: m.PrintPanelQcIssueView })),
);
// Dev-only QZ Tray print test harness — never rendered in production, see
// the `import.meta.env.DEV` guard on its <Route> below.
const DevQzPrintTestView = lazy(() =>
  import("@/views/DevQzPrintTestView").then((m) => ({ default: m.DevQzPrintTestView })),
);
// Dev-only Shop Floor claim lock test (two people can't start one job) — same
// `import.meta.env.DEV` guard on its <Route> below.
const DevShopFloorLockTestView = lazy(() =>
  import("@/views/DevShopFloorLockTestView").then((m) => ({ default: m.DevShopFloorLockTestView })),
);
// Dev-only Outlook conversation-grouping test (BusinessIT#7) — same
// `import.meta.env.DEV` guard on its <Route> below.
const DevEmailGroupingTestView = lazy(() =>
  import("@/views/DevEmailGroupingTestView").then((m) => ({ default: m.DevEmailGroupingTestView })),
);
// Dev-only Microsoft Fabric GraphQL test harness — never rendered in
// production, see the `import.meta.env.DEV` guard on its <Route> below.
const DevFabricTestView = lazy(() =>
  import("@/views/DevFabricTestView").then((m) => ({ default: m.DevFabricTestView })),
);
// Quality Fixture Log (Quality Control) — QFLOG on the PMO site.
const QualityFixturesView = lazy(() =>
  import("@/views/QualityFixturesView").then((m) => ({ default: m.QualityFixturesView })),
);
const QualityFixtureDetailView = lazy(() =>
  import("@/views/QualityFixtureDetailView").then((m) => ({ default: m.QualityFixtureDetailView })),
);
const QualityFixtureRolesView = lazy(() =>
  import("@/views/QualityFixtureRolesView").then((m) => ({ default: m.QualityFixtureRolesView })),
);
const QcFormsView = lazy(() =>
  import("@/views/QcFormsView").then((m) => ({ default: m.QcFormsView })),
);
// Every QC form's list — one screen, the form looked up by `:formId`.
const QcFormPage = lazy(() =>
  import("@/views/QcFormView").then((m) => ({ default: m.QcFormPage })),
);
// My agenda (BusinessIT#13) — shared layer, not a department: it reads
// Engineering's lists today and is meant to take Operations' later.
const AgendaView = lazy(() => import("@/views/AgendaView"));
const FeatureRequestsView = lazy(() =>
  import("@/views/FeatureRequestsView").then((m) => ({ default: m.FeatureRequestsView })),
);
const FeatureRequestDetailView = lazy(() =>
  import("@/views/FeatureRequestDetailView").then((m) => ({
    default: m.FeatureRequestDetailView,
  })),
);

export function App() {
  // The print route is intentionally chrome-less so the saved PDF doesn't
  // include the app header/footer. Match any /…/print path.
  const location = useLocation();
  const isPrintRoute = location.pathname.endsWith("/print");
  // The kiosk view is chrome-less for the same reason — a monitor left
  // running unattended for hours shouldn't show ARC's own nav, an update
  // banner, or toasts nobody is there to dismiss.
  // Chrome-less boards left running on a screen: the Reports cycle, and the
  // Shop Floor work center board (its own route, not under /reports).
  const isKioskRoute =
    location.pathname === "/reports/kiosk" || location.pathname === "/operations/shop-floor/kiosk";
  const hideChrome = isPrintRoute || isKioskRoute;

  // Reset the window scroll on every route change. Without this, going
  // from a long list (Tasks/EIRs scrolled halfway down) into a detail
  // page lands the user at the same Y offset on the new page — which is
  // jarring because the detail header isn't visible. Re-running on
  // pathname change keeps query-string updates (filter changes) from
  // jumping the user back to the top.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // Single subscription point for the @-mention badge state. Owning the
  // scan here keeps each row's `useIsMentioned` cheap — rows just read a
  // boolean from the shared store and no longer trigger the scan effect.
  useMentionScanner();
  // Ask SharePoint what this user can read BEFORE they click into something
  // and get turned away. One $batch, on load. See api/accessProbe.ts.
  useAccessProbe();

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      {!hideChrome && <Header />}
      {!hideChrome && <UpdateAvailableBanner />}
      <main className="min-h-0 flex-1 pb-16">
        {/* The app's only error boundary. A render error used to blank the whole
            page until a manual refresh — including navigating away, since the
            crash takes the router with it. Keyed on the path so moving
            elsewhere clears it. */}
        <RouteErrorBoundary resetKey={location.pathname}>
          <Routes>
            <Route path="/" element={<DashboardView />} />
            {/* List routes open on the board when that was the last pick
                in the switcher (BusinessIT#51). */}
            <Route
              path="/list"
              element={
                <RememberedViewRoute pair="tasks" boardPath="/kanban" carrySearch={filterSearch}>
                  <ListView />
                </RememberedViewRoute>
              }
            />
            <Route path="/kanban" element={<KanbanView />} />
            <Route path="/task/:id" element={<DetailView />} />
            <Route path="/task/:id/print" element={<PrintTaskView />} />
            <Route path="/project/:id" element={<ProjectView />} />
            <Route path="/project-folders" element={<ProjectFoldersView />} />
            <Route
              path="/admin/projects"
              element={
                <RequireAdmin>
                  <AdminProjectsView />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/admins"
              element={
                <RequireAdmin>
                  <AdminAdminsView />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/eir-roles"
              element={
                <RequireAdmin>
                  <AdminEirRolesView />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/parts-roles"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="parts roles" />}>
                    <AdminPartsRolesView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/maintenance-roles"
              element={
                <RequireAdmin>
                  <AdminMaintenanceRolesView />
                </RequireAdmin>
              }
            />
            {/* Moved into the maintenance module (2026-09-01), gated only by
                manageAssetsGate — see the route under /operations/maintenance/*
                below. Kept as a redirect in case anything is bookmarked. */}
            <Route
              path="/admin/maintenance-reference-lists"
              element={<Navigate to="/operations/maintenance/reference-lists" replace />}
            />
            <Route
              path="/admin/operations-projects"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="the admin page" />}>
                    <AdminOperationsProjectsView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/quick-links"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="the admin page" />}>
                    <AdminQuickLinksView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminHomeView />
                </RequireAdmin>
              }
            />
            <Route path="/test-sheets" element={<TestSheetsView />} />
            <Route path="/test-sheet/:id" element={<TestSheetDetailView />} />
            <Route path="/digital-qc" element={<DigitalQcView />} />
            <Route path="/ignition-qc" element={<IgnitionQcView />} />
            <Route
              path="/qc-forms"
              element={
                <Suspense fallback={<LoadingTasks noun="QC forms" />}>
                  <QcFormsView />
                </Suspense>
              }
            />
            <Route
              path="/qc-forms/:formId"
              element={
                <Suspense fallback={<LoadingTasks noun="test sheets" />}>
                  <QcFormPage />
                </Suspense>
              }
            />
            <Route
              path="/quality/fixtures"
              element={
                <Suspense fallback={<LoadingTasks noun="fixtures" />}>
                  <QualityFixturesView />
                </Suspense>
              }
            />
            <Route
              path="/quality/fixtures/roles"
              element={
                <Suspense fallback={<LoadingTasks noun="Fixture Log roles" />}>
                  <QualityFixtureRolesView />
                </Suspense>
              }
            />
            <Route
              path="/quality/fixtures/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the fixture" />}>
                  <QualityFixtureDetailView />
                </Suspense>
              }
            />
            <Route path="/coils/defect-log" element={<CoilsQcView />} />
            <Route
              path="/coils/potting-sample-log"
              element={<PottingSampleLogView />}
            />
            <Route
              path="/coils/potting-limits"
              element={<PottingLimitsView />}
            />
            <Route
              path="/coils/psr-notifications"
              element={<PsrNotificationView />}
            />
            <Route path="/supply-chain/faits" element={<FaitsView />} />
            <Route path="/supply-chain/fait/:id" element={<FaitDetailView />} />
            <Route
              path="/supply-chain/gray-market-requests"
              element={<GrayMarketRequestsView />}
            />
            <Route
              path="/supply-chain/suppliers"
              element={
                <Suspense fallback={<LoadingTasks noun="the suppliers" />}>
                  <SuppliersView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/cold-call-log"
              element={
                <Suspense fallback={<LoadingTasks noun="the cold call log" />}>
                  <SupplierColdCallsView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/supplier/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the supplier" />}>
                  <SupplierDetailView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/supplier-contact/:contactId"
              element={
                <Suspense fallback={<LoadingTasks noun="this contact" />}>
                  <SupplierContactRedirect />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/supplier-issue/:issueId"
              element={
                <Suspense fallback={<LoadingTasks noun="this issue" />}>
                  <SupplierIssueRedirect />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/cost-impact-notices"
              element={
                <Suspense fallback={<LoadingTasks noun="the cost impact notices" />}>
                  <CostImpactNoticesView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/cost-impact-notice/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the cost impact notice" />}>
                  <CostImpactNoticeDetailView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/gray-market-request/:id"
              element={<GrayMarketRequestDetailView />}
            />
            <Route
              path="/supply-chain/mrb"
              element={
                <Suspense fallback={<LoadingTasks noun="the MRB register" />}>
                  <MrbView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/mrb/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this MRB entry" />}>
                  <MrbDetailView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/scns"
              element={
                <Suspense fallback={<LoadingTasks noun="SCNs" />}>
                  <ScnsView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/scns/documents"
              element={
                <Suspense fallback={<LoadingTasks noun="SCN documents" />}>
                  <ScnDocumentsView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/files"
              element={
                <Suspense fallback={<LoadingTasks noun="Supply Chain files" />}>
                  <SupplyChainFilesView />
                </Suspense>
              }
            />
            <Route
              path="/sales/application-photos"
              element={
                <Suspense fallback={<LoadingTasks noun="application photos" />}>
                  <ApplicationPhotosView />
                </Suspense>
              }
            />
            <Route
              path="/sales/documentation"
              element={
                <Suspense fallback={<LoadingTasks noun="Sales documentation" />}>
                  <SalesDocumentationView />
                </Suspense>
              }
            />
            <Route
              path="/supply-chain/scn/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="SCNs" />}>
                  <ScnDetailView />
                </Suspense>
              }
            />
            <Route
              path="/sales/open-orders"
              element={
                <Suspense
                  fallback={<LoadingTasks noun="the open orders reports" />}
                >
                  <OpenOrdersView />
                </Suspense>
              }
            />
            <Route
              path="/sales/open-orders/customers"
              element={
                <Suspense fallback={<LoadingTasks noun="the customer list" />}>
                  <OpenOrdersCustomersView />
                </Suspense>
              }
            />
            <Route
              path="/admin/notification-recipients"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="the recipient lists" />}>
                    <AdminNotificationRecipientsView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/open-orders-roles"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="the roles page" />}>
                    <AdminOpenOrdersRolesView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route
              path="/sales/quotes"
              element={
                <Suspense fallback={<LoadingTasks noun="quotes" />}>
                  <QuotesView />
                </Suspense>
              }
            />
            <Route
              path="/sales/quotes/customers"
              element={
                <Suspense fallback={<LoadingTasks noun="quote customers" />}>
                  <QuoteCustomersView />
                </Suspense>
              }
            />
            <Route
              path="/sales/quotes/roles"
              element={
                <Suspense fallback={<LoadingTasks noun="quote roles" />}>
                  <QuoteRolesView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing"
              element={
                <Suspense fallback={<LoadingTasks noun="pricing requests" />}>
                  <PricingRequestsView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing/request/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this request" />}>
                  <PricingRequestDetailView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing/new-products"
              element={
                <Suspense fallback={<LoadingTasks noun="worksheets" />}>
                  <NewProductPricingView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing/new-product/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this worksheet" />}>
                  <NewProductPricingDetailView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing/quotes"
              element={
                <Suspense fallback={<LoadingTasks noun="customer quotes" />}>
                  <CustomerQuotesView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing/quote/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this quote" />}>
                  <CustomerQuoteDetailView />
                </Suspense>
              }
            />
            <Route
              path="/sales/pricing/roles"
              element={
                <Suspense fallback={<LoadingTasks noun="pricing roles" />}>
                  <PricingRolesView />
                </Suspense>
              }
            />
            <Route
              path="/sales/quotes/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this quote" />}>
                  <QuoteDetailView />
                </Suspense>
              }
            />
            <Route
              path="/sales/customers"
              element={
                <Suspense fallback={<LoadingTasks noun="the customers" />}>
                  <CustomerNotesView />
                </Suspense>
              }
            />
            <Route
              path="/sales/customers/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the customer" />}>
                  <CustomerNoteDetailView />
                </Suspense>
              }
            />
            <Route path="/sales/visit-reports" element={<VisitReportsView />} />
            <Route
              path="/sales/visit-reports/calendar"
              element={<VisitReportsCalendarView />}
            />
            <Route
              path="/sales/visit-report/:id"
              element={<VisitReportDetailView />}
            />
            <Route path="/engineering/where-am-i" element={<WhereAmIView />} />
            <Route path="/engineering/ecns" element={<EcnsView />} />
            <Route path="/engineering/ecns/distribution" element={<EcnDistributionGroupsView />} />
            <Route path="/engineering/ecn/:id" element={<EcnDetailView />} />
            <Route
              path="/eirs"
              element={
                <RememberedViewRoute pair="eirs" boardPath="/eirs/kanban" carrySearch={eirFilterSearch}>
                  <EirsView />
                </RememberedViewRoute>
              }
            />
            <Route path="/eirs/kanban" element={<EirKanbanView />} />
            <Route path="/eir/:id" element={<EirDetailView />} />
            <Route
              path="/operations/tasks"
              element={
                <RememberedViewRoute
                  pair="operationsTasks"
                  boardPath="/operations/tasks/kanban"
                  carrySearch={filterSearch}
                >
                  <Suspense fallback={<LoadingTasks />}>
                    <OperationsListView />
                  </Suspense>
                </RememberedViewRoute>
              }
            />
            <Route
              path="/operations/tasks/kanban"
              element={
                <Suspense fallback={<LoadingTasks noun="the board" />}>
                  <OperationsKanbanView />
                </Suspense>
              }
            />
            <Route
              path="/operations/task/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this task" />}>
                  <OperationsDetailView />
                </Suspense>
              }
            />
            {/* CMMS — the maintenance module. React Router v6 ranks routes by
                specificity rather than declaration order, so the /board,
                /calendar, /dashboard, /schedules and /asset/:id children win
                over the bare /operations/maintenance regardless of where they
                sit; they are kept adjacent for readability, not correctness.

                /operations/maintenance-task/:id is a SEPARATE top-level path,
                NOT a child of /operations/maintenance — it is the contract
                KIND_SEGMENTS.maintenanceTask in lib/appUrl.ts hands to every
                notification email, so changing its shape breaks live links. */}
            <Route
              path="/operations/maintenance"
              element={
                <Suspense fallback={<LoadingTasks noun="the work orders" />}>
                  <MaintenanceListView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/board"
              element={
                <Suspense fallback={<LoadingTasks noun="the board" />}>
                  <MaintenanceBoardView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/calendar"
              element={
                <Suspense fallback={<LoadingTasks noun="the maintenance calendar" />}>
                  <MaintenanceCalendarView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/dashboard"
              element={
                <Suspense fallback={<LoadingTasks noun="the maintenance dashboard" />}>
                  <MaintenanceDashboardView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/schedules"
              element={
                <Suspense fallback={<LoadingTasks noun="the maintenance schedules" />}>
                  <PmLibraryView />
                </Suspense>
              }
            />
            {/* One schedule — where a PM schedule email's button lands (KIND_SEGMENTS.scheduledMaintenance). */}
            <Route
              path="/operations/maintenance/schedules/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the maintenance schedule" />}>
                  <PmLibraryView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/assets"
              element={
                <Suspense fallback={<LoadingTasks noun="the asset register" />}>
                  <MaintenanceAssetsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/reference-lists"
              element={
                <Suspense fallback={<LoadingTasks noun="the reference lists" />}>
                  <MaintenanceReferenceListsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance/asset/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this asset" />}>
                  <AssetDetailView />
                </Suspense>
              }
            />
            <Route
              path="/operations/maintenance-task/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this work order" />}>
                  <MaintenanceDetailView />
                </Suspense>
              }
            />
            <Route
              path="/drawing-logs"
              element={
                <Suspense fallback={<LoadingTasks noun="the drawing logs" />}>
                  <DrawingLogsView />
                </Suspense>
              }
            />
            {/* Chrome-less: the path ends in /print, which hides the header and
              footer (and skips the auth gate, since the tab is opened from an
              already-signed-in one). */}
            <Route
              path="/drawing-logs/:kind/:id/print"
              element={
                <Suspense fallback={<LoadingTasks noun="this drawing" />}>
                  <PrintDrawingSheetView />
                </Suspense>
              }
            />
            <Route
              path="/csa-listings"
              element={
                <Suspense fallback={<LoadingTasks noun="CSA listings" />}>
                  <CsaListingsView />
                </Suspense>
              }
            />
            <Route
              path="/engineering/parts"
              element={
                <Suspense fallback={<LoadingTasks noun="parts list" />}>
                  <PartsBookView />
                </Suspense>
              }
            />
            <Route
              path="/engineering/parts/search"
              element={
                <Suspense fallback={<LoadingTasks noun="parts" />}>
                  <PartsListView />
                </Suspense>
              }
            />
            <Route
              path="/engineering/parts/list/:prefix"
              element={
                <Suspense fallback={<LoadingTasks noun="parts" />}>
                  <PartsListView />
                </Suspense>
              }
            />
            <Route
              path="/engineering/parts/descriptions"
              element={
                <Suspense fallback={<LoadingTasks noun="description lists" />}>
                  <PartDescriptionOptionsView />
                </Suspense>
              }
            />
            <Route
              path="/engineering/parts/:kind/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="part" />}>
                  <PartDetailView />
                </Suspense>
              }
            />
            <Route
              path="/operations/teradyne"
              element={
                <Suspense fallback={<LoadingTasks noun="the Teradyne log" />}>
                  <TeradyneLogView />
                </Suspense>
              }
            />
            <Route
              path="/operations/teradyne/:kind"
              element={
                <Suspense fallback={<LoadingTasks noun="the list" />}>
                  <TeradyneRefListView />
                </Suspense>
              }
            />
            {/* Harness department (2026-10-27) — moved out of Operations. The
                old Harness Production Log paths redirect, query string kept,
                so bookmarks and shared filtered views still land. */}
            <Route path="/operations/harness-log" element={<MovedTo to="/harness/production-log" />} />
            <Route
              path="/operations/harness-log/part-numbers"
              element={<MovedTo to="/harness/production-log/part-numbers" />}
            />
            <Route
              path="/harness/production-log"
              element={
                <Suspense fallback={<LoadingTasks noun="the harness log" />}>
                  <HarnessProductionLogView />
                </Suspense>
              }
            />
            <Route
              path="/harness/production-log/part-numbers"
              element={
                <Suspense fallback={<LoadingTasks noun="the part numbers" />}>
                  <HarnessPartNumbersView />
                </Suspense>
              }
            />
            <Route
              path="/harness/crimp-checks"
              element={
                <Suspense fallback={<LoadingTasks noun="the crimp height checks" />}>
                  <CrimpChecksView />
                </Suspense>
              }
            />
            <Route
              path="/harness/crimp-checks/specs"
              element={
                <Suspense fallback={<LoadingTasks noun="the crimp specs" />}>
                  <CrimpSpecsView />
                </Suspense>
              }
            />
            <Route
              path="/harness/alert-recipients"
              element={
                <Suspense fallback={<LoadingTasks noun="who's notified" />}>
                  <HarnessAlertRecipientsView />
                </Suspense>
              }
            />
            {/* One check — the link in an out-of-spec email (lib/appUrl.ts crimpCheck). */}
            <Route
              path="/harness/crimp-checks/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the crimp height checks" />}>
                  <CrimpChecksView />
                </Suspense>
              }
            />
            <Route
              path="/harness/pull-tests"
              element={
                <Suspense fallback={<LoadingTasks noun="the pull tests" />}>
                  <PullTestsView />
                </Suspense>
              }
            />
            <Route
              path="/harness/pull-tests/specs"
              element={
                <Suspense fallback={<LoadingTasks noun="the pull test specs" />}>
                  <PullTestSpecsView />
                </Suspense>
              }
            />
            {/* One test — the link in a failed-pull email (lib/appUrl.ts pullTest). */}
            <Route
              path="/harness/pull-tests/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the pull tests" />}>
                  <PullTestsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/coating-checks"
              element={
                <Suspense fallback={<LoadingTasks noun="the coating checks" />}>
                  <CoatingChecksView />
                </Suspense>
              }
            />
            <Route
              path="/operations/coating-checks/specs"
              element={
                <Suspense fallback={<LoadingTasks noun="the coating specs" />}>
                  <CoatingSpecsView />
                </Suspense>
              }
            />
            {/* One check — the link in an out-of-spec email (lib/appUrl.ts coatingCheck). */}
            <Route
              path="/operations/coating-checks/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the coating checks" />}>
                  <CoatingChecksView />
                </Suspense>
              }
            />
            <Route
              path="/operations/shop-floor"
              element={
                <Suspense fallback={<LoadingTasks noun="the shop floor schedule" />}>
                  <ShopFloorView />
                </Suspense>
              }
            />
            <Route
              path="/operations/shop-floor/kiosk"
              element={
                <Suspense fallback={<LoadingTasks noun="the shop floor board" />}>
                  <ShopFloorKioskView />
                </Suspense>
              }
            />
            <Route
              path="/operations/shop-floor/settings"
              element={
                <Suspense fallback={<LoadingTasks noun="the shop floor settings" />}>
                  <ShopFloorSettingsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/shop-floor/build-requests"
              element={
                <Suspense fallback={<LoadingTasks noun="the build requests" />}>
                  <ShopFloorBuildRequestsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/shop-floor/:workCenter"
              element={
                <Suspense fallback={<LoadingTasks noun="the work center's schedule" />}>
                  <ShopFloorWorkCenterView />
                </Suspense>
              }
            />
            <Route
              path="/operations/alert-recipients"
              element={
                <Suspense fallback={<LoadingTasks noun="who's notified" />}>
                  <OperationsAlertRecipientsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/mcns"
              element={
                <Suspense fallback={<LoadingTasks noun="MCNs" />}>
                  <McnsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/mcns/settings"
              element={
                <Suspense fallback={<LoadingTasks noun="MCN settings" />}>
                  <McnSettingsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/mcns/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the MCN" />}>
                  <McnDetailView />
                </Suspense>
              }
            />
            {/* Human Resources — its own lazy bundle. Every screen sits behind
                HrAccessGate; the menu and Dashboard hide HR from anyone
                without an HR role. */}
            <Route path="/hr" element={<Navigate to="/hr/new-hires" replace />} />
            <Route
              path="/hr/new-hires"
              element={
                <Suspense fallback={<LoadingTasks noun="new hires" />}>
                  <NewHiresView />
                </Suspense>
              }
            />
            <Route
              path="/hr/new-hires/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the new hire" />}>
                  <NewHireDetailView />
                </Suspense>
              }
            />
            <Route
              path="/hr/access"
              element={
                <Suspense fallback={<LoadingTasks noun="HR access" />}>
                  <HrAccessView />
                </Suspense>
              }
            />
            <Route
              path="/operations/plant-map"
              element={
                <Suspense fallback={<LoadingTasks noun="the Plant Map" />}>
                  <PlantLayoutsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/plant-map/symbols"
              element={
                <Suspense fallback={<LoadingTasks noun="the symbol library" />}>
                  <PlantSymbolsView />
                </Suspense>
              }
            />
            <Route
              path="/operations/plant-map/roles"
              element={
                <Suspense fallback={<LoadingTasks noun="Plant Map roles" />}>
                  <PlantMapRolesView />
                </Suspense>
              }
            />
            <Route
              path="/operations/plant-map/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the layout" />}>
                  <PlantLayoutView />
                </Suspense>
              }
            />
            <Route
              path="/operations/plant-map/:id/edit"
              element={
                <Suspense fallback={<LoadingTasks noun="the layout editor" />}>
                  <PlantLayoutEditView />
                </Suspense>
              }
            />
            <Route
              path="/reports"
              element={
                <Suspense fallback={<LoadingTasks noun="the reports" />}>
                  <ReportsView />
                </Suspense>
              }
            />
            <Route
              path="/reports/teradyne-fpy"
              element={
                <Suspense fallback={<LoadingTasks noun="the Teradyne report" />}>
                  <TeradyneFpyReportView />
                </Suspense>
              }
            />
            <Route
              path="/reports/teradyne-defects"
              element={
                <Suspense fallback={<LoadingTasks noun="the Teradyne report" />}>
                  <TeradyneDefectBreakdownReportView />
                </Suspense>
              }
            />
            <Route
              path="/reports/digital-qc-fpy"
              element={
                <Suspense fallback={<LoadingTasks noun="the Digital QC report" />}>
                  <DigitalQcFpyReportView />
                </Suspense>
              }
            />
            <Route
              path="/reports/digital-qc-defects"
              element={
                <Suspense fallback={<LoadingTasks noun="the Digital QC report" />}>
                  <DigitalQcDefectBreakdownReportView />
                </Suspense>
              }
            />
            <Route
              path="/reports/ignition-qc-fpy"
              element={
                <Suspense fallback={<LoadingTasks noun="the Ignition QC report" />}>
                  <IgnitionQcFpyReportView />
                </Suspense>
              }
            />
            <Route
              path="/reports/ignition-qc-defects"
              element={
                <Suspense fallback={<LoadingTasks noun="the Ignition QC report" />}>
                  <IgnitionQcDefectBreakdownReportView />
                </Suspense>
              }
            />
            <Route
              path="/reports/kiosk"
              element={
                <Suspense fallback={<LoadingTasks noun="the kiosk view" />}>
                  <KioskReportsView />
                </Suspense>
              }
            />
            <Route
              path="/build-requests"
              element={
                <Suspense fallback={<LoadingTasks noun="build requests" />}>
                  <BuildRequestsView />
                </Suspense>
              }
            />
            <Route
              path="/build-request/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this build request" />}>
                  <BuildRequestDetailView />
                </Suspense>
              }
            />
            <Route
              path="/build-request-item/:itemId"
              element={
                <Suspense fallback={<LoadingTasks noun="this part" />}>
                  <BuildRequestItemRedirect />
                </Suspense>
              }
            />
            <Route
              path="/build-request-item/:itemId/print"
              element={
                <Suspense fallback={<LoadingTasks noun="this part" />}>
                  <PrintBuildRequestItemView />
                </Suspense>
              }
            />
            <Route
              path="/panels/projects"
              element={
                <PanelPreviewGate noun="panel projects">
                  <Suspense fallback={<LoadingTasks noun="panel projects" />}>
                    <PanelProjectsView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/projects/:id"
              element={
                <PanelPreviewGate noun="this panel project">
                  <Suspense fallback={<LoadingTasks noun="this panel project" />}>
                    <PanelProjectDashboardView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/orders"
              element={
                <PanelPreviewGate noun="panel orders">
                  <Suspense fallback={<LoadingTasks noun="panel orders" />}>
                    <PanelOrdersView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/order/:id"
              element={
                <PanelPreviewGate noun="this panel order">
                  <Suspense fallback={<LoadingTasks noun="this panel order" />}>
                    <PanelOrderDetailView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/tasks"
              element={
                <PanelPreviewGate noun="panel tasks">
                  <Suspense fallback={<LoadingTasks noun="panel tasks" />}>
                    <PanelTasksView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/task/:id"
              element={
                <PanelPreviewGate noun="this panel task">
                  <Suspense fallback={<LoadingTasks noun="this panel task" />}>
                    <PanelTaskDetailView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/capacity"
              element={
                <PanelPreviewGate noun="panel capacity">
                  <Suspense fallback={<LoadingTasks noun="panel capacity" />}>
                    <PanelCapacityView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/task-templates"
              element={
                <PanelPreviewGate noun="the standard tasks">
                  <Suspense fallback={<LoadingTasks noun="the standard tasks" />}>
                    <PanelTaskTemplatesView />
                  </Suspense>
                </PanelPreviewGate>
              }
            />
            <Route
              path="/panels/bom-builder"
              element={
                <Suspense fallback={<LoadingTasks noun="the BOM builder" />}>
                  <PanelBomBuilderView />
                </Suspense>
              }
            />
            <Route
              path="/panels/bom-builder/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="this BOM" />}>
                  <PanelBomBuilderView />
                </Suspense>
              }
            />
            <Route
              path="/panels/boms"
              element={
                <Suspense fallback={<LoadingTasks noun="saved BOMs" />}>
                  <PanelBomsView />
                </Suspense>
              }
            />
            <Route
              path="/panels/bom-parts"
              element={
                <Suspense fallback={<LoadingTasks noun="the BOM parts and kits" />}>
                  <PanelBomPartsView />
                </Suspense>
              }
            />
            <Route
              path="/panels/time-off"
              element={
                <Suspense fallback={<LoadingTasks noun="panel time off" />}>
                  <PanelTimeOffView />
                </Suspense>
              }
            />
            <Route
              path="/panels/qc-time-tracking"
              element={
                <Suspense fallback={<LoadingTasks noun="QC time entries" />}>
                  <QcTimeTrackingView />
                </Suspense>
              }
            />
            <Route
              path="/panels/qc-issues"
              element={
                <Suspense fallback={<LoadingTasks noun="Panel QC issues" />}>
                  <PanelQcIssuesView />
                </Suspense>
              }
            />
            <Route
              path="/panels/qc-issues/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="Panel QC issue" />}>
                  <PanelQcIssueEditorView />
                </Suspense>
              }
            />
            <Route
              path="/panels/qc-issues/:id/print"
              element={
                <Suspense fallback={<LoadingTasks noun="this Panel QC label" />}>
                  <PrintPanelQcIssueView />
                </Suspense>
              }
            />
            <Route
              path="/agenda"
              element={
                <Suspense fallback={<LoadingTasks noun="your agenda" />}>
                  <AgendaView />
                </Suspense>
              }
            />
            <Route
              path="/feature-requests"
              element={
                <Suspense fallback={<LoadingTasks noun="feature requests" />}>
                  <FeatureRequestsView />
                </Suspense>
              }
            />
            <Route
              path="/feature-request/:id"
              element={
                <Suspense fallback={<LoadingTasks noun="the request" />}>
                  <FeatureRequestDetailView />
                </Suspense>
              }
            />
            <Route
              path="/admin/panel-projects"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="the admin page" />}>
                    <AdminPanelProjectsView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/panel-roles"
              element={
                <RequireAdmin>
                  <Suspense fallback={<LoadingTasks noun="the admin page" />}>
                    <AdminPanelRolesView />
                  </Suspense>
                </RequireAdmin>
              }
            />
            <Route path="/about" element={<AboutView />} />
            <Route path="/manual" element={<ManualView />} />
            {/* Dev-only: import.meta.env.DEV is `false` in a production build, so
                this route never renders (and the URL 404s to "/") once deployed —
                see CLAUDE.md's Panel QC printing section for what this is for. */}
            {import.meta.env.DEV && (
              <Route
                path="/dev/qz-print-test"
                element={
                  <Suspense fallback={<LoadingTasks noun="the QZ print test page" />}>
                    <DevQzPrintTestView />
                  </Suspense>
                }
              />
            )}
            {import.meta.env.DEV && (
              <Route
                path="/dev/shop-floor-lock-test"
                element={
                  <Suspense fallback={<LoadingTasks noun="the lock test page" />}>
                    <DevShopFloorLockTestView />
                  </Suspense>
                }
              />
            )}
            {import.meta.env.DEV && (
              <Route
                path="/dev/email-grouping-test"
                element={
                  <Suspense fallback={<LoadingTasks noun="the email grouping test page" />}>
                    <DevEmailGroupingTestView />
                  </Suspense>
                }
              />
            )}
            {import.meta.env.DEV && (
              <Route
                path="/dev/fabric-test"
                element={
                  <Suspense fallback={<LoadingTasks noun="the Fabric test page" />}>
                    <DevFabricTestView />
                  </Suspense>
                }
              />
            )}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </RouteErrorBoundary>
      </main>
      {!hideChrome && <Footer />}
      {!hideChrome && <ToastContainer />}
    </div>
  );
}

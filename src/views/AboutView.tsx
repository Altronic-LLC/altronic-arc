import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Info,
  RefreshCw,
  Users,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { CURRENT_VERSION } from "@/data/changelog";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { DIRECTORY_KEY, useDirectoryDiagnostics } from "@/hooks/useDirectory";
import { grantDirectoryAccess } from "@/api/directory";
import { cn } from "@/lib/cn";
import { ErDiagram } from "@/components/ErDiagram";
import type { ErConnection, ErGroup, ErTable } from "@/lib/erLayout";
// =============================================================================
// About page — high-level system map.
//
// IMPORTANT: this page is the source of truth for "how does this app fit
// together." If you add a view, route, hook category, API surface, or
// SharePoint list, edit the data arrays below in the same commit.
//
// We used to render this with Mermaid; the parser kept tripping over any
// shape that mixed quotes, parens, or <br/> tags. Replaced with a hand-laid
// HTML + Tailwind layout — same information, easier to read, and zero
// chance of "syntax error in text" on the live page.
// =============================================================================

/**
 * Visual palette — kept in one place so colour stays consistent across both
 * diagrams. Each kind maps to a Tailwind class set (border + background +
 * text) tuned for both light and dark themes.
 */
const PALETTE = {
  ui: "border-cooper-red/40 bg-cooper-red/15 text-fg",
  auth: "border-superior-blue/40 bg-superior-blue/15 text-fg",
  gateway: "border-superior-blue/40 bg-superior-blue/10 text-fg",
  list: "border-cooper-green/40 bg-cooper-green/15 text-fg",
  mock: "border-border bg-surface-2 text-fg-muted",
  entity: "border-cooper-red/40 bg-cooper-red/15 text-fg",
  shared: "border-superior-blue/40 bg-superior-blue/15 text-fg",
} as const;

type PaletteKey = keyof typeof PALETTE;

interface NodeSpec {
  label: string;
  /** Optional second line — a short subtitle in muted text. */
  hint?: string;
  palette: PaletteKey;
}

// =============================================================================
// System flow tiers — top-down, browser at the top, SharePoint at the bottom.
// =============================================================================

interface Tier {
  label: string;
  nodes: NodeSpec[];
}

const SYSTEM_TIERS: Tier[] = [
  {
    label: "User",
    nodes: [{ label: "User in browser", hint: "altronic-llc.github.io", palette: "ui" }],
  },
  {
    label: "React SPA",
    nodes: [
      { label: "Views", hint: "Dashboard · My Agenda (your tasks + EIRs coming due) · List · Kanban · Detail · EIRs · Test Sheets · Project Folders · CSA Listings · Parts List (Parts Book · lists · Global Search · part page · description lists) · Drawing File Logs · Digital QC · Ignition QC · Coil Defect Log · Potting Sample Log · Visit Reports (list + calendar) · QC Time Tracking · QC Forms (landing + one form engine; QCFRM-012 CPU-95, GET-1 GE ECU and QCFRM-035 Series X log sheets) · Quality Fixture Log (list · fixture page · roles) · Panel QC Issue Tracker · Open Orders Report · Sales Documentation · Application Photos · Insourcing Quotes (list · worksheet · customers · roles) · Pricing (calculator on the Pricing bar · requests · request · new product worksheets · customer quotes · roles) · Gray Market Requests · MRB · SCNs (+ SCN Documents library) · Supply Chain Files · Where Am I? · ECNs (incl. the MFGFRM-038 checklist) · FAITs · ARC Feature Requests · Drawing Work Sheet (print) · Admin (incl. Quick Links, Parts Roles)", palette: "ui" },
      { label: "React Query hooks", hint: "useTasks · useEirs · useAgenda · useOpenItems · useTestSheets · useBuildRequests · useCommentMirror · useCsaListings · useQualityFixtures · useQualityFixtureRoles · useAltronicParts · usePartsRoles · useDatasheet · useComponentDescriptionOptions · useDrawingLogs · useDigitalQc · useIgnitionQc · useCoilsQc · usePottingSampleLog · useVisitReports · useQcTimeTracking · useQcForms · usePanelQcIssues · useOpenOrdersReports · useOpenOrdersCustomers · useQuotes · useQuoteAssemblies · useQuoteCustomers · useQuoteRoles · useQuotePdf · usePricingRequests · usePricingRoles · usePricingLookup · useNewProductPricing · useCustomerQuotes · useGrayMarketRequests · useMrb · useWhereAmI · useEcns · useEcnChecklists · useEcnDistributionGroups · useFaits · useCustomerNotes · useCustomerContacts · useSpecialPricing · useCapacity · useSuppliers · useSupplierContacts · useSupplierIssues · useSupplierPerformance · useSapEmployees · useSupplierColdCalls · useCostImpactNotices · useScns · useScnDocuments · useSupplyChainFiles · useSalesDocumentation · useApplicationPhotos · useFeatureRequests · useBusinessItIssues · useAdmins · useEirRoles · useQuickLinks · useListAccess · useTaskFiles · useTaskLinkedFiles · useProjectFolders", palette: "ui" },
      { label: "API layer", hint: "src/api/tasks · appAccess · eirs · testSheets · buildRequests · buildRequestItems · commentMirror · csaListings · altronicParts · altronicComponents · partsListShared · partsRoles · datasheets · componentDescriptionOptions · drawingLogs · digitalQc · ignitionQc · coilsQc · pottingSampleLog · visitReports · qcForms · qcFormLists · qualityFixtures · qualityFixtureRoles · panelQcIssues · openOrdersFiles · openOrdersCustomers · openOrdersRoles · quotes · quoteAssemblies · quoteCustomers · quoteRoles · quoteRevisions · quotePdfFiles · pricingRequests · pricingHistory · pricingRoles · pricingLookup (SAP via Fabric — the Calculator cost, the part lookup and the customer search are live, the rest not wired yet) · newProductPricing · newProductSubAssemblies · customerQuotes · grayMarketRequests · mrb · whereAmI · ecns · ecnChecklists · ecnDistributionGroups · faits · customerNotes · customerContacts · specialPricing · capacity · suppliers · supplierContacts · supplierIssues · supplierPerformance (SAP via Fabric, read-only) · sapEmployees (SAP's employee list via Fabric, read-only) · supplierColdCalls · costImpactNotices · scns · driveLibrary · scnDocuments · supplyChainFiles · salesDocumentation · applicationPhotos · featureRequests · githubIssues (BusinessIT issues via api.github.com, with the person's own token) · autoWatch · panelOrders · panelTasks · admins · eirRoles · panelRoles · quickLinks · directory · siteUsers · projectFiles · taskLinkedFiles · attachments · email · mailTips (who is out of office, Graph getMailTips) · errorReport · editFailureReport", palette: "ui" },
      {
        label: "Open Orders Report (lazy-loaded)",
        hint: "OpenOrdersView · OpenOrdersCustomersView — reads a raw SAP extract in the browser and writes a branded master dashboard plus one workbook per managed customer into SharePoint. ExcelJS (~950KB) is dynamically imported on first use so it never lands in the main chunk.",
        palette: "ui",
      },
      {
        label: "Build Requests (lazy-loaded)",
        hint: "BuildRequestsView · BuildRequestDetailView — a master-detail pair: the Tracker header list + any number of parts from the Items list, joined by BuildRequestNo. A request can be raised FROM a task (Create Build Request on the task page), which writes TaskReference and carries the task's discussion across; the task side of that link is derived from this column, not stored on the Task list. It can also be raised FROM an EIR, Gray Market request or FAIT (EIRReference / FAITReference lookups, GrayMarketRequestId number), each record's side derived the same way, with its part added as the first part and its comments copied once. Once linked the two share one comment thread: a comment on either is COPIED to the other, and a comment on a part is copied to both carrying an origin banner that links back to the part. Own code-split chunk.",
        palette: "ui",
      },
      {
        label: "Reports (lazy-loaded)",
        hint: "ReportsView · TeradyneFpyReportView · TeradyneDefectBreakdownReportView · DigitalQcFpyReportView · DigitalQcDefectBreakdownReportView · IgnitionQcFpyReportView · IgnitionQcDefectBreakdownReportView · KioskReportsView — a small area of FIXED, code-defined KPI dashboards (a landing page + one card per registered report in lib/reports.ts — a trend chart AND a defect-breakdown donut for each of Teradyne, Digital QC and Ignition QC, six reports total), deliberately not a dashboard-builder UI. Every report shares components/ReportPageShell (a content-agnostic page shell — header, one card, \"Updated <time>\" note) plus either components/MonthlyFpyChart (a hand-rolled SVG stacked-bar-plus-FPY%-line chart) or components/DefectBreakdownDonut (a hand-rolled SVG donut for the latest month's total + category breakdown) — no charting library dependency either way. lib/monthlyYield is the shared month-bucketing + category-breakdown engine (MonthlyFpy, CategoryBreakdown, trailingMonths, bucketMonthlyYield, monthlyQuantityYield, categoryBreakdown). Teradyne reads the Operations bundle's own Teradyne Log data (useTeradyneMonthlyFpy in hooks/useTeradyne.ts) via lib/teradyneFpy's batch-total-vs-defect-row split and remark-based defect grouping; Digital QC and Ignition QC instead fan out across 18 and 36 per-product-family SharePoint lists respectively (useAllDigitalQcRecords/useAllIgnitionQcRecords, via useQueries) since neither has one single list, grouping defects by 14 fixed named categories. KioskReportsView (/reports/kiosk) cycles all six on a 60s timer for an unattended monitor — trend chart then that source's Defect Breakdown, source by source — chrome-less the same way a /print route is. Own code-split chunk.",
        palette: "ui",
      },
      {
        label: "Operations department (lazy-loaded bundle)",
        hint: "ShopFloorView · ShopFloorWorkCenterView · ShopFloorKioskView (chrome-less 1920×1080 board, ?wc=; badge check against tbl_arc_employees; Start / Finish write SFB Claims; closes claims past their work center's limit) · ShopFloorSettingsView (ARC admins: the close per work center, areas, release; area supervisors: their areas' open jobs + release) · ShopFloorOrderTree (a work center's or an area's Orders view: each order's whole route from the schedule + SAP confirmations, lib/shopFloorOrderTree) · ShopFloorBuildRequestsView (/operations/shop-floor/build-requests: every build-request order → its steps, from Fabric's build_request_ops, open steps' live status by the kiosk's rule; ARC admins and a build-request area's supervisors only) (useShopFloor · useShopFloorClaims · useShopFloorSettings · useShopFloorAreas · useShopFloorRisk · api/shopFloorClaims · api/shopFloorSettings · api/shopFloorAreas · api/shopFloor — SAP open operations from Fabric, read-only · lib/shopFloor + plantTime + shopFloorCleanup + shopFloorShifts + shopFloorRisk + shopFloorAreas + shopFloorBuildRequests: status, order priority (HOT first; M orders hidden on the kiosks), late bands, at risk (the order's work left against working time from SAP's factory calendar and the shifts), next up, plant-local times, when a claim is left running, which work centers each supervisor sees) · OperationsListView · OperationsKanbanView · OperationsDetailView · AdminOperationsProjectsView · TeradyneLogView · TeradyneRefListView · McnsView · McnDetailView · McnSettingsView · PlantLayoutsView · PlantLayoutView · PlantLayoutEditView · PlantSymbolsView · PlantMapRolesView · CoatingChecksView · CoatingSpecsView · OperationsAlertRecipientsView — useOperationsTasks · useTeradyne · useMcns · useMcnRoles · usePlantLayouts · usePlantMapRoles · useCoatingChecks · useOperationsAlertRecipients — api/operationsTasks · operationsProjects · operationsEquipment · teradyneLog · teradyneRefs · mcns · mcnRoles · plantLayouts · layoutComponents · plantLayoutFiles · plantMapRoles · coatingChecks · coatingSpecs · operationsAlertRecipients — lib/mcnWorkflow (Draft → Submitted → Approved → Implemented, or Rejected; content locks once submitted) · mcnRoles (member / approver / admin) · mcnAlerts · plantEditor (the layout editor's undo-able edits, snapping, placing) · plantGeometry (placed items as rotated rectangles or their real outlines; overlap, wall and keep-out checks) · plantSvg (walls drawings and symbols sanitised, drawn only as images) · plantPublishFiles (a published layout's composite SVG and tags CSV for Power BI) · plantSymbolImport (a new symbol from an SVG, a DXF or a traced picture) · plantMapRoles (editor / admin) · coatingCheck (coating thickness from three uncoated + three coated readings in mm or in, ÷ coated sides, judged in the spec's own unit; mm, in and mils shown) · coatingAlerts. Own site (PMO), own code-split chunk; no imports from the Engineering views/hooks above. The CMMS below is part of this same bundle.",
        palette: "ui",
      },
      {
        label: "Human Resources (lazy-loaded)",
        hint: "NewHiresView · NewHireDetailView (+ NewHireSapCheck) · HrAccessView — useNewHires · useHrRoles · useSapEmployees — api/newHires · hrRoles · sapEmployees (SAP's employee list through Fabric, read-only) — lib/newHire (display name and email from the names, the four kick-off steps, status derived from them) · newHireMapper · newHireAlerts (SAP, IT and the manager on submit; submitter and manager when ready; SAP, IT and the manager on cancel — no personal identifiers in any email) · hrRoles (one tag per app; no role = HR hidden from the menu and the Dashboard; an ARC admin manages the list but can't read new hires). lib/sapEmployees (is the hire in SAP: by EMP number, else by name; a shared name is listed, never guessed). Own site (AltronicPC-ARCConnection), a quiet site. Own code-split chunk.",
        palette: "ui",
      },
      {
        label: "Harness department (lazy-loaded)",
        hint: "HarnessProductionLogView · HarnessPartNumbersView · CrimpChecksView · CrimpSpecsView · PullTestsView · PullTestSpecsView · HarnessAlertRecipientsView — useHarnessProductionLog · useCrimpChecks · usePullTests · useMark10Tester · useHarnessAlertRecipients — api/harnessProductionLog · harnessPartNumbers · crimpChecks · crimpSpecs · crimpMachines (its own read of the asset register's presses — no Operations import) · pullTests · pullTestSpecs · mark10Serial (Web Serial, the tester over USB) · harnessAlertRecipients — lib/crimpCheck (limits inclusive, any reading out = out of spec) · crimpMachines (presses in a Harness location, plus SCHCC36S by name; a spec with no machine is offered on every press) · crimpAlerts · pullTest (a pull at the minimum passes) · mark10 · pullTestAlerts · harnessPartRequest. Who is emailed is a list ARC admins edit, not a variable. Moved out of Operations 2026-10-27; same PMO site, own menu group and Dashboard section.",
        palette: "ui",
      },
      {
        label: "Maintenance / CMMS (Operations, lazy-loaded)",
        hint: "MaintenanceListView · MaintenanceBoardView · MaintenanceCalendarView · MaintenanceDashboardView · PmLibraryView · AssetDetailView · MaintenanceAssetsView (the asset register — inside the module at /operations/maintenance/assets, NOT under /admin, but locked to maintenance admins) · MaintenanceReferenceListsView (Departments & Locations — inside the module at /operations/maintenance/reference-lists, NOT under /admin, locked to maintenance admins; moved out of /admin/* on 2026-09-01 so a maintenance admin who isn't also an app-wide ARC admin can reach it) · MaintenanceDetailView · AdminMaintenanceRolesView — useMaintenanceTasks · useScheduledMaintenance · useEquipment · useMaintenanceFilters · useMaintenanceRoles · useMaintenanceReferenceLists — api/maintenanceTasks · scheduledMaintenance · operationsEquipment · maintenanceRoles · maintenanceReferenceLists (one parametrised module over Maintenance Departments and Maintenance Locations) — lib/maintenanceSchedule (the recurrence projection engine — the date path AND the run-hours meter path, which answers due / not due / CAN'T TELL rather than a bare boolean, because a missing or stale hourmeter reading means a PM that can never come due) · maintenanceCalendar · maintenanceMetrics · maintenanceFilters · maintenanceRoles (the two-level tech / admin gates, which replaced the old assignee-only completion rule; manageAssetsGate now covers all three of the asset register, departments and locations, asked in each view AND inside every mutationFn) · assetRegister (the register's gap rule, filters and diffed write payload) · maintenanceReferences (picker options, grouping keys and the duplicate hint) · workOrderNumber. Same PMO site and same bundle as the Operations tasks it sits beside. The work-order detail route is /operations/maintenance-task/:id — a top-level path, NOT a child of /operations/maintenance, because it is the segment lib/appUrl.ts hands to every notification email.",
        palette: "ui",
      },
      {
        label: "Supply Chain department",
        hint: "GrayMarketRequestsView · GrayMarketRequestDetailView — useGrayMarketRequests — api/grayMarketRequests. The list lives on the PMO site (where it has always been), but the feature is Supply Chain's: it appears under Supply Chain only.",
        palette: "ui",
      },
      {
        label: "MRB (lazy-loaded)",
        hint: "MrbView · MrbDetailView — useMrb — api/mrb. Material Review Board, on the PMO site like Gray Market Requests. 2,960 rows of which only ~97 are live: field_12 (\"Data Format\") splits the live register from the retained Excel history, and the view opens on the live entries still waiting on a disposition.",
        palette: "ui",
      },
      {
        label: "Cost Impact Notices (lazy-loaded)",
        hint: "CostImpactNoticesView · CostImpactNoticeDetailView — useCostImpactNotices — api/costImpactNotices. List lives on the ALTRONICSALESTEAM site (Sales), same pattern as Gray Market Requests on PMO: the feature is Supply Chain's, the list just isn't on a Supply Chain site.",
        palette: "ui",
      },
      {
        label: "SCNs — Supply Chain Notices (lazy-loaded)",
        hint: "ScnsView · ScnDetailView · ScnFormModal — useScns — api/scns — lib/scnFields (every column declared once, the grayMarketFields shape) · scnMapper · scnNumber (the YYYY-NNNN global sequence). The SCN Dashboard list lives on the SCN SUBSITE of ALTRONICSALESTEAM (a Sales site collection, so it shares salesTeam's grant — exactly like the CRM's OrderEntry subsite); the feature is Supply Chain's and appears under Supply Chain only. Routes /supply-chain/scns and /supply-chain/scn/:id. ScnDocumentsView (/supply-chain/scns/documents?folder=) — useScnDocuments — api/scnDocuments: a browser over the SCN subsite's default Documents library (Graph drive) — breadcrumb, new folder (conflictBehavior fail), upload (uploadToDriveTarget, rename), Edit in Office for the web, download, rename (PATCH, conflictBehavior fail) and delete (to the site recycle bin, 93 days).",
        palette: "ui",
      },
      {
        label: "SRM Tool (lazy-loaded)",
        hint: "SuppliersView · SupplierDetailView · SupplierContactRedirect · SupplierIssueRedirect · SupplierColdCallsView — useSuppliers · useSupplierContacts · useSupplierIssues · useSupplierPerformance · useSupplierColdCalls · useSupplierDocuments — api/suppliers · supplierContacts · supplierIssues · supplierPerformance · supplierColdCalls · supplierDocuments. A supplier's Documents (NDA, W-9, Liability Certification, Quality Certifications, Miscellaneous) are folders in the Supplier Documents library. SAP's quality notifications (vendor complaints) are read from Fabric's tbl_arc_vendor_qm_notifications, matched on BP number, reloaded nightly. The Cold Call Log (/supply-chain/cold-call-log) is a plain table of suppliers we don't buy from yet, edited in a form; it links to nothing. Own site (PMO); performance scores read from SAP through Fabric, matched on BP number, falling back to the scores typed into the list. Suppliers List is the anchor; Contacts and Issue Tracker render as expandable inline cards on a supplier's own page, the same pattern Build Request Items use, because both need their own comment thread, watchers and attachments.",
        palette: "ui",
      },
      {
        label: "Customer Service / Sales department",
        hint: "VisitReportsView · VisitReportsCalendarView · VisitReportDetailView — useVisitReports · useVisitReportFilters — api/visitReports. Own site (ALTRONICSALESTEAM). List and calendar are two views of one filtered set (lib/visitReportFilters). Sales-only: no other department reads it, and it imports nothing from another department.",
        palette: "ui",
      },
      {
        label: "CRM Tool (lazy-loaded)",
        hint: "CustomerNotesView · CustomerNoteDetailView — useCustomerNotes · useCustomerContacts · useSpecialPricing · useCapacity — api/customerNotes · customerContacts · specialPricing · capacity. Own site (salesOrderEntry, the ALTRONICSALESTEAM/OrderEntry subsite). Customer Notes is the anchor; Contacts, Special Pricing and Capacity are shown on a customer's own detail page rather than as top-level screens.",
        palette: "ui",
      },
      {
        label: "Insourcing Quotes (lazy-loaded)",
        hint: "QuotesView · QuoteDetailView · QuoteCustomersView · QuoteRolesView · QuotesNav + the Quote form modals · QuoteLinksPanel (Engineering / Operations task and project links) · QuoteToTaskModal + useQuoteToTask + lib/quoteToTask (a Won quote → an Engineering / Operations task; the two then share one comment thread) · QuoteAlternatesCard (the page-two Alternates table — three manufacturer / part # / lead time options + a reason per row, pasted from Excel) — useQuotes · useQuoteAssemblies · useQuoteCustomers · useQuoteRoles · useQuotePdf — api/quotes · quoteAssemblies · quoteCustomers · quoteRoles · quoteRevisions (New rev: copies header, lines, comments and attachments) · quotePdfFiles (Save to folder, General/IC Quotes on the PMO library, rename on clash) — lib/quotePricing (a line's final material × (1 + overhead%) + labor; its ONE target GM prices it; breaks; WEIGHTED quote GM) · quoteMoney (2-decimal display) · sapPartNumber (####-####-##) · quoteRoles (viewer / quoter / manager; no role = no access) · quoteNumber (IQ-CODE-####-R#, global sequence) · quoteCustomerCode · quotePdfModel (the customer-facing shape that cannot carry cost) · quotePdf (jsPDF + AutoTable, dynamically imported) · quoteMapper. Routes /sales/quotes, /sales/quotes/:id, /sales/quotes/customers, /sales/quotes/roles. Four lists on Altronic_PMO; cost and margin are hidden from viewers in the UI only — SharePoint list permissions are the real boundary.",
        palette: "ui",
      },
      {
        label: "Pricing (lazy-loaded)",
        hint: "PricingRequestsView · PricingRequestDetailView · NewProductPricingView · NewProductPricingDetailView · CustomerQuotesView · CustomerQuoteDetailView · PricingRolesView + pricingAtoms (PricingNav) · PricingTour · PricingWorkbench · PricingRequestFormModal · SapCustomerPicker · NewWorksheetFormModal · SubAssemblyCard · QuoteLineModal — usePricingRequests · usePricingRoles · usePricingLookup · useNewProductPricing · useCustomerQuotes — api/pricingRequests · pricingHistory · pricingRoles · newProductPricing · newProductSubAssemblies · customerQuotes · pricingLookup (the ONE seam to SAP, the Fabric warehouse; every lookup live from ARC's tbl_arc_* tables) — lib/pricingMath (list from target GM ÷ distributor discount, whole dollar; base GM at the distributor price; customer price = distributor price; MPG + family comparables; BOM cost; breaks) · pricingRoles (requester / manager / admin; no role = no access) · pricingHistory · pricingNumber · pricingMapper · pricingAlerts · pricingPdf (a model that cannot carry cost) · subAssemblyCsv · customerQuotes · worksheetExcel. Routes under /sales/pricing. Six lists on ALTRONICSALESTEAM with UNIQUE permissions — the cost lists ARE the boundary.",
        palette: "ui",
      },
      {
        label: "Panels department (lazy-loaded bundle)",
        hint: "PanelProjectsView · PanelProjectDashboardView (read-only, lib/panelProjectDashboard) · PanelOrdersView · PanelOrderDetailView · PanelTasksView · PanelTaskDetailView · PanelCapacityView · PanelTimeOffView · PanelTaskTemplatesView · PanelBomBuilderView · PanelBomsView · PanelBomPartsView · QcTimeTrackingView · PanelQcIssuesView · AdminPanelProjectsView · AdminPanelRolesView — usePanelOrders · usePanelTasks · usePanelTimeOff · usePanelOrderTasks · usePanelTaskTemplates · usePanelSettings · usePanelBom · useQcTimeTracking · usePanelQcIssues · usePanelRoles — api/panelOrders · panelTasks · panelTimeOff · panelTaskTemplates · panelSettings · panelBomParts · panelBoms · panelBomCosts (SAP cost via Fabric, read-only) · panelProjects · panelRoles · qcTimeTracking · panelQcIssues. All Panel features use ALTRONICPANELTEAM. Capacity runs on the SHARED lib/capacity + CapacityGrid through a Panels adapter (lib/panelCapacity), ready for Engineering/Operations. Own code-split chunk; no cross-department imports.",
        palette: "ui",
      },
    ],
  },
  {
    label: "Auth & transport",
    nodes: [
      { label: "MSAL Entra ID", hint: "Sites.Selected · Mail.Send.Shared · User.ReadBasic.All (tenant directory, optional) · MailTips.ReadBasic.Shared (out of office, optional) · AllSites.Manage (optional)", palette: "auth" },
      { label: "Microsoft Graph v1.0", hint: "Lists, items, drives, users, mail", palette: "gateway" },
      { label: "SharePoint REST", hint: "List-item attachments (Task, EIR, Operations Task, Maintenance work order, Equipment asset, Panel Order, Visit Report, Gray Market Request, MRB entry, Cost Impact Notice, SCN, Quote) + site-user resolution — optional", palette: "gateway" },
      { label: "Mock store", hint: "in-memory + localStorage (demo mode)", palette: "mock" },
      { label: "Shared mailbox", hint: "@-mention + change notifications, and edit-failure recovery emails", palette: "mock" },
    ],
  },
  {
    label: "SharePoint storage",
    nodes: [
      { label: "Project Task List", palette: "list" },
      { label: "Projects", palette: "list" },
      { label: "Test Results", palette: "list" },
      { label: "EIRs", palette: "list" },
      { label: "Admins", palette: "list" },
      { label: "EIR Roles", hint: "engineer / supply-chain field permissions", palette: "list" },
      { label: "Quick Links", hint: "Engineering site — admin-managed external-link buttons shown above each Dashboard department's cards; Department is a code-level enum (DASHBOARD_DEPARTMENTS) matched to the Dashboard's own section titles, and SortOrder is admin-set per department", palette: "list" },
      { label: "CSA Listings", hint: "Engineering site — CSA certification files; Title is the File Number, admin-only writes", palette: "list" },
      { label: "Altronic Part List", hint: "Engineering site — ~14,000 part numbers (every non-HCO prefix); Title is the Altronic Part #; new parts go Pending SAP → Approved", palette: "list" },
      { label: "Altronic Component List", hint: "Engineering site — ~3,900 HCO components (601/611 TH, 701/711/712 SMT, 722/723 Controlled Parts) with ratings; Engineering Review → SAP → Approved", palette: "list" },
      { label: "Parts Roles", hint: "Engineering site — who may add, edit and approve parts (editor / HCO editor / reviewing engineer / SAP admin); unset = read-only", palette: "list" },
      { label: "Component Description Options", hint: "Engineering site — the Description / Type dropdowns for a new component, plus the control categories for 722/723 (Controlled Parts); managed by the SAP admin and reviewing engineers", palette: "list" },
      { label: "Digital QC product-family lists (18)", hint: "Engineering site — one list per product family; shared defect-log fields, with Pyrometer monthly EndSN tracking", palette: "list" },
      { label: "Ignition QC product-family lists (36)", hint: "Engineering site — one list per product family; same shared defect-log fields as Digital QC", palette: "list" },
      { label: "QCCoils", hint: "Engineering site — coil production defect log; named defects are number columns and OtherFaultTable stores selected Other defects with their counts and comments as JSON", palette: "list" },
      { label: "CoilPN / CoilOtherFaultList", hint: "Engineering site — editable reference lists for the Coil Defect Log part-number and Other-defect pickers", palette: "list" },
      { label: "CAD / CCC / CEC Drawings", hint: "Engineering site — drawing registers; a 16-slot change log across 48 CH_* columns", palette: "list" },
      { label: "Engineering Sketches", hint: "Engineering site — sketch register; own columns, no change log", palette: "list" },
      { label: "Documents library", hint: "General/Project Folders/* on Engineering — task & comment files land here; plus the SCN subsite's Documents library, browsed from SCN Documents; plus General/Supply Chain Files on Altronic_PMO, browsed from Supply Chain Files (the same folder browser as SCN Documents, rooted at that folder); plus Main Channel in the ALTRONICSALESTEAM/AltronicDocumentation library, browsed from Sales Documentation (the same folder browser); plus General/A-Application Photos in the ALTRONICSALESTEAM library, browsed from Application Photos (the same folder browser, with a camera button on phones and iPads); plus General/IC Quotes on Altronic_PMO, where Insourcing Quotes saves a customer PDF on request (never overwritten, never created by ARC)", palette: "list" },
      { label: "List-item attachments", hint: "SharePoint REST · per-item files on Tasks, EIRs, CSA Listings and more", palette: "list" },
      { label: "Operations Task List", hint: "Altronic_PMO site — separate from Engineering's Task List. Carries a Maintenance Task Reference column: set when a task has been promoted to a CMMS work order, and non-empty means it can't be promoted again", palette: "list" },
      { label: "Operations Projects", hint: "Altronic_PMO site — Operations' own parent-project reference list", palette: "list" },
      { label: "Altronic Equipment List", hint: "Altronic_PMO site — the plant's asset register, 378+ rows. Started life as a read-only name picker for Operations tasks; the CMMS reads and edits the whole record (nameplate, criticality, asset status, department/location lookups, ParentAsset self-lookup, warranty, hourmeter reading, responsible tech) and hangs each machine's manuals off it as attachments. ARC can create a new row (added 2026-09-01) — still no delete; a retired machine is Asset Status = Retired, since work orders and PM schedules point at the row", palette: "list" },
      { label: "Altronic Maintenance Tasks", hint: "Altronic_PMO site — CMMS work orders. Three single lookups (Equipment, Scheduled Maintenance, Operations Task) and three single person columns, all of which Graph returns as bare lookupIds. Due Status is read and shown but NEVER written: a Power Automate flow owns it", palette: "list" },
      { label: "Maintenance Roles", hint: "Altronic_PMO site — who may close out a work order, log a PM, and own the PM schedules and asset register. Title is an email and Roles carries two level tags (tech / admin), the EIR Roles shape with its own namespace. Roles is a CHOICE column whose single-vs-multi shape is unconfirmed, so api/maintenanceRoles.ts parses every shape Graph could return (CSV string, string array, bare string) and negotiates the write shape rather than depending on one. It has NO default list id: setting VITE_SP_MAINTENANCE_ROLES_LIST_ID is what switches gating on, so until it is set everyone signed in keeps what they can do today", palette: "list" },
      { label: "Maintenance Departments / Maintenance Locations", hint: "Altronic_PMO site — the two admin-managed reference lists behind every Department and Location field in the CMMS. They REPLACED choice columns on 2026-08-28: a choice column's allowed values live in the column definition, so adding one needed site-manage rights ARC has never had, while adding a lookup value is a list-item write Sites.Selected already allows. Title / Active / Note, managed at /operations/maintenance/reference-lists by a maintenance admin (moved out of /admin/* on 2026-09-01). No delete — a value hundreds of rows point at is retired, not removed. The Equipment List still carries its old Department / Location choice columns as a rollback path and reads them as a fallback; the two work-order lists never had them, and selecting one there 400s the whole read", palette: "list" },
      { label: "Scheduled Maintenance", hint: "Altronic_PMO site — the recurring PM rules the calendar projects from. Fixed, Floating or Hourmeter basis, an interval + unit, grace and lead days. Hourmeter is due at a run-hours READING rather than a date (LastCompletedHours / NextDueHours, against the asset's CurrentMachineHours) and reaches the calendar only on the day the reading passes the target — grace and lead days are in DAYS and do not apply to it. No Communication column by design (a schedule is a rule; the conversation belongs on the work order it made) and no delete — a schedule is retired by clearing Active", palette: "list" },
      { label: "Teradyne Log", hint: "Altronic_PMO site — board test failures; Title is app-derived from Product + Defective Parts", palette: "list" },
      { label: "Teradyne Employees / Products / Remarks", hint: "Altronic_PMO site — the log's three lookup lists, editable in-app by any signed-in user", palette: "list" },
      { label: "Manufacturing Change Notices", hint: "Altronic_PMO site — one row per MCN (MFGFRM-021 as fields), with MCN Roles (who raises, approves, manages) and MCN Distribution Groups (who an approved MCN goes to) beside it", palette: "list" },
      { label: "Plant Layouts", hint: "Altronic_PMO site — one row per VERSION of a plant layout: Draft, Published or Superseded, the whole layout as JSON in one column (one write per save; SharePoint has no transactions), and the drive id of its walls drawing. A Published row is never written — ARC re-reads before a save and refuses. A layout ARC can't parse is never written over", palette: "list" },
      { label: "Layout Components / Plant Map Roles", hint: "Altronic_PMO site — the symbol library (SVG drawn to its real footprint in inches; added by a Plant Map admin from an SVG, a DXF or a traced picture; retired, never deleted; seeded from src/data/plantComponentSeed.json only while empty) and who may see and edit the Plant Map (viewer / editor / admin — nobody else sees it)", palette: "list" },
      { label: "Plant Layout Files", hint: "Altronic_PMO site — a document library holding each layout's walls drawing (walls/…svg, in inches, never overwritten), and what Publish leaves for Power BI in published/: a composite SVG of the whole plan and a CSV of every item and area, per version and a current copy. Files rather than columns because a cleaned CAD export can pass a list column's 64,000-character limit", palette: "list" },
      { label: "Coating Specs", hint: "Altronic_PMO site — conformal coating min / max thickness, stored in mm with the unit it was entered in (mm or in), and coated sides (1 or 2); ARC admins manage, delete only when unused", palette: "list" },
      { label: "Coating Checks", hint: "Altronic_PMO site — three uncoated + three coated readings per check (mm or in), the thickness judged in the spec's unit and stored in mm, in and mils, the spec's figures copied on; read a year at a time on the indexed MeasuredAt", palette: "list" },
      { label: "Operations Alert Recipients", hint: "Altronic_PMO site — who each Operations email goes to (out-of-spec coating checks); ARC admins pick people in ARC, no redeploy", palette: "list" },
      { label: "SFB Claims", hint: "Altronic_PMO site — the Shop Floor kiosk's operator claims, one row per job started; two UNIQUE columns are the lock (two people can't start one job, one operator one job), freed to key#id on Finish", palette: "list" },
      { label: "SFB Work Center Settings", hint: "Altronic_PMO site — when the kiosks close a job left running and how many shifts each work center runs: a DEFAULT row (on, 16 h, the plant's shift times) and one per work center that differs; ARC admins manage it", palette: "list" },
      { label: "SFB Areas", hint: "Altronic_PMO site — groups of work centers and their supervisors; a supervisor's overview opens on their areas and they can release a job there; an area ticked Build requests lets its supervisors (the Manufacturing Engineer) open the build-request page; ARC admins manage it", palette: "list" },
      { label: "Harness Production Log", hint: "Altronic_PMO site — one row per harness built, imported from the old Access database; read a year at a time on the indexed ProductionDate", palette: "list" },
      { label: "Harness Part Numbers", hint: "Altronic_PMO site — the log's PartNumber lookup; ARC admins add, rename and retire (no delete)", palette: "list" },
      { label: "Crimp Specs", hint: "Altronic_PMO site — crimp height ± tolerance per terminal + applicator + wire gauge, and the presses it runs on (a multi lookup into the Altronic Equipment List); ARC admins manage, delete only when unused", palette: "list" },
      { label: "Crimp Height Checks", hint: "Altronic_PMO site — three micrometer readings per check, the spec's figures copied on; read a year at a time on the indexed CheckedAt", palette: "list" },
      { label: "Pull Test Specs", hint: "Altronic_PMO site — minimum pull force per terminal + gauge, a manufacturer's or an industry standard's (blank terminal = any); ARC admins manage", palette: "list" },
      { label: "Pull Tests", hint: "Altronic_PMO site — up to five pulls per test off the Mark-10 WT3-200, the spec's minimum copied on; read a year at a time on the indexed TestedAt", palette: "list" },
      { label: "Harness Alert Recipients", hint: "Altronic_PMO site — who each Harness email goes to (out-of-spec crimp checks, failed pull tests, part number requests); ARC admins pick people in ARC, no redeploy", palette: "list" },
      { label: "HR Roles / New Hires", hint: "The HR site — not created yet, so the department runs on mock data. HR Roles decides who sees each HR app (no role = HR hidden); New Hires is the new hire form that kicks off SAP and the IT ticket, with four stamped steps. Both need UNIQUE permissions — they hold personal data", palette: "list" },
      { label: "Coil-PottingSampleLog", hint: "Altronic_PMO site — operator-entered potting samples (Date, Volume, Weight)", palette: "list" },
      { label: "Coil-PottingLimit", hint: "Altronic_PMO site — two rows (Lower/Upper Spec Limit), editable by any signed-in user", palette: "list" },
      { label: "Coil PSR Notification List", hint: "Altronic_PMO site — email list for out-of-limit alerts, editable by any signed-in user", palette: "list" },
      { label: "Build Request Tracker", hint: "BR headers — status workflow, requestor/engineer, own comment thread", palette: "list" },
      { label: "Build Request Items", hint: "parts per BR (lookup to the Tracker) — checklists + per-part comment threads", palette: "list" },
      { label: "Panel Order Headers", hint: "ALTRONICPANELTEAM site — panel sales orders (status, SO/PO, engineer, own comment thread)", palette: "list" },
      { label: "Panel Tasks", hint: "ALTRONICPANELTEAM site — panel team tasks (drawings, SOOs, quotes, admin), own comment thread; start/due dates + estimated hours feed Panel Engineering Capacity", palette: "list" },
      { label: "Panel Time Off", hint: "ALTRONICPANELTEAM site — who on the panel team is out and for how many hours a day; lowers their capacity. A company holiday names nobody and applies to everyone", palette: "list" },
      { label: "Panel Task Templates", hint: "ALTRONICPANELTEAM site — the standard tasks a new Panel Order raises (Wrike's blueprint), kept by the panel managers in ARC", palette: "list" },
      { label: "Panel Settings", hint: "ALTRONICPANELTEAM site — one row per setting: today the Capacity view's amber threshold", palette: "list" },
      { label: "Panel BOM Parts", hint: "ALTRONICPANELTEAM site — the BOM Builder's parts (SAP #, cluster, category, flags); NO cost — cost is SAP's, read through Fabric per viewer", palette: "list" },
      { label: "Panel BOM Kits", hint: "ALTRONICPANELTEAM site — the BOM Builder's kits, components as JSON on each row", palette: "list" },
      { label: "Panel BOMs", hint: "ALTRONICPANELTEAM site — saved BOMs: the picks and a snapshot of the SAP lines, optionally linked to a Panel Order", palette: "list" },
      { label: "Panel Project Reference", hint: "ALTRONICPANELTEAM site — admin-managed project reference numbers (orders + tasks share it)", palette: "list" },
      { label: "Panel User Roles", hint: "ALTRONICPANELTEAM site — one row per user per role (gating ships dark in v1)", palette: "list" },
      { label: "QC Time Tracking", hint: "ALTRONICPANELTEAM site — hours QC spent per project; a simple log, no role gating, no delete, PerformedByPeople is multi-person", palette: "list" },
      { label: "PANEL COMPONENT FAILURES / PANEL COMPONENT DEFECTS", hint: "ALTRONICPANELTEAM site — Panel QC Issue Tracker issue log plus its editable defect-category reference list; both are available to signed-in users", palette: "list" },
      { label: "Where am I?", hint: "Engineering site — the team's out-of-office calendar. Two columns (Title, Date) and no end date, so a week away is a row per day; dates are stored at 06:00Z (US Central midnight)", palette: "list" },
      { label: "FAIT", hint: "Engineering site (a Supply Chain feature) — First Article Inspection Tests. 51 workflow columns spanning inspection and three sign-offs; Communication and Watchers were added for ARC in Aug 2026, Project Reference and attachments already existed", palette: "list" },
      { label: "ECN NEW", hint: "Engineering site — Engineering Change Notices. Every workflow column is named field_2 … field_12, so src/lib/ecnFields.ts is the only place their meaning exists; no Watchers and no requester column, so comments reach the submitter (Graph createdBy) and anyone mentioned", palette: "list" },
      { label: "ECN Distribution Groups", hint: "Engineering site — who receives an ECN for each of the ten roles on its DISTRIBUTION block (Members = Name <email> lines). Matched to an ECN's ticked roles by name; ARC admins manage it", palette: "list" },
      { label: "ECN Checklists", hint: "Engineering site — the Cross-Functional ECN Checklist (Form# MFGFRM-038), one row per ECN, linked by a single EcnRef lookup. All 84 answers are one JSON column; the four item counts are real columns so SharePoint views can report on progress without parsing it", palette: "list" },
      { label: "Gray Market Request", hint: "Altronic_PMO site — parts bought outside normal distribution; Title is the SAP P/N, Log No. is calculated from LogNo.Raw, and the list carries its own Communication + Watchers columns", palette: "list" },
      { label: "MRB Data", hint: "Altronic_PMO site — the Material Review Board register. Every workflow column is called field_N (lib/mrbFields.ts decodes them); Title is the SAP Number; field_12 separates the 97 live entries from 2,863 rows of retained Excel history. No Communication, no Watchers, no person columns.", palette: "list" },
      { label: "Open Orders Report Customers", hint: "ALTRONICSALESTEAM site — who gets an individual open-orders workbook each week. Title is the sold-to account number; CustomerName is the customer-facing name the FILE is named from, because SAP truncates its own at 30 characters. IncludeCustomerMaterialNumber is a per-customer opt-in that adds the consolidated Customer Material Number column to THAT customer's workbook — unset reads as off, and the master always carries it", palette: "list" },
      { label: "Open Orders Roles", hint: "ALTRONICSALESTEAM site — same shape as EIR Roles; Title is an email and Roles is a CSV, today just \"report manager\". Gating is off until the list id is configured, so nobody is locked out before an admin populates it", palette: "list" },
      { label: "Visit Reports", hint: "ALTRONICSALESTEAM site — regional managers' customer visits; Title is the Customer Name, City0/State0 carry the trailing zero, Month/Year/Day are calculated", palette: "list" },
      { label: "Customer Notes", hint: "salesOrderEntry site (OrderEntry subsite) — the CRM tool's anchor list; Group is a single choice, CustomerType is multi; Communication has no Watchers column, so comments reach @-mentioned people only", palette: "list" },
      { label: "Customer Contacts", hint: "salesOrderEntry site — one row per person at a customer; Customer is a single lookup into Customer Notes", palette: "list" },
      { label: "Special Pricing", hint: "salesOrderEntry site — pricing notes tied to a customer via the same Customer lookup", palette: "list" },
      { label: "Capacity", hint: "salesOrderEntry site — per-part weekly production capacity commitments tied to a customer", palette: "list" },
      { label: "Suppliers List", hint: "Altronic_PMO site — the SRM tool's anchor list, 531 rows; Category is a single choice (one per supplier, added 2026-12-03) and CoreCompetency, shown as Sub-Category, is a multi choice not tied to the Category; Status is single; QualityPeformance (typo, no r) is labelled \"Logistical Performance\" and QualityPerformance (correct spelling) is \"Quality Performance\"; PanelsOnly is a real boolean; PrimarySupplyFocus is still unconfigured in SharePoint (its only choice is the placeholder \"Choice\") so it is read/written as a free string", palette: "list" },
      { label: "Supplier Contact List", hint: "Altronic_PMO site — one row per person at a supplier, 566 rows; Title/FirstName/LastName are blank on every row seen so far — a contact is identified by email; Communication and Watchers were added for ARC on 2026-08-26; BPReference is a SINGLE lookup, so BOTH halves must be in the $select or every contact reads as belonging to no supplier", palette: "list" },
      { label: "Supplier Issue Tracker", hint: "Altronic_PMO site — near-empty (1 row at discovery); Status and Severity are UNCONFIGURED placeholder choices (\"Choice 1/2/3\") — update the consts once Supply Chain sets real values", palette: "list" },
      { label: "Supplier Documents", hint: "Altronic_PMO site — a document library with its own permissions (W-9s hold tax ids). One folder per supplier, \"{BP} - {Company}\", found by the BP number; inside it NDA, Liability Certification, Quality Certifications and Miscellaneous. W-9s go in a top-level W-9 folder locked to Supply Chain and Accounting, one folder per supplier inside it. ARC makes the folders on the first file added, never the W-9 folder itself", palette: "list" },
      { label: "Supplier Cold Call Log", hint: "Altronic_PMO site — suppliers we don't do business with yet (BusinessIT#79). Title is the Company; Website, Commodity (free text), Contact Name/Email/Phone and Notes are plain text — the contact is at another company, so not a person column. Anyone signed in adds, edits and removes; no lookups in or out", palette: "list" },
      { label: "Cost Impact Portal", hint: "ALTRONICSALESTEAM site (a Supply Chain feature) — a purchased part's cost changed. Original Cost/New Cost are TEXT columns; Delta Cost is a genuine SharePoint calculated column despite that; no Watchers, so comments reach the submitter (createdBy) and anyone mentioned, same as ECNs", palette: "list" },
      { label: "SCN Dashboard", hint: "ALTRONICSALESTEAM/SCN subsite (a Supply Chain feature) — Supply Chain Notices: a product or part being obsoleted, phased out, or raised as an EECR. 142 rows, fetched whole. Several internal names LIE: Progress is the Product, Priority is the Category, PartsEffected is the Old Number, EOLExpires is LTS Expires — lib/scnFields.ts is the only place that translation lives. Title is the SCN# (YYYY-NNNN, a global 4-digit sequence since 2024, app-generated). Three multi-choice checkBoxes columns (Preliminary Reviews, Secondary Review, Project Status) need the Collection(Edm.String) annotation; AssignedTo and Owner are multi-person; Task List is a Hyperlink column ARC reads and never writes; Communication and Watchers exist but were empty on every row. No delete, no role gating.", palette: "list" },
      { label: "Quotes", hint: "Altronic_PMO site (Insourcing Quotes) — the quote header. Title is the quote number IQ-CODE-####-R# with Enforce Unique Values (a simultaneous create is refused and ARC renumbers once); QuoteBase + Rev keep revs together, and a rev is a NEW row, the latest derived, never stored. CustomerRef is a single lookup. CustomerReference, CustomerDataRev and LeadTime print; StatusNote and AssignedTo (a single person) are internal; CustomerType (Cooper / Arcline / External) and ProjectContext are internal; Alternates is JSON (the page-two table). Engineering / Operations task links are NUMBER columns (a task's item id), projects are TITLES — Graph can't write the old Hyperlink columns, which are left unread. Communication + Watchers; attachments carry the customer's data package and supplier quotes. No delete; no default list id", palette: "list" },
      { label: "Quote Assemblies", hint: "Altronic_PMO site — one row per quote LINE with the part's FINAL cost: Cost (material), LaborCost, MaterialOverheadPct (% of material); QuoteRef single lookup; TargetGM is the line's ONE margin; PriceBreaks is JSON (up to three); ManualPrice overrides; MOQ (free text, shown as MOQ / Mult) LineNotes and LineNotesTable (JSON, an itemizing table) print under the line; TargetPrice and EstimatedEAU (internal) feed the per-part Target & volume card, and TargetPriceEur + EurUsdRate hold a target given in euros; CustomerPrice is stored for SharePoint views and recomputed by lib/quotePricing on every change. No comments, no attachments; deletable while drafting. (The old Quote Items component list is no longer read.)", palette: "list" },
      { label: "Quote Customers", hint: "Altronic_PMO site — customers ARC quotes to; CustomerCode (2–5 characters) is generated, frozen at creation and Enforce Unique Values; CustomerNumber is TEXT to keep SAP leading zeros. Manager-only writes; retired via Active, never deleted", palette: "list" },
      { label: "Quote Roles", hint: "Altronic_PMO site — Title = email, PersonName (never DisplayName), Roles CSV of viewer / quoter / manager. No role = no access; no default list id. Managed by a quote manager or an ARC admin, though an admin gets no quote access from it", palette: "list" },
      { label: "Pricing Roles", hint: "ALTRONICSALESTEAM site (Sales Pricing) — Title = email, PersonName (never DisplayName), Roles CSV of requester / manager / admin. No role = no access. Managed by a pricing admin or an ARC admin, who gets no pricing access from it", palette: "list" },
      { label: "Pricing Requests", hint: "ALTRONICSALESTEAM site — PR-YYYY-#### (unique). Awaiting SAP → Submitted → In Review → Priced (and Cancelled, never deleted). Every pricing role reads it, so it holds the FINAL price only — no cost, no margin. RequestedBy / PricedBy / AddedToSapBy are single-person; Communication + Watchers + attachments", palette: "list" },
      { label: "Pricing History", hint: "ALTRONICSALESTEAM site — MANAGERS AND ADMINS ONLY. One row per request (RequestRef, a single lookup): cost and its source, distributor discount and its source, target / base / customer GM, the MPG and family comparables summary, and History — a JSON array APPENDED on every pricing, never written over when it can't be parsed", palette: "list" },
      { label: "New Product Pricing", hint: "ALTRONICSALESTEAM site — MANAGERS AND ADMINS ONLY. NP-YYYY-#### worksheets for products not yet in SAP; overhead, discount, target GM, list price, PriceBreaks JSON, Rev, History JSON (one totals snapshot per revision), Communication and Watchers. RequestRef exists but ARC no longer sets it. Cancelled, never deleted", palette: "list" },
      { label: "NP Sub-Assemblies", hint: "ALTRONICSALESTEAM site — MANAGERS AND ADMINS ONLY. One row per sub-assembly or standalone part PER REVISION (WorksheetRef single lookup + Rev, Kind, Altronic # + SAP #); Lines JSON from a CSV, by hand or SAP (base cost kept, adjusted cost beside it); attachments per row, copied to a new revision. A new revision writes fresh rows; no default list id", palette: "list" },
      { label: "Customer Quotes", hint: "ALTRONICSALESTEAM site — MANAGERS AND ADMINS ONLY. SQ-YYYY-####-R# (unique); a revision is a new row sharing QuoteBase. Customer and Lines as JSON; lines editable only in Draft; the PDF never carries cost or margin. Communication + Watchers + attachments; no default list id", palette: "list" },
      { label: "ARC Feature Requests", hint: "Engineering site — a place for any signed-in user to request a new ARC feature or change, separate from Report Issue. RequestedBy is a single-person column (Graph returns a bare RequestedByLookupId, resolved via the site directory), auto-filled to the submitter on create and never re-picked. Communication + Watchers + attachments (a comment's file lands there too). No default list id — the screen reports itself as not configured until the setup script has run", palette: "list" },
      { label: "QCFRM-012 CPU-95 Test Sheets", hint: "PMO site — the SharePoint list backing QCFRM-012, the first QC Forms controlled form (moved from the Engineering site's \"CPU-95\" list, 2026-10-21). ~150 readable columns: header, oven ON/OFF, start-up and final readings, Yes / No / N/A checks, 20 firing-angle slots with an at-spec check, Post Test Inspection, defects, sign-off. Which apply depends on the unit's Altronic Part Number — its cylinder grid and its variant (base, 791952/62-18, 791956-16, CPU-95C, EVS). No delete; any signed-in user can create/edit", palette: "list" },
      { label: "GET-1 GE Transportation Log Sheets", hint: "PMO site — the list backing GET-1, the QC Forms Phase 1 pilot, built from scripts/data/qc-get1-columns.json. One row per GE ECU: serial, part number, 15 Yes / No / N/A checks, ship firmware revision, a work order per board (12), QC inspector, date, notes. No variants, no delete; any signed-in user can create/edit. No default list id", palette: "list" },
      { label: "QCFRM-035 Series X Controller Log Sheets", hint: "PMO site — the list backing QCFRM-035 (Series X), built from scripts/data/qc-series-x-columns.json. One row per Series X controller: serial, part number, the same 15 Yes / No / N/A checks as GET-1 (same column names), ship firmware revision, a work order per board (11), QC inspector, date, notes. No variants, no delete; any signed-in user can create/edit. No default list id", palette: "list" },
      { label: "QFLOG + Quality Fixture Roles", hint: "PMO site — the Quality Fixture Log (the custom QC equipment log, calibration not required): one row per QF fixture (Title = fixture #, field_1 description, field_2 comment, Location, PartNumbers, Active). Retired, never deleted; numbers never reused. Quality Fixture Roles (editor / admin) decides who changes it; everyone reads", palette: "list" },
    ],
  },
];

// =============================================================================
// Data model — an ER diagram, drawn and laid out by components/ErDiagram.tsx
// and lib/erLayout.ts.
//
// Nothing here is positioned by hand. Each table names the GROUP (department)
// it is drawn in, and the layout packs groups and tables so no two cards
// overlap. To add a list: add its SCHEMA_TABLES entry with a `group` from
// ER_GROUPS (and a `width` its longest column name fits in), then add each
// foreign key to CONNECTIONS. A new department is a new ER_GROUPS entry —
// groups are drawn in the order listed here.
// =============================================================================

type SchemaTable = ErTable;
type Connection = ErConnection;

export const ER_GROUPS: ErGroup[] = [
  { id: "engineering", label: "Engineering" },
  { id: "core", label: "Shared across ARC" },
  { id: "parts", label: "Parts List" },
  { id: "operations", label: "Operations & maintenance" },
  { id: "teradyne", label: "Teradyne" },
  { id: "coating", label: "Conformal Coating (Operations)" },
  { id: "shopfloor", label: "Shop Floor (Operations)" },
  { id: "harness", label: "Harness" },
  { id: "panels", label: "Panels" },
  { id: "qc", label: "Quality Control" },
  { id: "sales", label: "Sales" },
  { id: "supplyChain", label: "Supply Chain" },
  { id: "quotes", label: "Insourcing Quotes" },
  { id: "pricing", label: "Pricing" },
  { id: "hr", label: "Human Resources" },
];

/**
 * Pointed at from half the diagram — their links are hidden until switched
 * on, and always shown for the table being traced.
 */
export const ER_HUB_TABLES = ["Person", "Comment", "Attachment"];

export const SCHEMA_TABLES: SchemaTable[] = [
  {
    name: "Project",
    source: "Projects list",
    palette: "entity",
    group: "engineering", width: 240,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
    ],
  },
  {
    name: "Person",
    source: "Concept (User Info list)",
    palette: "shared",
    group: "core", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "displayName", type: "text", kind: "field" },
      { name: "email", type: "text", kind: "field" },
    ],
  },
  {
    name: "Task",
    source: "Project Task List",
    palette: "entity",
    group: "engineering", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "numberedTitle", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "priority", type: "choice", kind: "field" },
      { name: "category", type: "choice", kind: "field" },
      { name: "dueDate", type: "datetime", kind: "field" },
      { name: "parentProjectId", type: "int", kind: "fk", references: "Project.id" },
      { name: "parentTaskId", type: "int", kind: "fk", references: "Task.id" },
      { name: "relatedProjects", type: "int[]", kind: "fk", references: "Project.id" },
      { name: "assigned", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "eirReference", type: "hyperlink", kind: "fk", references: "EIR.id" },
      { name: "linkedFiles", type: "json", kind: "field" },
    ],
  },
  {
    name: "EIR",
    source: "Engineering Information Request",
    palette: "entity",
    group: "engineering", width: 420,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "eirNo", type: "text", kind: "field" },
      { name: "title", type: "text", kind: "field" },
      { name: "requestType", type: "choice", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "resolution", type: "choice", kind: "field" },
      { name: "requestedPriority", type: "choice", kind: "field" },
      { name: "projectReferences", type: "int[]", kind: "fk", references: "Project.id" },
      { name: "taskReference", type: "text", kind: "field" },
      { name: "latestStock", type: "text", kind: "field" },
      { name: "latestCost", type: "text", kind: "field" },
      { name: "reporter", type: "int", kind: "fk", references: "Person.id" },
      { name: "assignedEngineers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "Admin",
    source: "Admins list",
    palette: "entity",
    group: "core", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "email", type: "text", kind: "fk", references: "Person.email" },
      { name: "displayName", type: "text", kind: "field" },
    ],
  },
  {
    name: "EirRole",
    source: "EIR Roles list",
    palette: "entity",
    group: "engineering", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "email", type: "text", kind: "fk", references: "Person.email" },
      { name: "displayName", type: "text", kind: "field" },
      { name: "roles", type: "csv", kind: "field" },
    ],
  },
  {
    // The CMMS permission list. Deliberately the same shape as EirRole — one
    // row per person, keyed by email, carrying a CSV of tags — with its own
    // tag namespace (tech / admin) and its own site (PMO, with the work orders
    // it gates rather than Engineering).
    name: "MaintenanceRole",
    source: "Maintenance Roles list (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "email", type: "text", kind: "fk", references: "Person.email" },
      { name: "displayName", type: "text", kind: "field" },
      { name: "roles", type: "csv", kind: "field" },
    ],
  },
  {
    name: "Comment",
    source: "Concept (Communication field)",
    palette: "shared",
    group: "core", width: 290,
    columns: [
      { name: "parentId", type: "int", kind: "fk", references: "Task / EIR / OperationsTask / MaintenanceTask" },
      { name: "timestamp", type: "datetime", kind: "field" },
      { name: "authorName", type: "text", kind: "field" },
      { name: "bodyHtml", type: "text", kind: "field" },
    ],
  },
  {
    name: "TestSheet",
    source: "Test Results",
    palette: "entity",
    group: "engineering", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "product", type: "text", kind: "field" },
      { name: "serialNumber", type: "text", kind: "field" },
      { name: "parentProjectId", type: "int", kind: "fk", references: "Project.id" },
      { name: "parentTaskId", type: "int", kind: "fk", references: "Task.id" },
      { name: "tester", type: "int", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "Attachment",
    source: "List-item attachments across entities (SP REST)",
    palette: "shared",
    group: "core", width: 290,
    columns: [
      { name: "parentId", type: "int", kind: "fk", references: "Task / EIR / CsaListing / …" },
      { name: "fileName", type: "text", kind: "field" },
      { name: "serverRelativeUrl", type: "text", kind: "field" },
    ],
  },
  {
    name: "ProjectFolder",
    source: "Documents / General / Project Folders",
    palette: "shared",
    group: "engineering", width: 420,
    columns: [
      { name: "id", type: "driveItemId", kind: "pk" },
      { name: "name", type: "text", kind: "field" },
      { name: "webUrl", type: "text", kind: "field" },
      { name: "projectReference", type: "int", kind: "fk", references: "Project.id" },
    ],
  },
  {
    name: "ProjectFile",
    source: "Files inside a ProjectFolder",
    palette: "shared",
    group: "engineering", width: 360,
    columns: [
      { name: "id", type: "driveItemId", kind: "pk" },
      { name: "folderId", type: "driveItemId", kind: "fk", references: "ProjectFolder.id" },
      { name: "name", type: "text", kind: "field" },
      { name: "webUrl", type: "text", kind: "field" },
      { name: "lastModified", type: "datetime", kind: "field" },
    ],
  },
  // ---- Operations department (Altronic_PMO site) — own cluster below
  // everything else. Independent of the Engineering tables above: no
  // shared Project/Person rows (Operations has its own Projects list, and
  // its Person values come from the same tenant directory but aren't tied
  // to the Engineering-site User Info list this diagram's `Person` concept
  // represents).
  {
    name: "OperationsTask",
    source: "Operations Task List (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 380,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "taskNumber", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "priority", type: "choice", kind: "field" },
      { name: "taskType", type: "choice", kind: "field" },
      { name: "location", type: "choice", kind: "field" },
      { name: "dueDate", type: "datetime", kind: "field" },
      { name: "parentProjectId", type: "int", kind: "fk", references: "OperationsProject.id" },
      { name: "equipmentId", type: "int", kind: "fk", references: "AltronicEquipment.id" },
      { name: "assigned", type: "int", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "maintenanceTaskRef", type: "int", kind: "fk", references: "MaintenanceTask.id" },
    ],
  },
  {
    name: "OperationsProject",
    source: "Operations Projects (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "projectNumber", type: "text", kind: "field" },
      { name: "title", type: "text", kind: "field" },
      { name: "projectRef", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
    ],
  },
  {
    // The asset register the CMMS module is built on. It used to be a
    // name-only picker for an Operations task; `listEquipment()` now reads the
    // whole record, and MaintenanceAssetsView edits it.
    //
    // Still NO create and NO delete in ARC: an asset row exists because the
    // plant bought a machine, and deleting one orphans every work order and PM
    // schedule pointing at it — retiring is `assetStatus = "Retired"`. Every
    // write is gated by `manageAssetsGate`, in the view AND inside each
    // `mutationFn`.
    name: "AltronicEquipment",
    source: "Altronic Equipment List (Altronic_PMO site) — 378 assets",
    palette: "shared",
    group: "operations", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "serialNo", type: "text", kind: "field" },
      { name: "manufacturer", type: "text", kind: "field" },
      { name: "modelNumber", type: "text", kind: "field" },
      { name: "equipmentType", type: "choice", kind: "field" },
      // Choice columns until 2026-08-28, single LOOKUPS since. The old choice
      // columns still exist on THIS list only, as a rollback path and as the
      // fallback for a row the migration couldn't place.
      { name: "departmentRef", type: "int", kind: "fk", references: "MaintenanceDepartment.id" },
      { name: "locationRef", type: "int", kind: "fk", references: "MaintenanceLocation.id" },
      { name: "criticality", type: "choice", kind: "field" },
      { name: "assetStatus", type: "choice", kind: "field" },
      { name: "parentAsset", type: "int", kind: "fk", references: "AltronicEquipment.id" },
      { name: "installDate", type: "datetime", kind: "field" },
      { name: "warrantyExpiry", type: "datetime", kind: "field" },
      { name: "responsibleTech", type: "int", kind: "fk", references: "Person.id" },
      // Added with the CMMS, mapped only when the asset register screen
      // landed. currentMachineHours is what a meter-based PM counts against,
      // so a null one is a PM that can never come due — which is why the
      // register surfaces the blanks rather than styling round them.
      { name: "assetTag", type: "text", kind: "field" },
      { name: "currentMachineHours", type: "number", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    // CMMS work orders. Three single lookups (equipment, schedule, Operations
    // task) and three SINGLE person columns, all of which come back off Graph
    // as bare lookupIds — see lib/maintenanceTaskMapper.ts.
    //
    // `dueStatus` is listed because the column is real and shown in ARC, but a
    // Power Automate flow owns it: every write path strips it.
    name: "MaintenanceTask",
    source: "Altronic Maintenance Tasks (Altronic_PMO site)",
    palette: "entity",
    // Moved up 60px when DepartmentRef / LocationRef were added, so the two
    // extra rows don't crowd BuildRequest below it.
    group: "operations", width: 380,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "woNumber", type: "text", kind: "field" },
      { name: "title", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "priority", type: "choice", kind: "field" },
      { name: "category", type: "choice", kind: "field" },
      { name: "taskType (derived)", type: "choice", kind: "field" },
      { name: "dueStatus (flow-owned)", type: "choice", kind: "field" },
      { name: "startDate", type: "datetime", kind: "field" },
      { name: "dueDate", type: "datetime", kind: "field" },
      { name: "completedDate", type: "datetime", kind: "field" },
      { name: "equipmentId", type: "int", kind: "fk", references: "AltronicEquipment.id" },
      { name: "scheduleRef", type: "int", kind: "fk", references: "ScheduledMaintenance.id" },
      { name: "operationsTaskRef", type: "int", kind: "fk", references: "OperationsTask.id" },
      // The work order's OWN department and location, not an echo of the
      // asset's. Single lookups since 2026-08-28; this list never had the old
      // choice columns, so there is no fallback to read here.
      { name: "departmentRef", type: "int", kind: "fk", references: "MaintenanceDepartment.id" },
      { name: "locationRef", type: "int", kind: "fk", references: "MaintenanceLocation.id" },
      { name: "assigned", type: "int", kind: "fk", references: "Person.id" },
      { name: "reportedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "completedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "techNotes", type: "text", kind: "field" },
      { name: "failureCause", type: "text", kind: "field" },
      { name: "resolution", type: "text", kind: "field" },
      { name: "partsUsed", type: "text", kind: "field" },
      { name: "laborHours", type: "number", kind: "field" },
      { name: "downtimeHours", type: "number", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    // The recurring PM rules. A schedule is a RULE, not a record of work: it
    // has no Communication column and never gets one — the conversation
    // belongs on the work order the rule produced. It is retired (Active =
    // false), never deleted, so every work order it ever made still points at
    // something real.
    name: "ScheduledMaintenance",
    source: "Scheduled Maintenance (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 340,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "instructions", type: "text", kind: "field" },
      { name: "category", type: "choice", kind: "field" },
      { name: "priority", type: "choice", kind: "field" },
      { name: "equipmentId", type: "int", kind: "fk", references: "AltronicEquipment.id" },
      { name: "departmentRef", type: "int", kind: "fk", references: "MaintenanceDepartment.id" },
      { name: "locationRef", type: "int", kind: "fk", references: "MaintenanceLocation.id" },
      { name: "frequencyInterval", type: "number", kind: "field" },
      { name: "frequencyUnit", type: "choice", kind: "field" },
      { name: "scheduleBasis", type: "choice", kind: "field" },
      { name: "firstDueDate", type: "datetime", kind: "field" },
      { name: "nextDueDate", type: "datetime", kind: "field" },
      { name: "lastCompleted", type: "datetime", kind: "field" },
      // The HOURMETER pair — a run-hours schedule is due at a READING, not on a
      // date. `nextDueHours` is app-owned exactly the way `nextDueDate` is, and
      // null on both means "never recorded", which is NOT zero.
      { name: "lastCompletedHours", type: "number", kind: "field" },
      { name: "nextDueHours", type: "number", kind: "field" },
      { name: "assignedTo", type: "int", kind: "fk", references: "Person.id" },
      { name: "lastCompletedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "timeNeeded", type: "number", kind: "field" },
      { name: "graceDays", type: "number", kind: "field" },
      { name: "leadTimeDays", type: "number", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
      { name: "requiresShutdown", type: "bool", kind: "field" },
      { name: "lotoRequired", type: "bool", kind: "field" },
    ],
  },

  // ---- Build Requests (Engineering site) — master-detail list pair ---------
  {
    // The two admin-managed CMMS reference lists. Structurally identical —
    // Title, Active, Note — which is why ONE parametrised api module covers
    // both, and why the admin screen is one screen with two tabs.
    //
    // They REPLACED choice columns on 2026-08-28. A choice column's allowed
    // values live in the column DEFINITION, so adding a department was a
    // column PATCH needing site-manage rights ARC has never had; adding a
    // lookup value is adding a LIST ITEM, which Sites.Selected already
    // allows. There is no delete: a value hundreds of rows point at is
    // RETIRED (Active = false), which takes it out of every picker while
    // every record already using it keeps showing it.
    name: "MaintenanceDepartment",
    source: "Maintenance Departments (Altronic_PMO site) — 9 values",
    palette: "shared",
    group: "operations", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    // Same shape, and the messier of the two: 64 values including a literal
    // "-", "Q.C." beside "QC", and "HARNESS DEPARMENT" beside "HARNESS
    // DEPARTMENT". The admin screen FLAGS near-duplicates and never merges
    // them — which of a pair survives is a judgement about real rows.
    name: "MaintenanceLocation",
    source: "Maintenance Locations (Altronic_PMO site) — 64 values",
    palette: "shared",
    group: "operations", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    name: "BuildRequest",
    source: "Build Request Tracker (Engineering site)",
    palette: "entity",
    group: "engineering", width: 370,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "brNo", type: "text", kind: "field" },
      { name: "title", type: "text", kind: "field" },
      { name: "product", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "brType", type: "choice", kind: "field" },
      { name: "blockedReason", type: "choice", kind: "field" },
      { name: "requiredLeadTime", type: "choice", kind: "field" },
      { name: "quotedShipDate", type: "datetime", kind: "field" },
      { name: "requestor", type: "int", kind: "fk", references: "Person.id" },
      { name: "engineerAssigned", type: "int", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "projectReference", type: "int[]", kind: "fk", references: "Project.id" },
      { name: "taskReference", type: "int", kind: "fk", references: "Task.id" },
      { name: "eirReference", type: "int", kind: "fk", references: "EIR.id" },
      { name: "faitReference (FAIT lookup)", type: "int", kind: "field" },
      { name: "grayMarketRequestId (PMO, no FK)", type: "number", kind: "field" },
      { name: "communication", type: "text", kind: "field" },
      { name: "archived", type: "bool", kind: "field" },
      { name: "legacySource", type: "text", kind: "field" },
      { name: "legacyCreated", type: "date", kind: "field" },
    ],
  },
  {
    name: "BuildRequestItem",
    source: "Build Request Items (Engineering site)",
    palette: "entity",
    group: "engineering", width: 380,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "partNumber", type: "text", kind: "field" },
      { name: "buildRequestId", type: "int", kind: "fk", references: "BuildRequest.id" },
      { name: "partDesc", type: "text", kind: "field" },
      { name: "drawingNo / drawingRev", type: "text", kind: "field" },
      { name: "qty", type: "number", kind: "field" },
      { name: "woNo", type: "text", kind: "field" },
      { name: "partType", type: "choice", kind: "field" },
      { name: "partStatus", type: "choice", kind: "field" },
      { name: "disposition", type: "choice", kind: "field" },
      { name: "assembly / operations / testing", type: "choice[]", kind: "field" },
      { name: "checklist (17 booleans)", type: "bool", kind: "field" },
      { name: "projectReference", type: "int", kind: "fk", references: "Project.id" },
      { name: "taskRef", type: "int", kind: "fk", references: "Task.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "communication", type: "text", kind: "field" },
    ],
  },

  // ---- Panels department (ALTRONICPANELTEAM site) — own cluster ------------
  {
    name: "PanelOrder",
    source: "Panel Order Headers (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 380,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "salesOrder", type: "text", kind: "field" },
      { name: "sapNumber", type: "text", kind: "field" },
      { name: "purchaseOrder", type: "text", kind: "field" },
      { name: "customerReference", type: "text", kind: "field" },
      { name: "customer", type: "choice", kind: "field" },
      { name: "customerContactEmail", type: "text", kind: "field" },
      { name: "orderNotes", type: "text", kind: "field" },
      { name: "projectReference", type: "int", kind: "fk", references: "PanelProject.id" },
      { name: "engineerAssigned", type: "int", kind: "fk", references: "Person.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "communication", type: "text", kind: "field" },
    ],
  },
  {
    name: "PanelProject",
    source: "Panel Project Reference (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (ref no)", type: "text", kind: "field" },
      { name: "projectType", type: "choice", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "dwgNo", type: "text", kind: "field" },
      { name: "customer", type: "choice", kind: "field" },
      { name: "department", type: "choice", kind: "field" },
    ],
  },
  {
    name: "PanelUserRole",
    source: "Panel User Roles (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "user", type: "int", kind: "fk", references: "Person.id" },
      { name: "role", type: "choice", kind: "field" },
      { name: "onCapacity", type: "bool", kind: "field" },
      { name: "note (Title)", type: "text", kind: "field" },
    ],
  },
  {
    name: "PanelTask",
    source: "Panel Tasks (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "taskType", type: "choice", kind: "field" },
      { name: "workType", type: "choice", kind: "field" },
      { name: "priority", type: "choice", kind: "field" },
      { name: "projectReference", type: "int", kind: "fk", references: "PanelProject.id" },
      { name: "panelOrderRef", type: "int", kind: "fk", references: "PanelOrder.id" },
      { name: "chainStep", type: "number", kind: "field" },
      { name: "statusBeforeHold", type: "text", kind: "field" },
      { name: "sapNumber", type: "text", kind: "field" },
      { name: "assigned", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "description", type: "text", kind: "field" },
      { name: "startDate", type: "date", kind: "field" },
      { name: "dueDate", type: "date", kind: "field" },
      { name: "estimatedHours", type: "number", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "PanelTimeOff",
    source: "Panel Time Off (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "teamMember", type: "int", kind: "fk", references: "Person.id" },
      { name: "reason (Title)", type: "text", kind: "field" },
      { name: "startDate", type: "date", kind: "field" },
      { name: "endDate", type: "date", kind: "field" },
      { name: "hoursPerDay", type: "number", kind: "field" },
      { name: "companyHoliday", type: "bool", kind: "field" },
    ],
  },
  {
    name: "PanelTaskTemplate",
    source: "Panel Task Templates (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "task (Title)", type: "text", kind: "field" },
      { name: "taskType", type: "choice", kind: "field" },
      { name: "estimatedHours", type: "number", kind: "field" },
      { name: "sortOrder", type: "number", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },
  {
    name: "PanelSetting",
    source: "Panel Settings (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 240,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "setting (Title)", type: "text", kind: "field" },
      { name: "value", type: "text", kind: "field" },
    ],
  },

  {
    name: "PanelBomPart",
    source: "Panel BOM Parts (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "sapPartNumber (Title)", type: "text", kind: "field" },
      { name: "altronicPartNumber", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "cluster", type: "number", kind: "field" },
      { name: "category", type: "text", kind: "field" },
      { name: "standard / preferred / doNotQuote", type: "bool", kind: "field" },
      { name: "qtyIfUsed", type: "number", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },
  {
    name: "PanelBomKit",
    source: "Panel BOM Kits (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "category", type: "text", kind: "field" },
      { name: "components (JSON)", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },
  {
    name: "PanelBom",
    source: "Panel BOMs (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "panelSystemNumber (Title)", type: "text", kind: "field" },
      { name: "panelOrderRef", type: "int", kind: "fk", references: "PanelOrder.id" },
      { name: "picks (JSON)", type: "text", kind: "field" },
      { name: "bomLines (JSON)", type: "text", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
    ],
  },

  // ---- CSA Listings (Engineering) -----------------------------------------
  // Standalone: no lookups, no people fields. Attachments hang off it (the
  // certificate PDFs), which is the only relationship it has.
  {
    name: "CsaListing",
    source: "CSA Listings (Engineering site)",
    palette: "entity",
    group: "engineering", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "fileNumber (Title)", type: "text", kind: "field" },
      { name: "product", type: "text", kind: "field" },
      { name: "alsoCover", type: "note", kind: "field" },
      { name: "partNoIncluded", type: "note", kind: "field" },
      { name: "history", type: "note", kind: "field" },
      { name: "dateCertified", type: "date", kind: "field" },
      { name: "csaId (legacy)", type: "number", kind: "field" },
    ],
  },

  // ---- Altronic Parts List (Engineering) ----------------------------------
  // Two standalone lists, no lookups between them: a part number's first
  // three digits decide which list it is on (601/611/701/711/712/722 are
  // components). Placed in the free space below the bottom-right tables.
  {
    name: "AltronicPart",
    source: "Altronic Part List (Engineering site)",
    palette: "entity",
    group: "parts", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "partNumber (Title)", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "dateAssigned", type: "date", kind: "field" },
      { name: "drawingSize", type: "text", kind: "field" },
      { name: "dateDrawing", type: "date", kind: "field" },
      { name: "manufacturer", type: "text", kind: "field" },
      { name: "mfgPartNumber", type: "text", kind: "field" },
      { name: "assignedBy", type: "text", kind: "field" },
      { name: "prototypeOrProduction", type: "choice", kind: "field" },
      { name: "purchased", type: "choice", kind: "field" },
      { name: "sapNumber", type: "text", kind: "field" },
      { name: "itemValue", type: "text", kind: "field" },
      { name: "signOffStatus (incl. Deleted)", type: "choice", kind: "field" },
      { name: "legacySource", type: "text", kind: "field" },
      { name: "notes", type: "note", kind: "field" },
      { name: "communication (approval history)", type: "note", kind: "field" },
    ],
  },
  {
    name: "AltronicComponent",
    source: "Altronic Component List (Engineering site)",
    palette: "entity",
    group: "parts", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "partNumber (Title)", type: "text", kind: "field" },
      { name: "category", type: "choice", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "mfgName", type: "text", kind: "field" },
      { name: "mfgNumber", type: "text", kind: "field" },
      { name: "ratingA / B / C", type: "text", kind: "field" },
      { name: "tempMin / tempMax", type: "text", kind: "field" },
      { name: "tolerance", type: "text", kind: "field" },
      { name: "footprint", type: "text", kind: "field" },
      { name: "hasDataSheet", type: "boolean", kind: "field" },
      { name: "signOffStatus (incl. Deleted)", type: "choice", kind: "field" },
      { name: "legacySource", type: "text", kind: "field" },
      { name: "notes", type: "note", kind: "field" },
      { name: "communication (approval history)", type: "note", kind: "field" },
    ],
  },
  // Who may edit and approve both lists above — no lookup to them, the tags
  // are read by email against the signed-in user. Below the two parts tables.
  {
    name: "PartsRole",
    source: "Parts Roles (Engineering site)",
    palette: "entity",
    group: "parts", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "email (Title)", type: "text", kind: "field" },
      { name: "displayName", type: "text", kind: "field" },
      { name: "roles (CSV)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  // The dropdowns a NEW component's Description is picked from. No lookup to
  // the Component List: a part stores the joined TEXT, so nothing points here.
  {
    name: "ComponentDescriptionOption",
    source: "Component Description Options (Engineering site)",
    palette: "entity",
    group: "parts", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
      { name: "kind (Description | SIL Category = control category)", type: "choice", kind: "field" },
      { name: "types (one per line)", type: "note", kind: "field" },
      { name: "sortOrder", type: "int", kind: "field" },
    ],
  },

  // ---- Drawing File Logs (Engineering) ------------------------------------
  // Three of the four lists share this shape. The change log is NOT a table of
  // its own: it's 16 fixed (date, ECN, rev) slots inside the same row, which the
  // mapper folds into an array. Modelled here as one column so the diagram
  // reflects the storage rather than the shape the app presents.
  {
    name: "DrawingLogEntry",
    source: "CAD / CCC / CEC Drawings (Engineering site)",
    palette: "entity",
    group: "engineering", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (drawing no.)", type: "text", kind: "field" },
      { name: "partNo / descr", type: "text", kind: "field" },
      { name: "dateStarted / dateRevised", type: "date", kind: "field" },
      { name: "size / revNo", type: "text", kind: "field" },
      { name: "changes[16] (CH_DAT/ECN/REV)", type: "text", kind: "field" },
      { name: "legacyId (CCC_ID/CEC_ID)", type: "number", kind: "field" },
    ],
  },
  {
    name: "SketchLogEntry",
    source: "Engineering Sketches (Engineering site)",
    palette: "entity",
    group: "engineering", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "sketchNumber (SK_Num)", type: "number", kind: "field" },
      { name: "dateStarted / dateRevised", type: "date", kind: "field" },
      { name: "size / vCode / ventura", type: "text", kind: "field" },
      { name: "legacyId (SK_ID)", type: "number", kind: "field" },
    ],
  },

  // ---- Digital QC (Engineering site) --------------------------------------
  // One list per product family, represented as one shared shape here. The
  // application resolves each list's actual SharePoint internal column names.
  {
    name: "DigitalQc",
    source: "18 Digital QC product-family lists (Engineering site)",
    palette: "entity",
    group: "qc", width: 500,
    columns: [
      { name: "id", type: "text", kind: "pk" },
      { name: "workOrder / dateTested / operator", type: "text / date", kind: "field" },
      { name: "oldNumber / SAPNumber", type: "text", kind: "field" },
      { name: "startSN / endSN", type: "text", kind: "field" },
      { name: "quantityTested / quantityRejected", type: "number", kind: "field" },
      { name: "defect counters", type: "number", kind: "field" },
      { name: "toRP", type: "0 | 1", kind: "field" },
      { name: "other", type: "number", kind: "field" },
      { name: "comments", type: "multiline text", kind: "field" },
      { name: "Pyrometer monthly EndSN", type: "derived", kind: "field" },
    ],
  },
  {
    name: "IgnitionQc",
    source: "36 Ignition QC product-family lists (Engineering site)",
    palette: "entity",
    group: "qc", width: 480,
    columns: [
      { name: "id", type: "text", kind: "pk" },
      { name: "workOrder / dateTested / operator", type: "text / date", kind: "field" },
      { name: "oldNumber / SAPNumber", type: "text", kind: "field" },
      { name: "quantityTested / quantityRejected", type: "number", kind: "field" },
      { name: "defect counters", type: "number", kind: "field" },
      { name: "toRP", type: "0 | 1", kind: "field" },
      { name: "other", type: "number", kind: "field" },
      { name: "comments", type: "multiline text", kind: "field" },
    ],
  },

  // ---- Teradyne (Operations, Altronic_PMO site) — own cluster -------------
  // Note how this cluster references NO Person table: the log records who ran
  // a test from its own Employees list (shop-floor people with clock numbers,
  // not ARC sign-ins), which is why it has its own employee entity.
  {
    name: "TeradyneLogEntry",
    source: "Teradyne Log (Altronic_PMO site)",
    palette: "entity",
    group: "teradyne", width: 380,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (derived)", type: "text", kind: "field" },
      { name: "enterDate", type: "date", kind: "field" },
      { name: "product", type: "int", kind: "fk", references: "TeradyneProduct.id" },
      { name: "employee1", type: "int", kind: "fk", references: "TeradyneEmployee.id" },
      { name: "employee2", type: "int", kind: "fk", references: "TeradyneEmployee.id" },
      { name: "remark", type: "int", kind: "fk", references: "TeradyneRemark.id" },
      { name: "employee1Clock / employee2Clock", type: "number", kind: "field" },
      { name: "defectiveParts", type: "text", kind: "field" },
      { name: "numberOfBoards", type: "number", kind: "field" },
      { name: "boardsTested", type: "number", kind: "field" },
      { name: "failuresPerBoard", type: "number", kind: "field" },
      { name: "sapNumber", type: "text", kind: "field" },
      { name: "altronicPartNumber", type: "text", kind: "field" },
      { name: "operatorNotes", type: "text", kind: "field" },
    ],
  },
  {
    name: "TeradyneProduct",
    source: "Teradyne Products (Altronic_PMO site)",
    palette: "entity",
    group: "teradyne", width: 270,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Product)", type: "text", kind: "field" },
      { name: "testOnStation", type: "text", kind: "field" },
      { name: "idProd (legacy)", type: "number", kind: "field" },
    ],
  },
  {
    name: "TeradyneEmployee",
    source: "Teradyne Employees (Altronic_PMO site)",
    palette: "entity",
    group: "teradyne", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (derived name)", type: "text", kind: "field" },
      { name: "firstName / lastName", type: "text", kind: "field" },
      { name: "clockNum", type: "number", kind: "field" },
      { name: "workCenter", type: "text", kind: "field" },
      { name: "idEmp (legacy)", type: "number", kind: "field" },
    ],
  },
  {
    name: "TeradyneRemark",
    source: "Teradyne Remarks (Altronic_PMO site)",
    palette: "entity",
    group: "teradyne", width: 270,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "idRem (remark no.)", type: "number", kind: "field" },
    ],
  },

  // ---- Manufacturing Change Notices (Operations, Altronic_PMO site) ------------
  {
    name: "MCN",
    source: "Manufacturing Change Notices (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "mcnNumber (Title, MCNyy###)", type: "text", kind: "field" },
      { name: "process / priority / status", type: "text", kind: "field" },
      { name: "originatedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "assignedEngineer", type: "int", kind: "fk", references: "Person.id" },
      { name: "approvedBy (+ approvedDate)", type: "int", kind: "fk", references: "Person.id" },
      { name: "description (rich text)", type: "text", kind: "field" },
      { name: "scope (JSON: department, process, equipment)", type: "text", kind: "field" },
      { name: "requires / incorporate (Yes/No + ref)", type: "choice", kind: "field" },
      { name: "distribution (multi-choice)", type: "choice[]", kind: "field" },
      { name: "distributedTo / distributedAt", type: "text", kind: "field" },
      { name: "dateImplemented / affectedCodes", type: "date", kind: "field" },
      { name: "operationsTask (OperationsTaskRef)", type: "int", kind: "fk", references: "OperationsTask.id" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "communication", type: "text", kind: "field" },
    ],
  },
  {
    name: "McnRole",
    source: "MCN Roles (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 250,
    columns: [
      { name: "email (Title)", type: "text", kind: "fk", references: "Person.email" },
      { name: "personName", type: "text", kind: "field" },
      { name: "roles (member / approver / admin)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    name: "McnDistributionGroup",
    source: "MCN Distribution Groups (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 250,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "role (Title)", type: "text", kind: "field" },
      { name: "members (Name <email> lines)", type: "text", kind: "field" },
      { name: "sortOrder", type: "number", kind: "field" },
    ],
  },

  // ---- Plant Map (Operations, Altronic_PMO site) -------------------------------
  // A layout's placed items live in its LayoutJson, not in rows of their own,
  // so the links below are to ids INSIDE that JSON — nothing in SharePoint
  // enforces them.
  {
    name: "PlantLayout",
    source: "Plant Layouts (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "building (the list's tabs)", type: "text", kind: "field" },
      { name: "title / area", type: "text", kind: "field" },
      { name: "layoutKey (groups versions)", type: "text", kind: "field" },
      { name: "areas[] (LayoutJson: aisles, no-go areas)", type: "text", kind: "field" },
      { name: "status (Draft / Published / Superseded)", type: "choice", kind: "field" },
      { name: "version", type: "number", kind: "field" },
      { name: "wallsFile (drive item id)", type: "text", kind: "field" },
      { name: "items[].componentId (LayoutJson)", type: "int", kind: "fk", references: "LayoutComponent.id" },
      { name: "items[].equipmentId (LayoutJson)", type: "int", kind: "fk", references: "AltronicEquipment.id" },
      { name: "supersedesId", type: "int", kind: "fk", references: "PlantLayout.id" },
    ],
  },
  {
    name: "LayoutComponent",
    source: "Layout Components (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 250,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title / componentKey / category", type: "text", kind: "field" },
      { name: "svgMarkup", type: "text", kind: "field" },
      { name: "footprintW / footprintD (in)", type: "number", kind: "field" },
      { name: "collides / clearance", type: "bool", kind: "field" },
      { name: "collisionPolygon (JSON points)", type: "text", kind: "field" },
      { name: "isLabel / textBox (JSON)", type: "text", kind: "field" },
      { name: "isActive", type: "bool", kind: "field" },
    ],
  },
  {
    name: "PlantMapRole",
    source: "Plant Map Roles (Altronic_PMO site)",
    palette: "entity",
    group: "operations", width: 250,
    columns: [
      { name: "email (Title)", type: "text", kind: "fk", references: "Person.email" },
      { name: "personName", type: "text", kind: "field" },
      { name: "roles (viewer / editor / admin)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },

  // ---- Harness Production Log (Operations, Altronic_PMO site) -----------------
  // Replaced an Access database. Built By / Visual Check are clock numbers or
  // initials as typed (no Person FK), the same reasoning as Teradyne's own
  // employee list — shop-floor people, not ARC sign-ins.
  {
    name: "HarnessLogEntry",
    source: "Harness Production Log (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (derived)", type: "text", kind: "field" },
      { name: "productionDate (indexed)", type: "date", kind: "field" },
      { name: "workOrder", type: "text", kind: "field" },
      { name: "part (PartNumber)", type: "int", kind: "fk", references: "HarnessPartNumber.id" },
      { name: "quantity / reworkQuantity", type: "number", kind: "field" },
      { name: "builtBy / visualCheck", type: "text", kind: "field" },
      { name: "comments", type: "text", kind: "field" },
      { name: "dataQualityNotes (import)", type: "text", kind: "field" },
      { name: "legacySource (indexed)", type: "text", kind: "field" },
    ],
  },
  {
    name: "HarnessPartNumber",
    source: "Harness Part Numbers (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 270,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Part Number)", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },

  // ---- Conformal Coating Checks (Operations, Altronic_PMO site) ----------------
  // BusinessIT#60 — the start-of-shift coating thickness check. Like crimp, a
  // check COPIES its spec's figures as well as pointing at it.
  {
    name: "CoatingCheck",
    source: "Coating Checks (Altronic_PMO site)",
    palette: "entity",
    group: "coating", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (derived)", type: "text", kind: "field" },
      { name: "measuredAt (indexed)", type: "date", kind: "field" },
      { name: "machine / operator", type: "text", kind: "field" },
      { name: "unit (mm / in)", type: "choice", kind: "field" },
      { name: "specId (SpecRef)", type: "int", kind: "fk", references: "CoatingSpec.id" },
      { name: "specName / minMm / maxMm / specUnit / coatedSides (copied)", type: "number", kind: "field" },
      { name: "uncoated1–3 / coated1–3 / averages", type: "number", kind: "field" },
      { name: "thicknessMm / thicknessIn / thicknessMils", type: "number", kind: "field" },
      { name: "outOfSpec", type: "bool", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
    ],
  },
  {
    // The Shop Floor kiosk's operator claims. ORDER_OP_KEY points at SAP's
    // operation (Fabric shopfloor.schedule), not a SharePoint list, so no FK.
    name: "SfbClaim",
    source: "SFB Claims (Altronic_PMO site)",
    palette: "entity",
    group: "shopfloor", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "ORDER_OP_KEY (SAP operation)", type: "text", kind: "field" },
      { name: "ORDER_NO / OPERATION / WORK_CENTER", type: "text", kind: "field" },
      { name: "BADGE_ID / EMPLOYEE_NAME", type: "text", kind: "field" },
      { name: "created (= started)", type: "datetime", kind: "field" },
      { name: "FINISHED_UTC / FINISH_REASON", type: "datetime", kind: "field" },
      { name: "OPEN_JOB_KEY (unique — the lock)", type: "text", kind: "field" },
      { name: "OPEN_BADGE_KEY (unique)", type: "text", kind: "field" },
      { name: "CLAIM_STATE (open / closed)", type: "text", kind: "field" },
      { name: "CLOSED_BY (admin / kiosk)", type: "text", kind: "field" },
    ],
  },
  {
    // When the kiosks close a job left running. Matched to a claim by the
    // WORK_CENTER text (a DEFAULT row covers the rest) — no SharePoint FK.
    name: "SfbWorkCenterSetting",
    source: "SFB Work Center Settings (Altronic_PMO site)",
    palette: "entity",
    group: "shopfloor", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (work center / DEFAULT)", type: "text", kind: "field" },
      { name: "CleanupEnabled", type: "bool", kind: "field" },
      { name: "CloseAfterHours (blank = default)", type: "number", kind: "field" },
      { name: "ShiftsPerDay (1–3, blank = default)", type: "number", kind: "field" },
      { name: "ShiftTimes (DEFAULT row: a line per shift)", type: "text", kind: "field" },
      { name: "JobsAtOnce (1–50, blank = default)", type: "number", kind: "field" },
      { name: "Note", type: "text", kind: "field" },
    ],
  },
  {
    // Groups of work centers. WorkCenters holds SAP codes as text (a work
    // center may be in several areas), and supervisors are matched by email —
    // no SharePoint FK either way.
    name: "SfbArea",
    source: "SFB Areas (Altronic_PMO site)",
    palette: "entity",
    group: "shopfloor", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (area name)", type: "text", kind: "field" },
      { name: "WorkCenters (one per line)", type: "text", kind: "field" },
      { name: "Supervisors (Name <email> lines)", type: "text", kind: "field" },
      { name: "SortOrder", type: "number", kind: "field" },
      { name: "BuildRequests (its supervisors see build requests)", type: "bool", kind: "field" },
    ],
  },
  {
    name: "CoatingSpec",
    source: "Coating Specs (Altronic_PMO site)",
    palette: "entity",
    group: "coating", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Spec)", type: "text", kind: "field" },
      { name: "minMm / maxMm (stored in mm)", type: "number", kind: "field" },
      { name: "specUnit (entered in: mm / in)", type: "choice", kind: "field" },
      { name: "coatedSides (1 or 2)", type: "number", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },
  {
    // Who the Operations emails go to — one row per person per alert. Email is
    // text picked from the directory, not a Person column, so no FK.
    name: "OperationsAlertRecipient",
    source: "Operations Alert Recipients (Altronic_PMO site)",
    palette: "entity",
    group: "coating", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (name)", type: "text", kind: "field" },
      { name: "email", type: "text", kind: "field" },
      { name: "alert", type: "choice", kind: "field" },
    ],
  },

  // ---- Crimp Height Checks (Harness, Altronic_PMO site) -----------------------
  // BusinessIT#55 — the paper Terminal Crimp Verification Chart (MFGFRM 002).
  // A check COPIES its spec's figures as well as pointing at it, so editing a
  // spec never re-judges a check already taken.
  {
    name: "CrimpCheck",
    source: "Crimp Height Checks (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (derived)", type: "text", kind: "field" },
      { name: "checkedAt (indexed)", type: "date", kind: "field" },
      { name: "checkPoint", type: "choice", kind: "field" },
      { name: "clockNumber / verifierClock", type: "text", kind: "field" },
      { name: "specId (SpecRef)", type: "int", kind: "fk", references: "CrimpSpec.id" },
      { name: "terminal / wireGauge / applicator (copied)", type: "text", kind: "field" },
      { name: "crimpHeight / tolerance (copied)", type: "number", kind: "field" },
      { name: "reading1–3 / average", type: "number", kind: "field" },
      { name: "outOfSpec", type: "bool", kind: "field" },
      { name: "applicatorChange / harnessOrAssembly / workOrder / notes", type: "text", kind: "field" },
      { name: "machineId (MachineRef)", type: "int", kind: "fk", references: "AltronicEquipment.id" },
      { name: "machine (copied)", type: "text", kind: "field" },
    ],
  },
  {
    // Who the Harness emails go to — one row per person per alert. Email is
    // text picked from the directory, not a Person column, so no FK.
    name: "HarnessAlertRecipient",
    source: "Harness Alert Recipients (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (name)", type: "text", kind: "field" },
      { name: "email", type: "text", kind: "field" },
      { name: "alert", type: "choice", kind: "field" },
    ],
  },
  {
    name: "CrimpSpec",
    source: "Crimp Specs (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Terminal)", type: "text", kind: "field" },
      { name: "applicator / wireGauge", type: "text", kind: "field" },
      { name: "manufacturerPartNumber", type: "text", kind: "field" },
      { name: "crimpHeight / tolerance", type: "number", kind: "field" },
      { name: "wire / insulation setting, table height", type: "text", kind: "field" },
      { name: "machines (Machines)", type: "int[]", kind: "fk", references: "AltronicEquipment.id" },
      { name: "notes", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },

  // ---- Pull Tests (Harness, Altronic_PMO site) ------------------------------
  // BusinessIT#64 — pulls on the Mark-10 WT3-200, read off it over USB. A test
  // COPIES its spec's minimum as well as pointing at it, like a crimp check.
  {
    name: "PullTest",
    source: "Pull Tests (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (derived)", type: "text", kind: "field" },
      { name: "testedAt (indexed)", type: "date", kind: "field" },
      { name: "checkPoint / readingSource", type: "choice", kind: "field" },
      { name: "specId (SpecRef)", type: "int", kind: "fk", references: "PullTestSpec.id" },
      { name: "terminal / wireGauge / applicator", type: "text", kind: "field" },
      { name: "minimumForce / specUnit / pullsRequired (copied)", type: "number", kind: "field" },
      { name: "pull1–5 / lowestPull / forceUnit", type: "number", kind: "field" },
      { name: "failed", type: "bool", kind: "field" },
      { name: "howFailed", type: "text", kind: "field" },
      { name: "clockNumber / harnessOrAssembly / workOrder / notes", type: "text", kind: "field" },
    ],
  },
  {
    name: "PullTestSpec",
    source: "Pull Test Specs (Altronic_PMO site)",
    palette: "entity",
    group: "harness", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Terminal, blank = any)", type: "text", kind: "field" },
      { name: "wireGauge / manufacturerPartNumber", type: "text", kind: "field" },
      { name: "minimumForce / forceUnit", type: "number", kind: "field" },
      { name: "pullsStart / pullsInProcess / pullsEnd (1–5, blank = 3)", type: "number", kind: "field" },
      { name: "specSource / specReference", type: "choice", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },

  // ---- Coils — Potting Sample Log (Altronic_PMO site) — no FKs between them
  {
    name: "PottingSampleEntry",
    source: "Coil-PottingSampleLog (Altronic_PMO site)",
    palette: "entity",
    group: "qc", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "date", type: "datetime", kind: "field" },
      { name: "volume", type: "number", kind: "field" },
      { name: "weight", type: "number", kind: "field" },
    ],
  },
  {
    name: "PottingLimits",
    source: "Coil-PottingLimit (Altronic_PMO site)",
    palette: "entity",
    group: "qc", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Lower/Upper Spec Limit)", type: "text", kind: "field" },
      { name: "limit", type: "number", kind: "field" },
    ],
  },
  {
    name: "PsrNotificationPerson",
    source: "Coil PSR Notification List (Altronic_PMO site)",
    palette: "entity",
    group: "qc", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "displayName (Title)", type: "text", kind: "field" },
      { name: "email", type: "text", kind: "field" },
    ],
  },
  {
    // Thirty-odd workflow columns live in `values`, keyed by the descriptors in
    // lib/grayMarketFields.ts — listing them all here would swamp the diagram.
    name: "GrayMarketRequest",
    source: "Gray Market Request (Altronic_PMO site)",
    palette: "entity",
    group: "supplyChain", width: 340,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (SAP P/N)", type: "text", kind: "field" },
      { name: "logNo (LogNo.Raw)", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "requestDate (TodaysDate)", type: "date", kind: "field" },
      { name: "dateCompleted", type: "date", kind: "field" },
      { name: "testingRequired", type: "choice", kind: "field" },
      { name: "requestor", type: "person", kind: "field" },
      { name: "partsLocation", type: "person", kind: "field" },
      { name: "watchers", type: "person[]", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "values (31 columns, incl. PartManufacturer)", type: "text", kind: "field" },
    ],
  },
  {
    // The workflow columns live in `values`, keyed by the descriptors in
    // lib/ecnFields.ts — on this list they're all named field_2 … field_12,
    // so their real names would tell a reader nothing anyway.
    //
    // No watchers and no requester: `submittedBy` is Graph's item-level
    // createdBy, which is why it's drawn as a field rather than an FK to
    // Person — there's no lookup column behind it.
    name: "ECN",
    source: "ECN NEW (Engineering site)",
    palette: "entity",
    group: "engineering", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "logNo (field_2)", type: "text", kind: "field" },
      { name: "title (part / assembly)", type: "text", kind: "field" },
      { name: "submittedBy (createdBy)", type: "person", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
      { name: "values (9 field_N columns)", type: "text", kind: "field" },
      { name: "distribution (multi-choice roles)", type: "choice", kind: "field" },
      { name: "distributedTo (Name <email> lines)", type: "text", kind: "field" },
      { name: "distributedAt", type: "datetime", kind: "field" },
    ],
  },
  {
    // BusinessIT#57. No FK: an ECN's ticked roles are matched to these rows
    // by the role's NAME, the MCN Distribution Groups arrangement.
    name: "EcnDistributionGroup",
    source: "ECN Distribution Groups (Engineering site)",
    palette: "entity",
    group: "engineering", width: 250,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "role (Title)", type: "text", kind: "field" },
      { name: "members (Name <email> lines)", type: "text", kind: "field" },
      { name: "sortOrder", type: "number", kind: "field" },
    ],
  },
  {
    // A standalone entity — no lookups in or out. The customer is a name
    // typed into Title, not a row in a Customers list. The CRM tool's
    // CustomerNote below is a SEPARATE list Sales also owns.
    name: "VisitReport",
    source: "Visit Reports (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "sales", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "customerName (Title)", type: "text", kind: "field" },
      { name: "rmName", type: "choice", kind: "field" },
      { name: "reasonForVisit", type: "choice", kind: "field" },
      { name: "visitSummary", type: "text", kind: "field" },
      { name: "actionItems", type: "text", kind: "field" },
      { name: "visitDate", type: "date", kind: "field" },
      { name: "customerStatus", type: "choice", kind: "field" },
      { name: "product", type: "text", kind: "field" },
      { name: "city (City0)", type: "text", kind: "field" },
      { name: "state (State0)", type: "choice", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    // The CRM tool's anchor — Contacts, SpecialPricingEntry and
    // CapacityEntry each carry a lookup back to a row here (salesOrderEntry
    // site, the ALTRONICSALESTEAM/OrderEntry subsite).
    name: "CustomerNote",
    source: "Customer Notes (salesOrderEntry site)",
    palette: "entity",
    group: "sales", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "customerName (Title)", type: "text", kind: "field" },
      { name: "oldCustomerNumber", type: "text", kind: "field" },
      { name: "sapCustomerNumber", type: "text", kind: "field" },
      { name: "generalNotes", type: "text", kind: "field" },
      { name: "complianceNotes", type: "text", kind: "field" },
      { name: "group", type: "choice", kind: "field" },
      { name: "customerTypes", type: "choice[]", kind: "field" },
      { name: "csr", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "kam", type: "int", kind: "fk", references: "Person.id" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    name: "CustomerContact",
    source: "Customer Contacts (salesOrderEntry site)",
    palette: "entity",
    group: "sales", width: 270,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
      { name: "customerId", type: "int", kind: "fk", references: "CustomerNote.id" },
      { name: "email", type: "text", kind: "field" },
      { name: "phoneNumber", type: "text", kind: "field" },
      { name: "jobTitle", type: "text", kind: "field" },
      { name: "contactNotes", type: "text", kind: "field" },
    ],
  },
  {
    name: "SpecialPricingEntry",
    source: "Special Pricing (salesOrderEntry site)",
    palette: "entity",
    group: "sales", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Title)", type: "text", kind: "field" },
      { name: "customerId", type: "int", kind: "fk", references: "CustomerNote.id" },
      { name: "pricingNotes", type: "text", kind: "field" },
      { name: "aiPartNumber", type: "text", kind: "field" },
    ],
  },
  {
    name: "CapacityEntry",
    source: "Capacity (salesOrderEntry site)",
    palette: "entity",
    group: "sales", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "partNumber (Title)", type: "text", kind: "field" },
      { name: "customerId", type: "int", kind: "fk", references: "CustomerNote.id" },
      { name: "description", type: "text", kind: "field" },
      { name: "weeklyMax", type: "number", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
      { name: "customerPartNumber (CustomerP/N)", type: "text", kind: "field" },
    ],
  },
  {
    // The SRM tool's anchor — SupplierContact and SupplierIssue each carry a
    // lookup back to a row here (BPReference, on the PMO site).
    name: "Supplier",
    source: "Suppliers List (Altronic_PMO site)",
    palette: "entity",
    group: "supplyChain", width: 310,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Title)", type: "text", kind: "field" },
      { name: "companyName", type: "text", kind: "field" },
      { name: "businessPartnerNumber", type: "text", kind: "field" },
      { name: "address", type: "text", kind: "field" },
      { name: "website", type: "text", kind: "field" },
      { name: "supplierScore", type: "text", kind: "field" },
      { name: "category (Category)", type: "choice", kind: "field" },
      { name: "coreCompetencies (Sub-Category)", type: "choice[]", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "primarySupplyFocus", type: "text", kind: "field" },
      { name: "panelsOnly", type: "bool", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
      { name: "assignedBuyer", type: "int", kind: "fk", references: "Person.id" },
      { name: "supplierIdentifier", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "pointOfContactId", type: "int", kind: "fk", references: "SupplierContact.id" },
      // The four scores are the FALLBACK — SAP's figures (Fabric, by BP #) win.
      { name: "allDeliveries (if SAP has none)", type: "number", kind: "field" },
      { name: "supplierPerformanceRate (if SAP has none)", type: "number", kind: "field" },
      { name: "logisticalPerformance (QualityPeformance)", type: "number", kind: "field" },
      { name: "qualityPerformance (QualityPerformance)", type: "number", kind: "field" },
    ],
  },
  {
    name: "SupplierContact",
    source: "Supplier Contact List (Altronic_PMO site)",
    palette: "entity",
    group: "supplyChain", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
      { name: "firstName", type: "text", kind: "field" },
      { name: "lastName", type: "text", kind: "field" },
      { name: "supplierId (BPReference)", type: "int", kind: "fk", references: "Supplier.id" },
      { name: "email", type: "text", kind: "field" },
      { name: "phone", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "category (ContactCategory)", type: "choice", kind: "field" },
      { name: "contactNotes", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "SupplierIssue",
    source: "Supplier Issue Tracker (Altronic_PMO site)",
    palette: "entity",
    group: "supplyChain", width: 280,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (Title)", type: "text", kind: "field" },
      { name: "supplierId (BPReference)", type: "int", kind: "fk", references: "Supplier.id" },
      { name: "description", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "resolution", type: "text", kind: "field" },
      { name: "severity", type: "choice", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    // Standalone: a supplier we don't buy from yet has no BP number, so there
    // is nothing to point at Supplier. The contact is plain text — a person
    // at another company is not in this tenant's directory.
    name: "SupplierColdCall",
    source: "Supplier Cold Call Log (Altronic_PMO site)",
    palette: "entity",
    group: "supplyChain", width: 260,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "company (Title)", type: "text", kind: "field" },
      { name: "website", type: "text", kind: "field" },
      { name: "commodity", type: "text", kind: "field" },
      { name: "contactName", type: "text", kind: "field" },
      { name: "contactEmail", type: "text", kind: "field" },
      { name: "contactPhone", type: "text", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
    ],
  },
  {
    // A standalone entity — no lookups in or out. No Watchers column, so
    // (same as ECN) `submittedBy` is Graph's item-level createdBy rather
    // than an FK to Person. `deltaCost` is a genuine SharePoint calculated
    // column even though originalCost/newCost are TEXT, not Currency.
    name: "CostImpactNotice",
    source: "Cost Impact Portal (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "supplyChain", width: 340,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (part)", type: "text", kind: "field" },
      { name: "supplier", type: "text", kind: "field" },
      { name: "sapNumber", type: "text", kind: "field" },
      { name: "oldPartNumber", type: "text", kind: "field" },
      { name: "mpn", type: "text", kind: "field" },
      { name: "originalCost", type: "text", kind: "field" },
      { name: "newCost", type: "text", kind: "field" },
      { name: "deltaCost (calculated)", type: "number", kind: "field" },
      { name: "timeOfImpact", type: "choice", kind: "field" },
      { name: "usedOnPanels", type: "choice", kind: "field" },
      { name: "whereUsed", type: "text", kind: "field" },
      { name: "eau", type: "text", kind: "field" },
      { name: "bpReference", type: "text", kind: "field" },
      { name: "notes (Comments)", type: "text", kind: "field" },
      { name: "submittedBy (createdBy)", type: "person", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    // Supply Chain Notices. A standalone entity — ProjectReference is a plain
    // TEXT column here, not a lookup, so there is no FK to Project; the three
    // person columns are drawn as fields (same as GrayMarketRequest) rather
    // than connectors to Person, which sits 5,000px above on this canvas.
    //
    // Four internal names lie about what they hold, so the real column is
    // shown in brackets beside the domain name — lib/scnFields.ts is the one
    // place that translation lives. Title is the app-generated SCN#, a global
    // 4-digit sequence since 2024 (lib/scnNumber.ts). The three multi-choice
    // columns are checklists, not pills. Task List is a Hyperlink column ARC
    // reads and never writes.
    name: "Scn",
    source: "SCN Dashboard (ALTRONICSALESTEAM/SCN subsite)",
    palette: "entity",
    group: "supplyChain", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "scnNumber (Title, YYYY-NNNN)", type: "text", kind: "field" },
      { name: "product (Progress)", type: "text", kind: "field" },
      { name: "category (Priority)", type: "choice", kind: "field" },
      { name: "status (SCNStatus)", type: "choice", kind: "field" },
      { name: "approvalStatus", type: "choice", kind: "field" },
      { name: "description / notes", type: "text", kind: "field" },
      { name: "assignedTo", type: "person[]", kind: "field" },
      { name: "owner", type: "person[]", kind: "field" },
      { name: "watchers", type: "person[]", kind: "field" },
      { name: "oldNumber (PartsEffected) / sapNumber", type: "text", kind: "field" },
      { name: "drawingNumber / partDescription / ecn", type: "text", kind: "field" },
      { name: "preliminaryReviews / secondaryReview / projectStatus", type: "choice[]", kind: "field" },
      { name: "ltsExpires (EOLExpires) / ltbExpires / fixtureReview", type: "date", kind: "field" },
      { name: "signOffStatus / finalDisposition / salesHistory", type: "text", kind: "field" },
      { name: "taskList (Hyperlink, read-only)", type: "link", kind: "field" },
      { name: "year / projectReference (text)", type: "text", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    // Standalone — `department` is a code-level enum (DASHBOARD_DEPARTMENTS)
    // matched against the Dashboard's own section titles, not a SharePoint
    // lookup, so there's no FK to draw. Order is per-department, admin-set.
    name: "QuickLink",
    source: "Quick Links list",
    palette: "entity",
    group: "core", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "label", type: "text", kind: "field" },
      { name: "url", type: "text", kind: "field" },
      { name: "department", type: "choice", kind: "field" },
      { name: "order", type: "int", kind: "field" },
    ],
  },
  {
    // CoilPN and CoilOtherFaultList are app-managed picker sources, not
    // SharePoint lookup columns, so their usage is intentionally not an FK.
    name: "CoilDefectLogEntry",
    source: "QCCoils (Engineering site)",
    palette: "entity",
    group: "qc", width: 390,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "coilPartNumber (Title)", type: "text", kind: "field" },
      { name: "date", type: "date", kind: "field" },
      { name: "failed", type: "number", kind: "field" },
      { name: "named defect counters", type: "number", kind: "field" },
      { name: "otherFaultTable", type: "JSON[]", kind: "field" },
      { name: "otherFault.defect / count / comment", type: "text / number / text", kind: "field" },
    ],
  },
  {
    name: "CoilPartNumber",
    source: "CoilPN (Engineering site)",
    palette: "entity",
    group: "qc", width: 270,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (part number)", type: "text", kind: "field" },
    ],
  },
  {
    name: "CoilOtherFault",
    source: "CoilOtherFaultList (Engineering site)",
    palette: "entity",
    group: "qc", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title (defect)", type: "text", kind: "field" },
    ],
  },
  {
    // The custom QC equipment log. Standalone — no lookups in or out; its
    // files are list-item attachments.
    name: "QualityFixture",
    source: "QFLOG (Altronic_PMO site)",
    palette: "entity",
    group: "qc", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "number (Title)", type: "text", kind: "field" },
      { name: "description (field_1)", type: "text", kind: "field" },
      { name: "comment (field_2)", type: "text", kind: "field" },
      { name: "location", type: "text", kind: "field" },
      { name: "partNumbers", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
    ],
  },
  {
    name: "QualityFixtureRole",
    source: "Quality Fixture Roles (Altronic_PMO site)",
    palette: "entity",
    group: "qc", width: 250,
    columns: [
      { name: "email (Title)", type: "text", kind: "fk", references: "Person.email" },
      { name: "personName", type: "text", kind: "field" },
      { name: "roles (editor / admin)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    // A standalone entity — no lookups in or out. Same shape as VisitReport
    // above: a simple log on its own site, added 2026-09-01.
    name: "QcTimeEntry",
    source: "QC Time Tracking (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "project (Title)", type: "text", kind: "field" },
      { name: "week", type: "number", kind: "field" },
      { name: "dateIntoQc", type: "date", kind: "field" },
      { name: "dateStarted", type: "date", kind: "field" },
      { name: "sapNo", type: "text", kind: "field" },
      { name: "serialNo", type: "text", kind: "field" },
      { name: "performedBy (multi-person)", type: "person[]", kind: "field" },
      { name: "performedByRaw", type: "text", kind: "field" },
      { name: "hoursRaw", type: "text", kind: "field" },
      { name: "effortType", type: "choice", kind: "field" },
      { name: "notes", type: "text", kind: "field" },
    ],
  },
  {
    name: "FeatureRequest",
    source: "ARC Feature Requests (Engineering site)",
    palette: "entity",
    group: "core", width: 340,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "title", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "department", type: "choice", kind: "field" },
      { name: "requestedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "priority", type: "choice", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "targetVersion", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    // The MFGFRM-038 checklist, ONE ROW PER ECN. The 84 per-item answers live
    // in a single `answers` JSON column rather than 84 columns or 84 rows —
    // 1,800+ ECNs x 84 items would be 150,000+ list items, past SharePoint's
    // 5,000 threshold. The four item* counts are real columns so a SharePoint
    // view can answer "which checklists are outstanding" without parsing it.
    //
    // The template (item text, the On-ECN and requires-review flags) and the
    // RACI matrix are NOT here — both are identical on every ECN and live in
    // src/lib/ecnChecklistTemplate.ts and src/lib/ecnChecklistRaci.ts.
    name: "EcnChecklist",
    source: "ECN Checklists (Engineering site)",
    palette: "entity",
    group: "engineering", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "ecnId (EcnRef)", type: "int", kind: "fk", references: "ECN.id" },
      { name: "title (the ECN's Log#)", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "templateRevision", type: "text", kind: "field" },
      { name: "answers (84 items, JSON)", type: "text", kind: "field" },
      { name: "itemsTotal / Complete / Na / Flagged", type: "int", kind: "field" },
      { name: "completedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "completedDate", type: "date", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    // Material Review Board. Every workflow column on the list is called
    // field_N — lib/mrbFields.ts is the only place that translation lives —
    // so the real names are shown beside the domain ones here.
    //
    // NO person columns, NO Communication and NO Watchers, which is why this
    // table has no FK to Person at all and no comment row. `dataFormat` is
    // the load-bearing one: it separates the ~97 live entries from 2,863
    // rows of retained Excel history.
    name: "MrbEntry",
    source: "MRB Data (Altronic_PMO site)",
    palette: "entity",
    group: "supplyChain", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "sapNumber (Title)", type: "text", kind: "field" },
      { name: "mrbDate (field_1)", type: "date", kind: "field" },
      { name: "oldPartNumber (field_2)", type: "text", kind: "field" },
      { name: "quantity (field_3)", type: "number", kind: "field" },
      { name: "description (field_4)", type: "text", kind: "field" },
      { name: "reason (field_5)", type: "text", kind: "field" },
      { name: "whereCaused (field_6)", type: "choice", kind: "field" },
      { name: "panelDepartment (PanelDepartment)", type: "bool", kind: "field" },
      { name: "disposition (field_7)", type: "choice", kind: "field" },
      { name: "vendorName (field_8)", type: "text", kind: "field" },
      { name: "pricePerUnit / pricePerIssue", type: "currency", kind: "field" },
      { name: "notes (field_11, NOT a thread)", type: "text", kind: "field" },
      { name: "dataFormat (field_12)", type: "choice", kind: "field" },
      { name: "sourceYear (field_13)", type: "number", kind: "field" },
      { name: "provenance (field_14-23)", type: "text", kind: "field" },
      { name: "hasAttachments", type: "bool", kind: "field" },
    ],
  },
  {
    name: "PanelQcIssue",
    source: "PANEL COMPONENT FAILURES (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "panelSerialNumber / panelPartNumber", type: "text", kind: "field" },
      { name: "date", type: "date", kind: "field" },
      { name: "subComponentPartNumber / description", type: "text", kind: "field" },
      { name: "subComponentSerialNumber", type: "text", kind: "field" },
      { name: "defectCategory", type: "text", kind: "fk", references: "PanelQcDefect.name" },
      { name: "failureReported / panelsResolution", type: "text", kind: "field" },
      { name: "repairTechnician / repairIssueFound / repairResolution", type: "text", kind: "field" },
      { name: "repairDefectCategory", type: "choice", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "PanelQcDefect",
    source: "PANEL COMPONENT DEFECTS (ALTRONICPANELTEAM site)",
    palette: "entity",
    group: "panels", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
    ],
  },
  // ----- Insourcing Quotes (Customer Service / Sales, Altronic_PMO site) -----
  // Quote → Line. A line carries the part's final material, labor and
  // overhead (% of material) and its ONE target GM. The two lookups
  // (CustomerRef, QuoteRef) are SINGLE lookups written as bare integers. The
  // task links (item ids) and project refs (titles) point into other lists —
  // one on another site collection — and nothing in SharePoint enforces
  // them, so they are plain fields, no FK.
  {
    name: "QuoteCustomer",
    source: "Quote Customers (Altronic_PMO site)",
    palette: "entity",
    group: "quotes", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
      { name: "customerCode (unique, frozen)", type: "text", kind: "field" },
      { name: "customerNumber (SAP sold-to)", type: "text", kind: "field" },
      { name: "active", type: "bool", kind: "field" },
      { name: "note (customer notes, shown on quotes)", type: "text", kind: "field" },
    ],
  },
  {
    name: "QuoteRole",
    source: "Quote Roles (Altronic_PMO site)",
    palette: "entity",
    group: "quotes", width: 300,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "email (Title)", type: "text", kind: "field" },
      { name: "personName", type: "text", kind: "field" },
      { name: "roles (viewer/quoter/manager)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    name: "Quote",
    source: "Quotes (Altronic_PMO site)",
    palette: "entity",
    group: "quotes", width: 360,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "quoteNumber (Title, unique)", type: "text", kind: "field" },
      { name: "quoteBase", type: "text", kind: "field" },
      { name: "rev", type: "int", kind: "field" },
      { name: "customerId", type: "int", kind: "fk", references: "QuoteCustomer.id" },
      { name: "status", type: "choice", kind: "field" },
      { name: "validityDays", type: "int", kind: "field" },
      { name: "contactName / contactEmail", type: "text", kind: "field" },
      { name: "budgetary", type: "bool", kind: "field" },
      { name: "budgetaryText", type: "text", kind: "field" },
      { name: "quoteNotes", type: "text", kind: "field" },
      { name: "customerReference", type: "text", kind: "field" },
      { name: "customerType", type: "choice", kind: "field" },
      { name: "customerDataRev / leadTime (printed)", type: "text", kind: "field" },
      { name: "statusNote (internal)", type: "text", kind: "field" },
      { name: "assignedTo (internal)", type: "person", kind: "field" },
      { name: "projectContext", type: "text", kind: "field" },
      { name: "projectFolder (IC Quotes folder name)", type: "text", kind: "field" },
      { name: "alternates (JSON)", type: "text", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "watchers", type: "person[]", kind: "field" },
      { name: "engineering / operationsTaskId", type: "int", kind: "field" },
      { name: "engineering / operationsProjectRef (title)", type: "text", kind: "field" },
    ],
  },
  {
    name: "QuoteAssembly",
    source: "Quote Assemblies (Altronic_PMO site)",
    palette: "entity",
    group: "quotes", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "altronicPartNumber (Title)", type: "text", kind: "field" },
      { name: "quoteId", type: "int", kind: "fk", references: "Quote.id" },
      { name: "lineNo", type: "int", kind: "field" },
      { name: "quotedQty (≥ 1, default 1)", type: "int", kind: "field" },
      { name: "materialCost (Cost)", type: "currency", kind: "field" },
      { name: "laborCost", type: "currency", kind: "field" },
      { name: "materialOverheadPct (% of material)", type: "number", kind: "field" },
      { name: "sapPartNumber (####-####-##)", type: "text", kind: "field" },
      { name: "customerPartNumber", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "priceBreaks (JSON, ≤3)", type: "text", kind: "field" },
      { name: "targetGM (the line's one margin)", type: "number", kind: "field" },
      { name: "manualPrice", type: "currency", kind: "field" },
      { name: "targetPrice (customer's, $)", type: "currency", kind: "field" },
      { name: "targetPriceEur (optional)", type: "number", kind: "field" },
      { name: "eurUsdRate (default 1.12)", type: "number", kind: "field" },
      { name: "estimatedEau", type: "int", kind: "field" },
      { name: "moq — MOQ / Mult (printed)", type: "text", kind: "field" },
      { name: "lineNotes (printed)", type: "text", kind: "field" },
      { name: "lineTable (JSON, printed)", type: "text", kind: "field" },
      { name: "customerPrice (stored)", type: "currency", kind: "field" },
    ],
  },
  // ----- Sales Pricing (Customer Service / Sales, ALTRONICSALESTEAM site) -----
  // Six lists with UNIQUE permissions. Pricing Requests (every role) holds the
  // final price only; the other four data lists hold cost and are managers /
  // admins only — the real boundary. RequestRef and WorksheetRef are SINGLE
  // lookups written as bare integers. Customer data, quote lines, sub-assembly
  // lines and both History columns are JSON, shown as plain fields.
  {
    name: "PricingRole",
    source: "Pricing Roles (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "pricing", width: 320,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "email (Title)", type: "text", kind: "field" },
      { name: "personName", type: "text", kind: "field" },
      { name: "roles (requester/manager/admin)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    name: "PricingRequest",
    source: "Pricing Requests (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "pricing", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "requestNumber (Title, unique)", type: "text", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "altronicPartNumber", type: "text", kind: "field" },
      { name: "sapPartNumber", type: "text", kind: "field" },
      { name: "requestedDescription", type: "text", kind: "field" },
      { name: "description", type: "text", kind: "field" },
      { name: "mpg", type: "text", kind: "field" },
      { name: "requestedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "customerSoldTo / name / group", type: "text", kind: "field" },
      { name: "listPrice", type: "currency", kind: "field" },
      { name: "customerDiscountPct", type: "number", kind: "field" },
      { name: "customerPrice", type: "currency", kind: "field" },
      { name: "leaveAsContactFactory", type: "boolean", kind: "field" },
      { name: "pricedBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "addedToSapBy", type: "int", kind: "fk", references: "Person.id" },
      { name: "cancelReason", type: "text", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "PricingHistory",
    source: "Pricing History (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "pricing", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "requestNumber (Title, unique)", type: "text", kind: "field" },
      { name: "requestId (RequestRef)", type: "int", kind: "fk", references: "PricingRequest.id" },
      { name: "cost / costSource", type: "currency", kind: "field" },
      { name: "distributorDiscountPct / source", type: "number", kind: "field" },
      { name: "targetGM", type: "number", kind: "field" },
      { name: "listPrice", type: "currency", kind: "field" },
      { name: "baseGM / customerGM", type: "number", kind: "field" },
      { name: "mpg · avg GM · count", type: "text", kind: "field" },
      { name: "familyPrefix · avg GM · count", type: "text", kind: "field" },
      { name: "pricingNote", type: "text", kind: "field" },
      { name: "history (JSON, append-only)", type: "text", kind: "field" },
    ],
  },
  {
    name: "NewProductWorksheet",
    source: "New Product Pricing (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "pricing", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "worksheetNumber (Title, unique)", type: "text", kind: "field" },
      { name: "status (Active/Cancelled)", type: "choice", kind: "field" },
      { name: "rev", type: "int", kind: "field" },
      { name: "productName", type: "text", kind: "field" },
      { name: "requestId (RequestRef)", type: "int", kind: "fk", references: "PricingRequest.id" },
      { name: "customerSoldTo / name", type: "text", kind: "field" },
      { name: "overheadPct", type: "number", kind: "field" },
      { name: "mpg / distributorDiscountPct", type: "number", kind: "field" },
      { name: "targetGM / baseGM", type: "number", kind: "field" },
      { name: "unitCost / listPrice", type: "currency", kind: "field" },
      { name: "priceBreaks (JSON, ≤3)", type: "text", kind: "field" },
      { name: "comparisonParts (JSON, SAP #s)", type: "text", kind: "field" },
      { name: "history (JSON, per revision)", type: "text", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },
  {
    name: "SubAssembly",
    source: "NP Sub-Assemblies (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "pricing", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "name (Title)", type: "text", kind: "field" },
      { name: "kind (Sub-Assembly / Part)", type: "choice", kind: "field" },
      { name: "altronicPartNumber / sapPartNumber", type: "text", kind: "field" },
      { name: "worksheetId (WorksheetRef)", type: "int", kind: "fk", references: "NewProductWorksheet.id" },
      { name: "rev", type: "int", kind: "field" },
      { name: "sortOrder", type: "int", kind: "field" },
      { name: "quantityPerProduct", type: "number", kind: "field" },
      { name: "overheadPct (optional)", type: "number", kind: "field" },
      { name: "pricing (JSON, own price)", type: "text", kind: "field" },
      { name: "lines (JSON — CSV, by hand or SAP)", type: "text", kind: "field" },
      { name: "fileName", type: "text", kind: "field" },
      { name: "uploadedAt / uploadedBy", type: "datetime", kind: "field" },
    ],
  },
  {
    name: "CustomerQuote",
    source: "Customer Quotes (ALTRONICSALESTEAM site)",
    palette: "entity",
    group: "pricing", width: 330,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "quoteNumber (Title, unique)", type: "text", kind: "field" },
      { name: "quoteBase", type: "text", kind: "field" },
      { name: "rev", type: "int", kind: "field" },
      { name: "status", type: "choice", kind: "field" },
      { name: "validityDays", type: "int", kind: "field" },
      { name: "customer (JSON)", type: "text", kind: "field" },
      { name: "lines (JSON)", type: "text", kind: "field" },
      { name: "quoteNotes", type: "text", kind: "field" },
      { name: "comments (Communication)", type: "text", kind: "field" },
      { name: "watchers", type: "int[]", kind: "fk", references: "Person.id" },
    ],
  },

  // ---- Human Resources (HR site — not created yet; mock data until it is) ----
  // The manager and every "who ticked it" are TEXT ("Name <email>"), not person
  // columns, so there is no FK to Person from New Hires.
  {
    name: "HrRole",
    source: "HR Roles (HR site)",
    palette: "entity",
    group: "hr", width: 290,
    columns: [
      { name: "email (Title)", type: "text", kind: "fk", references: "Person.email" },
      { name: "personName", type: "text", kind: "field" },
      { name: "roles (new hire / sap / it / admin)", type: "text", kind: "field" },
      { name: "note", type: "text", kind: "field" },
    ],
  },
  {
    name: "NewHire",
    source: "New Hires (HR site)",
    palette: "entity",
    group: "hr", width: 290,
    columns: [
      { name: "id", type: "int", kind: "pk" },
      { name: "displayName (Title)", type: "text", kind: "field" },
      { name: "startDate", type: "date", kind: "field" },
      { name: "legal / preferred first, last name", type: "text", kind: "field" },
      { name: "email (WorkEmail)", type: "text", kind: "field" },
      { name: "jobTitle · department", type: "text", kind: "field" },
      { name: "employmentType", type: "choice", kind: "field" },
      { name: "manager (Name <email>)", type: "text", kind: "field" },
      { name: "fab # · personal # · emp #", type: "text", kind: "field" },
      { name: "needsComputer · deskLocation", type: "text", kind: "field" },
      { name: "itTicketNumber · itTicketLink", type: "text", kind: "field" },
      { name: "4 steps (…At + …By)", type: "text", kind: "field" },
      { name: "status (derived)", type: "choice", kind: "field" },
      { name: "cancelledAt / By / Reason", type: "text", kind: "field" },
    ],
  },
];

// ----- Connections (FK → target). Cardinality at each end: "one" | "many" --
export const CONNECTIONS: Connection[] = [
  // Task → Project, Person
  { fromTable: "Task", fromColumn: "parentProjectId", toTable: "Project", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Task", fromColumn: "relatedProjects", toTable: "Project", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Task", fromColumn: "assigned", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Task", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  // Task → EIR (a promoted task links back to its source EIR, one-to-one)
  { fromTable: "Task", fromColumn: "eirReference", toTable: "EIR", toColumn: "id", fromCard: "one", toCard: "one" },
  // EcnChecklist → ECN (one checklist per ECN), Person
  { fromTable: "EcnChecklist", fromColumn: "ecnId (EcnRef)", toTable: "ECN", toColumn: "id", fromCard: "one", toCard: "one" },
  { fromTable: "EcnChecklist", fromColumn: "completedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "EcnChecklist", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  // EIR → Project, Person
  { fromTable: "EIR", fromColumn: "projectReferences", toTable: "Project", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "EIR", fromColumn: "reporter", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "EIR", fromColumn: "assignedEngineers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "EIR", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  // TestSheet → Project, Task, Person
  { fromTable: "TestSheet", fromColumn: "parentProjectId", toTable: "Project", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "TestSheet", fromColumn: "parentTaskId", toTable: "Task", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "TestSheet", fromColumn: "tester", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  // Admin → Person
  { fromTable: "Admin", fromColumn: "email", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  // EirRole → Person
  { fromTable: "EirRole", fromColumn: "email", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  { fromTable: "MaintenanceRole", fromColumn: "email", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  // Comment → Task & EIR
  { fromTable: "Comment", fromColumn: "parentId", toTable: "Task", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Comment", fromColumn: "parentId", toTable: "EIR", toColumn: "id", fromCard: "many", toCard: "one" },
  // List-item attachments — both Tasks and EIRs. Tasks ALSO mirror uploads
  // into a ProjectFolder/ProjectFile pair (see below) so the same file is
  // attributable to both the task and the project.
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "Task", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "EIR", toColumn: "id", fromCard: "many", toCard: "one" },
  // ProjectFolder routing: every Project has one folder, every folder
  // holds many files. Tasks discover their folder by project lookupId.
  { fromTable: "ProjectFolder", fromColumn: "projectReference", toTable: "Project", toColumn: "id", fromCard: "one", toCard: "one" },
  { fromTable: "ProjectFile", fromColumn: "folderId", toTable: "ProjectFolder", toColumn: "id", fromCard: "many", toCard: "one" },
  // Operations Task List — its own Project/Equipment lookups, not Engineering's.
  { fromTable: "OperationsTask", fromColumn: "parentProjectId", toTable: "OperationsProject", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "OperationsTask", fromColumn: "equipmentId", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "OperationsTask", fromColumn: "assigned", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "OperationsTask", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Comment", fromColumn: "parentId", toTable: "OperationsTask", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "OperationsTask", toColumn: "id", fromCard: "many", toCard: "one" },
  // CMMS — the maintenance module, on the same PMO site. Equipment stops being
  // a name-only picker here and becomes the hub: both CMMS lists point at it,
  // and it points at itself (ParentAsset, a sub-assembly's parent — drawn as an
  // fk column but not as a connector, same as Task.parentTaskId).
  //
  // The Operations Task List and the work orders reference EACH OTHER: a
  // promoted task keeps MaintenanceTaskReference, and the work order it made
  // keeps OperationsTaskReference. One-to-one in both directions — a task is
  // promoted at most once.
  { fromTable: "AltronicEquipment", fromColumn: "responsibleTech", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "equipmentId", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "one" },
  // Department and Location were CHOICE columns until 2026-08-28. As lookups,
  // the shop can add a value itself (a list-item write, which Sites.Selected
  // allows) instead of needing a column change nobody has rights for — and a
  // rename carries every record pointing at it.
  { fromTable: "AltronicEquipment", fromColumn: "departmentRef", toTable: "MaintenanceDepartment", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "AltronicEquipment", fromColumn: "locationRef", toTable: "MaintenanceLocation", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "departmentRef", toTable: "MaintenanceDepartment", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "locationRef", toTable: "MaintenanceLocation", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "ScheduledMaintenance", fromColumn: "departmentRef", toTable: "MaintenanceDepartment", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "ScheduledMaintenance", fromColumn: "locationRef", toTable: "MaintenanceLocation", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "scheduleRef", toTable: "ScheduledMaintenance", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "operationsTaskRef", toTable: "OperationsTask", toColumn: "id", fromCard: "one", toCard: "one" },
  { fromTable: "OperationsTask", fromColumn: "maintenanceTaskRef", toTable: "MaintenanceTask", toColumn: "id", fromCard: "one", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "assigned", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "reportedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "completedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MaintenanceTask", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Comment", fromColumn: "parentId", toTable: "MaintenanceTask", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "MaintenanceTask", toColumn: "id", fromCard: "many", toCard: "one" },
  // The asset's own manuals, wiring diagrams and nameplate photos — hung off
  // the machine rather than off whichever work order last needed them.
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "one" },
  // Scheduled Maintenance has no Communication column, so no Comment row here.
  //
  // Nor is there a relationship row for the hourmeter: a run-hours schedule
  // reads its asset's CurrentMachineHours through the equipmentId lookup it
  // already has, so the meter path adds no new edge to this diagram — only the
  // two number columns above.
  { fromTable: "ScheduledMaintenance", fromColumn: "equipmentId", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "ScheduledMaintenance", fromColumn: "assignedTo", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "ScheduledMaintenance", fromColumn: "lastCompletedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "ScheduledMaintenance", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  // Build Requests — master-detail pair on the Engineering site. Items join
  // to their header via BuildRequestNoLookupId; both levels have their own
  // Communication thread + Watchers.
  { fromTable: "BuildRequestItem", fromColumn: "buildRequestId", toTable: "BuildRequest", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "BuildRequest", fromColumn: "projectReference", toTable: "Project", toColumn: "id", fromCard: "many", toCard: "many" },
  // The ONE stored half of the task <-> build request link, written when a
  // request is raised from a task ("Create Build Request"). The task page's
  // link back is DERIVED from this column — the Task list has no build
  // request column, deliberately, so the two can never disagree. It is also
  // what routes a mirrored comment between the two (lib/commentMirror.ts).
  { fromTable: "BuildRequest", fromColumn: "taskReference", toTable: "Task", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "BuildRequest", fromColumn: "eirReference", toTable: "EIR", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "BuildRequest", fromColumn: "requestor", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "BuildRequest", fromColumn: "engineerAssigned", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "BuildRequestItem", fromColumn: "projectReference", toTable: "Project", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "BuildRequestItem", fromColumn: "taskRef", toTable: "Task", toColumn: "id", fromCard: "many", toCard: "one" },
  // Panels — own site + own project reference list; person/comment/attachment
  // relationships mirror the Operations pattern.
  { fromTable: "PanelOrder", fromColumn: "projectReference", toTable: "PanelProject", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelOrder", fromColumn: "engineerAssigned", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelOrder", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "PanelUserRole", fromColumn: "user", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Comment", fromColumn: "parentId", toTable: "PanelOrder", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "PanelOrder", toColumn: "id", fromCard: "many", toCard: "one" },
  // Panel Tasks — same site + shared Panel Project Reference list.
  { fromTable: "PanelTask", fromColumn: "projectReference", toTable: "PanelProject", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelTask", fromColumn: "panelOrderRef", toTable: "PanelOrder", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelBom", fromColumn: "panelOrderRef", toTable: "PanelOrder", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelTask", fromColumn: "assigned", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "PanelTask", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Comment", fromColumn: "parentId", toTable: "PanelTask", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "PanelTask", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelTimeOff", fromColumn: "teamMember", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  // Teradyne — four lists on the PMO site, all single-value lookups pointing
  // INTO the three reference lists. No Comment/Attachment rows: the log has no
  // Communication column and takes no files. Employee 1 and Employee 2 are two
  // separate columns aimed at the same list, not one multi-value lookup.
  { fromTable: "TeradyneLogEntry", fromColumn: "product", toTable: "TeradyneProduct", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "TeradyneLogEntry", fromColumn: "employee1", toTable: "TeradyneEmployee", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "TeradyneLogEntry", fromColumn: "employee2", toTable: "TeradyneEmployee", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "TeradyneLogEntry", fromColumn: "remark", toTable: "TeradyneRemark", toColumn: "id", fromCard: "many", toCard: "one" },
  // MCNs — three single-person columns, watchers, and the Operations task link.
  { fromTable: "MCN", fromColumn: "originatedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MCN", fromColumn: "assignedEngineer", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MCN", fromColumn: "approvedBy (+ approvedDate)", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "MCN", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "MCN", fromColumn: "operationsTask (OperationsTaskRef)", toTable: "OperationsTask", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "McnRole", fromColumn: "email (Title)", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  // HR Roles — matched to the signed-in person by address.
  { fromTable: "HrRole", fromColumn: "email (Title)", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  // Plant Map — links held inside a layout's JSON.
  { fromTable: "PlantLayout", fromColumn: "items[].componentId (LayoutJson)", toTable: "LayoutComponent", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "PlantLayout", fromColumn: "items[].equipmentId (LayoutJson)", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "PlantLayout", fromColumn: "supersedesId", toTable: "PlantLayout", toColumn: "id", fromCard: "one", toCard: "one" },
  { fromTable: "PlantMapRole", fromColumn: "email (Title)", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  // Harness Production Log — one single lookup into the admin-managed part list.
  { fromTable: "HarnessLogEntry", fromColumn: "part (PartNumber)", toTable: "HarnessPartNumber", toColumn: "id", fromCard: "many", toCard: "one" },
  // Crimp Height Checks — one single lookup into the admin-managed specs.
  { fromTable: "CrimpCheck", fromColumn: "specId (SpecRef)", toTable: "CrimpSpec", toColumn: "id", fromCard: "many", toCard: "one" },
  // Pull Tests — the same shape, into their own specs.
  { fromTable: "PullTest", fromColumn: "specId (SpecRef)", toTable: "PullTestSpec", toColumn: "id", fromCard: "many", toCard: "one" },
  // The presses: a spec names several, a check the one it was taken on.
  { fromTable: "CrimpSpec", fromColumn: "machines (Machines)", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "CrimpCheck", fromColumn: "machineId (MachineRef)", toTable: "AltronicEquipment", toColumn: "id", fromCard: "many", toCard: "one" },
  // Conformal Coating Checks — one single lookup into the admin-managed specs.
  { fromTable: "CoatingCheck", fromColumn: "specId (SpecRef)", toTable: "CoatingSpec", toColumn: "id", fromCard: "many", toCard: "one" },
  // CSA Listings — certificates attach to the list item; no other relationships.
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "CsaListing", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "QualityFixture", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "QualityFixtureRole", fromColumn: "email (Title)", toTable: "Person", toColumn: "email", fromCard: "one", toCard: "one" },
  // CRM tool — CustomerNote is the hub; the other three all point INTO it.
  { fromTable: "CustomerNote", fromColumn: "csr", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "CustomerNote", fromColumn: "kam", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "CustomerContact", fromColumn: "customerId", toTable: "CustomerNote", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "SpecialPricingEntry", fromColumn: "customerId", toTable: "CustomerNote", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "CapacityEntry", fromColumn: "customerId", toTable: "CustomerNote", toColumn: "id", fromCard: "many", toCard: "one" },
  // SRM tool — Supplier is the hub; SupplierContact and SupplierIssue point INTO it,
  // and Supplier points back at SupplierContact for its one Point of Contact.
  { fromTable: "Supplier", fromColumn: "assignedBuyer", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "Supplier", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Supplier", fromColumn: "pointOfContactId", toTable: "SupplierContact", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "SupplierContact", fromColumn: "supplierId (BPReference)", toTable: "Supplier", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "SupplierContact", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "SupplierIssue", fromColumn: "supplierId (BPReference)", toTable: "Supplier", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "SupplierIssue", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  // ARC Feature Requests — RequestedBy is single-person, auto-filled on
  // create and never re-picked; Watchers starts as just the requester.
  { fromTable: "FeatureRequest", fromColumn: "requestedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "FeatureRequest", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "Attachment", fromColumn: "parentId", toTable: "FeatureRequest", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PanelQcIssue", fromColumn: "defectCategory", toTable: "PanelQcDefect", toColumn: "name (Title)", fromCard: "many", toCard: "one" },
  { fromTable: "PanelQcIssue", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  // Insourcing Quotes — Quote → Final assembly → Component, plus the customer.
  { fromTable: "Quote", fromColumn: "customerId", toTable: "QuoteCustomer", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "QuoteAssembly", fromColumn: "quoteId", toTable: "Quote", toColumn: "id", fromCard: "many", toCard: "one" },
  // Sales Pricing — History and worksheets point at the request; sub-assemblies at their worksheet.
  { fromTable: "PricingHistory", fromColumn: "requestId (RequestRef)", toTable: "PricingRequest", toColumn: "id", fromCard: "one", toCard: "one" },
  { fromTable: "NewProductWorksheet", fromColumn: "requestId (RequestRef)", toTable: "PricingRequest", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "SubAssembly", fromColumn: "worksheetId (WorksheetRef)", toTable: "NewProductWorksheet", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PricingRequest", fromColumn: "requestedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PricingRequest", fromColumn: "pricedBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PricingRequest", fromColumn: "addedToSapBy", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "one" },
  { fromTable: "PricingRequest", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "CustomerQuote", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
  { fromTable: "NewProductWorksheet", fromColumn: "watchers", toTable: "Person", toColumn: "id", fromCard: "many", toCard: "many" },
];

export function AboutView() {
  const navigate = useNavigate();
  const isAdmin = useIsAdmin();

  return (
    <div className="mx-auto max-w-[1100px] px-4 py-4 sm:px-6 sm:py-6">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 inline-flex items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="mb-6 rounded-lg border border-border bg-surface p-5">
        <div className="mb-2 flex items-center gap-2">
          <Info className="h-4 w-4 text-fg-muted" />
          <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">
            About this app
          </h1>
          <span className="ml-auto text-xs text-fg-muted">v{CURRENT_VERSION}</span>
        </div>
        <p className="text-sm leading-relaxed text-fg-muted">
          <strong>ARC — the Altronic Resource Center</strong> — is a
          company-wide platform that brings every department's tools and
          processes into one app behind a single sign-in.{" "}
          <em>Every team. One ARC. Always forward.</em> Engineering is the
          first team aboard (task tracker, kanban board, EIR log, test-sheet
          log), with more departments to follow. It runs as a static React SPA
          on GitHub Pages, signs you in through Microsoft Entra ID, and
          reads/writes SharePoint lists via Microsoft Graph (plus the
          SharePoint REST API for list-item attachments).
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <Link
            to="/manual"
            className="inline-flex items-center gap-1 rounded-md border border-accent bg-accent/10 px-2 py-1 font-medium text-accent transition-colors hover:bg-accent/20"
          >
            <BookOpen className="h-3 w-3" /> User Manual
          </Link>
          <a
            href="https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering/Lists/Project%20Task%20List/AllItems.aspx"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-fg-muted hover:border-fg-muted hover:text-fg"
          >
            <ExternalLink className="h-3 w-3" /> Project Task List
          </a>
          <a
            href="https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering/Lists/Test%20Results/AllItems.aspx"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-fg-muted hover:border-fg-muted hover:text-fg"
          >
            <ExternalLink className="h-3 w-3" /> Test Results
          </a>
          <a
            href="https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering/Lists/EIREngineering%20Information%20Request/AllItems.aspx"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-fg-muted hover:border-fg-muted hover:text-fg"
          >
            <ExternalLink className="h-3 w-3" /> EIRs
          </a>
          {isAdmin && (
            <a
              href="https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering/Lists/Admins/AllItems.aspx"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-fg-muted hover:border-fg-muted hover:text-fg"
            >
              <ExternalLink className="h-3 w-3" /> Admins
            </a>
          )}
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-2 py-1 text-fg-muted hover:border-fg-muted hover:text-fg"
          >
            Back to tasks
          </Link>
        </div>
      </div>

      <DirectoryStatusSection />

      <Section
        title="What an SPA is"
        description="Using ARC as an example — a primer for anyone used to server-rendered apps like Power Apps."
      >
        <SpaPrimer />
      </Section>

      <Section
        title="System flow"
        description="Top-down. A request starts in the browser, travels through the SPA's view → hook → API layers, then either short-circuits to the mock store (demo mode) or out to Graph / SharePoint REST. Tokens come from MSAL."
      >
        <div className="flex flex-col items-stretch gap-2">
          {SYSTEM_TIERS.map((tier, i) => (
            <div key={tier.label}>
              <TierBlock label={tier.label} nodes={tier.nodes} />
              {i < SYSTEM_TIERS.length - 1 && <TierArrow />}
            </div>
          ))}
        </div>
        <Legend
          items={[
            { palette: "ui", label: "SPA" },
            { palette: "auth", label: "Entra ID" },
            { palette: "gateway", label: "Graph / SP REST" },
            { palette: "list", label: "SharePoint list" },
            { palette: "mock", label: "Demo / mailbox" },
          ]}
        />
      </Section>

      <Section
        title="Data model"
        description="ER diagram of the SharePoint schema. Each table is one entity (a list, or a derived concept). PK rows are flagged in red; FK rows are flagged blue. Connectors show foreign-key relationships with crow's-foot cardinality at each end (○ = one, ⋖ = many). Tables are grouped by department. Zoom with the buttons, Ctrl/⌘ + scroll or a pinch, drag to move around, and hover or tap a table to trace its relationships."
      >
        <ErDiagram
          tables={SCHEMA_TABLES}
          groups={ER_GROUPS}
          connections={CONNECTIONS}
          hubTables={ER_HUB_TABLES}
        />
        <Legend
          items={[
            { palette: "entity", label: "Entity (SharePoint list)" },
            { palette: "shared", label: "Shared concept" },
          ]}
        />
      </Section>

      <div className="mt-6 rounded-lg border border-dashed border-border bg-surface-2/40 p-4 text-xs text-fg-muted">
        <strong className="text-fg">For contributors:</strong> if you add a
        new view, route, hook category, API surface, or SharePoint list, edit
        the data arrays at the top of{" "}
        <code className="rounded-sm bg-bg px-1 py-0.5">src/views/AboutView.tsx</code>{" "}
        in the same commit.
      </div>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-6 rounded-lg border border-border bg-surface p-4 sm:p-5">
      <h2 className="font-display text-base font-semibold text-fg sm:text-lg">{title}</h2>
      <p className="mt-1 text-xs text-fg-muted">{description}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

// =============================================================================
// Staff-directory status — makes the (otherwise silent) tenant-directory read
// visible, and offers a one-click recovery. This is where you look when
// someone reports "I can't see / @-mention certain people": either the
// directory loaded (count shown) or it didn't (reason shown + a Retry button
// that re-requests access and surfaces a missing admin consent).
// =============================================================================

function StatusLine({
  tone,
  icon,
  children,
}: {
  tone: "ok" | "error";
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm",
        tone === "ok"
          ? "border-cooper-green/40 bg-cooper-green/10 text-fg"
          : "border-cooper-red/40 bg-cooper-red/10 text-fg",
      )}
    >
      <span className={tone === "ok" ? "text-cooper-green" : "text-cooper-red"}>{icon}</span>
      <span>{children}</span>
    </div>
  );
}

function DirectoryStatusSection() {
  const diag = useDirectoryDiagnostics(true);
  const qc = useQueryClient();
  const [granting, setGranting] = useState(false);
  const [grantError, setGrantError] = useState<string | null>(null);

  const probe = diag.data;

  async function handleGrant() {
    setGranting(true);
    setGrantError(null);
    try {
      await grantDirectoryAccess();
      // New token now carries the scope — refresh both the pickers' directory
      // and this card's probe so the fix is visible immediately.
      await qc.invalidateQueries({ queryKey: DIRECTORY_KEY });
      await diag.refetch();
    } catch (err) {
      const msg =
        err && typeof err === "object" && "errorMessage" in err
          ? String((err as { errorMessage?: string }).errorMessage ?? "").split("\n")[0]
          : "";
      setGrantError(msg || "Sign-in was cancelled or blocked.");
    } finally {
      setGranting(false);
    }
  }

  return (
    <Section
      title="Staff directory (assignment & @-mentions)"
      description="Powers who you can pick to assign or @-mention. It reads the company directory from Microsoft Graph under a separate permission (User.ReadBasic.All). When it can't, the pickers quietly fall back to only people already on an item — which looks like 'certain people are missing.'"
    >
      <div className="space-y-3">
        {diag.isLoading ? (
          <p className="text-sm text-fg-muted">Checking directory access…</p>
        ) : probe?.mock ? (
          <StatusLine tone="ok" icon={<Users className="h-4 w-4" />}>
            Demo mode — {probe.count} sample people.
          </StatusLine>
        ) : probe?.ok ? (
          <StatusLine tone="ok" icon={<CheckCircle2 className="h-4 w-4" />}>
            Connected — {probe.count.toLocaleString()} people loaded from the company directory.
          </StatusLine>
        ) : (
          <>
            <StatusLine tone="error" icon={<AlertTriangle className="h-4 w-4" />}>
              Couldn't read the directory
              {probe?.error ? (
                <>
                  {" — "}
                  <span className="font-mono text-xs">{probe.error}</span>
                </>
              ) : null}
              .
            </StatusLine>
            <p className="text-xs leading-relaxed text-fg-muted">
              Most often this means your signed-in session predates the permission being
              granted, or{" "}
              <code className="rounded-sm bg-bg px-1 py-0.5">User.ReadBasic.All</code> hasn't been
              admin-consented on the <strong>Engineering Task System</strong> app registration
              yet. Click below to re-request access — if a Microsoft prompt appears asking to
              “read all users’ basic profiles,” the consent hasn't been granted (an admin can
              approve it right there; otherwise send it to IT).
            </p>
          </>
        )}

        {!probe?.mock && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleGrant}
              disabled={granting}
              className="inline-flex items-center gap-1.5 rounded-md border border-accent bg-accent/10 px-3 py-1.5 text-xs font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-60"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", granting && "animate-spin")} />
              {granting ? "Requesting…" : "Retry / grant access"}
            </button>
            {grantError && <span className="text-xs text-cooper-red">{grantError}</span>}
          </div>
        )}
      </div>
    </Section>
  );
}

// =============================================================================
// SPA primer — long-form explanation of what a Single Page Application is and
// why the Altronic app was built as one. Lives above the diagrams because the
// diagrams assume you already know the SPA model. Collapsed by default via
// <details> so it doesn't dominate the page for people who already get it.
// =============================================================================
function SpaPrimer() {
  return (
    <details className="group" open>
      <summary className="cursor-pointer select-none rounded-md border border-border bg-bg px-3 py-2 text-xs font-medium text-fg-muted hover:text-fg group-open:mb-4">
        <span className="group-open:hidden">Read primer</span>
        <span className="hidden group-open:inline">Hide primer</span>
      </summary>
      <div className="space-y-4 text-sm leading-relaxed text-fg">
        <p>
          A Single Page Application loads one HTML document on first visit,
          then runs entirely in the browser. Subsequent navigation and
          interactions are handled by JavaScript locally rather than by
          requesting new pages from a server. The browser becomes the
          application runtime. The server becomes a data API.
        </p>
        <p>
          This is fundamentally different from the traditional
          request-response model used by Power Apps, classic ASP.NET, PHP,
          Rails, and similar frameworks, where every click round-trips
          through a server that renders HTML and sends it back.
        </p>

        <PrimerHeading>How the Altronic app works</PrimerHeading>
        <p>When a user visits the app:</p>
        <ol className="list-decimal space-y-1 pl-6 text-fg-muted">
          <li>The browser requests the URL from GitHub Pages</li>
          <li>
            GitHub Pages returns a ~1 KB HTML shell plus references to a
            JavaScript bundle (~125 KB gzipped) and a CSS file
          </li>
          <li>
            The browser downloads and executes the JavaScript, which
            constructs the entire UI in the empty root div
          </li>
          <li>
            The JavaScript authenticates the user against Entra ID via MSAL
            using OAuth 2.0 PKCE flow
          </li>
          <li>
            Once authenticated, the JavaScript calls Microsoft Graph directly
            to fetch task data from SharePoint
          </li>
          <li>The UI renders against that data</li>
        </ol>
        <p>
          From this point forward, the browser does not request HTML from
          any server. When the user clicks between List view, Kanban view,
          and task detail pages, the URL updates via the History API, the
          JavaScript swaps in the relevant component, and the screen
          updates instantly with no network call. When the user edits a
          task, the JavaScript makes a single PATCH request to Microsoft
          Graph and updates local state. The user sees the change
          immediately while the network request completes in the background.
        </p>

        <PrimerHeading>Three independent systems</PrimerHeading>
        <p>The Altronic app has three completely independent participants:</p>
        <ul className="space-y-2 pl-1 text-fg-muted">
          <li>
            <strong className="text-fg">GitHub Pages</strong> hosts the
            static files. It serves the HTML, CSS, and JavaScript on first
            visit and is never involved again. It never sees SharePoint
            data, never sees user credentials, and could not access either
            even if asked.
          </li>
          <li>
            <strong className="text-fg">The user's browser</strong> is
            where the application actually runs. After the initial
            download, it talks directly to Microsoft Graph using the
            user's auth token. The browser holds all the application
            state, all the rendering logic, and all the business logic for
            the UI.
          </li>
          <li>
            <strong className="text-fg">Microsoft Graph and SharePoint</strong>{" "}
            are the data backend. The browser reads and writes here,
            authenticated as the user. Microsoft enforces all permissions.
            We didn't build any of this.
          </li>
        </ul>
        <p>
          The user's identity is what ties them together. Their browser
          downloads our code from GitHub, then uses their Microsoft
          credentials to access their own SharePoint data.
        </p>

        <PrimerHeading>Why this was the right architecture for this app</PrimerHeading>
        <ul className="space-y-2 pl-1 text-fg-muted">
          <li>
            <strong className="text-fg">Performance after first load.</strong>{" "}
            Every interaction is local. Filtering the task list, switching
            from List to Kanban, opening the detail view, applying a sort —
            these all happen in memory with no network round-trip. Power
            Apps round-trips through Microsoft's servers for nearly every
            interaction. That's the latency difference users feel.
          </li>
          <li>
            <strong className="text-fg">Deployment simplicity.</strong> Just
            static files on a CDN. No application server to run, patch,
            scale, or pay for. GitHub Pages costs nothing. Microsoft Graph
            is included in the existing M365 license. Total infrastructure
            cost for the app: zero additional dollars.
          </li>
          <li>
            <strong className="text-fg">Architectural decoupling.</strong>{" "}
            The frontend and backend are independent. We can rewrite the
            frontend without touching SharePoint. If Microsoft replaces
            Graph with something else, we'd swap the data layer without
            changing the UI. With Power Apps, the frontend and backend are
            entangled in a proprietary platform.
          </li>
          <li>
            <strong className="text-fg">No delegation limits.</strong> Power
            Apps' 2,000-record limit doesn't exist here. Microsoft Graph
            handles pagination natively and we walk through it transparently.
            Users see the complete dataset, always.
          </li>
          <li>
            <strong className="text-fg">Modern interactivity.</strong>{" "}
            Drag-and-drop Kanban, optimistic UI updates, smooth modal
            transitions, mobile-responsive layouts. All standard SPA
            patterns that would be either impossible or painful in Power Apps.
          </li>
        </ul>

        <PrimerHeading>What this costs</PrimerHeading>
        <ul className="space-y-2 pl-1 text-fg-muted">
          <li>
            <strong className="text-fg">First-load latency.</strong> The
            user waits 500–1500&nbsp;ms on a fresh visit while the
            JavaScript downloads and executes. After that, navigation is
            instant. Power Apps has its own first-load cost (downloading
            the Power Apps runtime, which is ~10&nbsp;MB), so we're
            actually faster on first load too, but it's worth understanding
            the trade-off exists.
          </li>
          <li>
            <strong className="text-fg">JavaScript expertise required.</strong>{" "}
            Maintaining the app requires real frontend skills. Power Apps
            can be modified by anyone with the platform license. The SPA
            can be modified by anyone who understands React and TypeScript,
            which is a smaller pool but a more capable one.
          </li>
          <li>
            <strong className="text-fg">Framework evolution.</strong> SPA
            frameworks change faster than backend ones. We're using React 18
            and modern patterns in 2026. In five years we may need to
            migrate to whatever's current. This is a real maintenance
            commitment.
          </li>
        </ul>

        <PrimerHeading>The mental shift for someone coming from server-rendered apps</PrimerHeading>
        <p>
          The biggest conceptual change is that the server doesn't render
          anything. There are no view templates, no controllers returning
          HTML, no MVC pattern in the traditional sense. The server
          (Microsoft Graph) only returns JSON. The browser owns the
          entire UI.
        </p>
        <p>
          If you've worked in XAML, SwiftUI, or any other declarative UI
          framework, React will feel familiar — you describe what the UI
          should look like given current state, and the framework handles
          updating the DOM. If you're coming from imperative DOM
          manipulation or server-side templating, the model takes a few
          days to internalise, but the productivity gain is significant
          once it clicks.
        </p>
        <p>
          For an internal platform with the interactivity needs of
          ARC, the SPA architecture is the
          right call. We get sub-100&nbsp;ms interactions, zero
          infrastructure cost, full control over UX, and a stack we can
          evolve over time. The trade-offs that hurt SPAs (SEO, first-load
          on slow networks, framework churn) are non-issues for our use
          case.
        </p>
      </div>
    </details>
  );
}

function PrimerHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mt-2 font-display text-sm font-semibold text-fg sm:text-base">
      {children}
    </h3>
  );
}

function TierBlock({ label, nodes }: Tier) {
  return (
    <div className="rounded-md border border-border bg-bg p-3 sm:p-4">
      <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-muted">
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {nodes.map((n) => (
          <DiagramNode key={n.label} node={n} />
        ))}
      </div>
    </div>
  );
}

function TierArrow() {
  return (
    <div className="flex justify-center py-1">
      <ArrowDown className="h-4 w-4 text-fg-muted" />
    </div>
  );
}

function DiagramNode({
  node,
  className,
}: {
  node: NodeSpec;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-md border px-3 py-2 shadow-xs",
        PALETTE[node.palette],
        className,
      )}
    >
      <div className="text-sm font-semibold">{node.label}</div>
      {node.hint && <div className="mt-0.5 text-[11px] text-fg-muted">{node.hint}</div>}
    </div>
  );
}

function Legend({
  items,
}: {
  items: { palette: PaletteKey; label: string }[];
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-[11px]">
      <span className="font-semibold uppercase tracking-wider text-fg-muted">
        Legend
      </span>
      {items.map((it) => (
        <span key={it.label} className="inline-flex items-center gap-1.5">
          <span
            className={cn(
              "inline-block h-3 w-3 rounded-xs border",
              PALETTE[it.palette],
            )}
          />
          <span className="text-fg-muted">{it.label}</span>
        </span>
      ))}
    </div>
  );
}

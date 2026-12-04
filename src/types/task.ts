// =============================================================================
// Domain types — modelled directly on the SharePoint columns we discovered
// during PowerShell exploration. Field names match the SharePoint internal
// `name` (not the displayName) because that's what Graph returns under
// `item.fields`.
// =============================================================================

/** All allowed Status values, in the order they should appear on the Kanban board. */
export const STATUSES = [
  "BACKLOG",
  "SELECTED FOR DEVELOPMENT",
  "In Progress",
  "On Hold",
  "Blocked",
  "Complete",
] as const;

export type Status = (typeof STATUSES)[number];

export const PRIORITIES = ["Low", "Medium", "High"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const CATEGORIES = [
  "Software",
  "Hardware",
  "UI",
  "Drawing",
  "Documentation",
  "Field Trial",
  "Build Request",
  "Product Certification",
  "Label Change",
  "PCB",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const LABELS = [
  "bug",
  "documentation",
  "duplicate",
  "enhancement",
  "good first issue",
  "help wanted",
  "invalid",
  "question",
  "wontfix",
] as const;
export type Label = (typeof LABELS)[number];

/** A person reference, as stored in the `Assigned` / `Watchers` person fields. */
export interface Person {
  displayName: string;
  email?: string;
  /** SharePoint user lookup ID (used when writing back). */
  lookupId?: number;
}

/** One parsed comment from the `Communication` field. */
export interface Comment {
  /** Date the comment was created. */
  timestamp: Date;
  /** Author's display name. */
  authorName: string;
  /** Author's email (used for @-mention rendering and avatars later). */
  authorEmail: string;
  /** HTML body as authored. Render through a sanitizer before injecting. */
  bodyHtml: string;
  /** Attachments captured with the comment. Empty array if none. */
  attachments?: CommentAttachment[];
}

/**
 * A file or image attached to a comment.
 *
 * In demo/mock mode these live in memory only — `objectUrl` is a blob URL
 * from URL.createObjectURL(). When real mode is wired up, attachments will
 * be uploaded to a SharePoint document library with rules to be defined
 * later; at that point we'll add a `sharepointUrl` field and the upload
 * step will go through src/api/attachments.ts.
 */
export interface CommentAttachment {
  /** Stable id within the comment (used as a React key). */
  id: string;
  /** Original filename as the user uploaded it. */
  filename: string;
  /** MIME type from the File object (e.g. "image/png"). */
  contentType: string;
  /** File size in bytes. */
  sizeBytes: number;
  /** Blob URL for previewing during the session. Revoke when no longer needed. */
  objectUrl?: string;
}

/** A parent project reference, resolved from the lookup. */
export interface ProjectReference {
  lookupId: number;
  title: string; // e.g. "0000-Engineering Apps"
  /** Free-text project description. Only populated for lists that have one (e.g. Operations Projects' ProjectDescription column) — undefined elsewhere. */
  description?: string;
}

/**
 * The Dashboard's department sections, in the order they're rendered.
 * Shared between `DashboardView`'s `SECTION_TITLES` and the Quick Links
 * feature — a link is tagged with one of these, and the admin table groups
 * by it. Kept as ONE array so the two never drift into naming a department
 * differently.
 */
export const DASHBOARD_DEPARTMENTS = [
  "Engineering",
  "Panels",
  "Operations",
  "Harness",
  "Coils",
  "Quality Control",
  "Supply Chain",
  "Customer Service / Sales",
  // Shown only to HR Roles holders. Needs scripts/add-department-choice.ps1
  // run before deploying — Quick Links' Department column is a strict choice.
  "Human Resources",
] as const;

export type DashboardDepartment = (typeof DASHBOARD_DEPARTMENTS)[number];

/**
 * Row in the Quick Links SharePoint list — an admin-managed external link
 * shown as a button above a department's cards on the Dashboard. `order` is
 * an admin-set integer, unique only within a department, ascending; a tie
 * (e.g. two rows created before ordering existed) breaks on `id` so the
 * sort is always total. `id` is the SP list item id.
 */
export interface QuickLink {
  id: number;
  label: string;
  url: string;
  department: DashboardDepartment;
  order: number;
}

/**
 * Row in the Admins SharePoint list. Drives header-visibility and admin-
 * page access. `id` is the SP list item id (used for delete).
 */
export interface AdminEntry {
  id: number;
  email: string;
  displayName: string;
  /** Optional note like "Engineering Manager" — purely cosmetic. */
  note: string;
}

/**
 * EIR role tags. These gate which fields a user may edit on an EIR:
 *   - "engineer"     → may edit the Engineering Response field
 *   - "supply chain" → may edit the Buyer Code field
 * A user can hold both. The field→role map lives in EirDetailView.
 */
export const EIR_ROLES = ["engineer", "supply chain"] as const;
export type EirRole = (typeof EIR_ROLES)[number];

/**
 * Row in the EIR Roles SharePoint list (admin-managed). One entry per user,
 * keyed by email, carrying the set of role tags. `id` is the SP list item id
 * (used for update/delete).
 */
export interface EirRoleEntry {
  id: number;
  email: string;
  displayName: string;
  roles: EirRole[];
  /** Optional note — purely cosmetic. */
  note: string;
}

/**
 * Maintenance (CMMS) role tags — a TWO-LEVEL list, the same mechanism as
 * EIR_ROLES with its own tag namespace.
 *
 * Held lowercase in the domain whatever casing the SharePoint choice column
 * uses; api/maintenanceRoles.ts normalises on the way in.
 *
 * **`admin` implies `tech`** (see maintenanceAccessFrom in
 * lib/maintenanceRoles.ts) — the column may only hold one value per person:
 *
 *   "tech"  → may complete a work order, and may log a PM (Start / Complete /
 *             Skip) off a schedule.
 *   "admin" → everything a tech can do, PLUS creating / editing / retiring PM
 *             schedules and managing the asset register, departments and
 *             locations.
 *
 * Raising a work order, editing an open one, commenting and attaching are
 * deliberately NOT gated — anyone signed in does those.
 *
 * `admin` here is the MAINTENANCE admin, not ARC's global Admins list. An ARC
 * admin always counts as one (see useMyMaintenanceRoles) so a roles list
 * nobody holds `admin` on isn't a door locked from the inside.
 *
 * As with the EIR roles this is UI-level gating; the real boundary is the
 * SharePoint permission on the list.
 */
export const MAINTENANCE_ROLES = ["tech", "admin"] as const;
export type MaintenanceRole = (typeof MAINTENANCE_ROLES)[number];

/** Row in the Maintenance Roles list. Same shape as EirRoleEntry. */
export interface MaintenanceRoleEntry {
  id: number;
  /** The person's EMAIL. Never a display name — a name grants nothing. */
  email: string;
  displayName: string;
  roles: MaintenanceRole[];
  /** Optional note — purely cosmetic. */
  note: string;
}

/**
 * A bare reference to another task — just the bits we need to render a
 * pill/link without re-fetching the full task. Used for parent and child
 * task references.
 */
export interface TaskRef {
  id: number;
  numberedTitle: string;
  status: Status;
}

/**
 * Value of the task's `EIRReference` column — a SharePoint **Hyperlink**
 * field. When a task is promoted from an EIR, `url` points at that EIR's
 * detail page in ARC and `label` is the EIR number (shown as the link
 * text). Graph reads/writes hyperlink columns as `{ Url, Description }`;
 * this is the normalised domain shape (see `parseHyperlinkField` in
 * `taskMapper.ts` and the write path in `createTask`).
 */
export interface TaskEirReference {
  /** Absolute URL to the source EIR's detail page. */
  url: string;
  /** Display text — the EIR number, e.g. "EIR_2025-0001". */
  label: string;
}

/** The fully-shaped task we work with in the UI. */
export interface Task {
  /** SharePoint list item ID (numeric, used in API paths). */
  id: number;
  /** Auto-generated public-facing identifier, e.g. "T115-0000-Title". */
  numberedTitle: string;
  /** Plain title (no prefix). */
  title: string;
  /** Long-form description (HTML or plain text). */
  description: string;
  status: Status;
  priority: Priority | null;
  category: Category | null;
  labels: Label[];
  dueDate: Date | null;
  createdAt: Date;
  modifiedAt: Date;
  /** Author lookup ID; resolved to a Person if we have the directory. */
  authorLookupId: number;
  /**
   * The person who created the task, resolved from the list item's
   * `createdBy.user` (Graph returns this by default — no extra request
   * needed). Null if the response didn't include it (older mock items
   * pre-dating this field, or odd Graph responses).
   */
  author: Person | null;
  /**
   * Person who last modified this record. Resolved from Graph's default
   * `lastModifiedBy.user` (displayName + email), same way `author`
   * resolves from `createdBy.user`. Optional so old mocks / fixtures
   * built before this field landed still type-check.
   */
  editor?: Person | null;
  /** Editor lookup ID. */
  editorLookupId: number;
  /** Parent project — null if not set. */
  parentProject: ProjectReference | null;
  /** Other related projects (multi-value lookup). Empty array if none. */
  relatedProjects: ProjectReference[];
  /** Parent task — null if this task is top-level. */
  parentTask: TaskRef | null;
  /**
   * Child tasks (derived — not stored on the task itself; computed by
   * scanning other tasks whose parent points at this one).
   */
  childTasks: TaskRef[];
  /** People the task is assigned to. */
  assigned: Person[];
  /** People watching for updates. */
  watchers: Person[];
  /**
   * Software revision string — free-text field used for tracking which
   * firmware / app version a task targets. The SharePoint internal field
   * name needs to be verified; the mapper assumes `SoftwareRevision`.
   */
  softwareRevision: string;
  /**
   * Source EIR link, when this task was promoted from an EIR (the
   * `EIRReference` Hyperlink column). Null for tasks created directly.
   * Its presence is what ties a task back to an EIR — used to prompt for
   * a final resolution on completion and to write that back to the EIR's
   * Engineering Response. See `TaskEirReference`.
   */
  eirReference: TaskEirReference | null;
  /** Parsed comments, newest first. */
  comments: Comment[];
  /** Whether the item has SharePoint attachments. */
  hasAttachments: boolean;
  /**
   * Raw SharePoint `fields` bag from Graph. Kept around so feature-specific
   * UI (e.g. the PCB checklist on category=PCB tasks) can read columns
   * the typed mapper doesn't surface, without forcing every new
   * conditional field through the type definition.
   */
  rawFields?: Record<string, unknown>;
}

// =============================================================================
// Test Results list — separate SharePoint list, see
// https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering/Lists/Test%20Results
//
// Linked to tasks via the Task Reference lookup field; one task may have
// zero or many test sheets. Both Project Reference and Task Reference
// point to the same lists the rest of the app uses, so creating a test
// sheet from a task is a matter of writing two LookupIds.
// =============================================================================

/** A bare reference to a parent task — just the bits needed to render a link. */
export interface TaskReferenceLite {
  id: number;
  numberedTitle: string;
}

/** A single test sheet from the Test Results list. */
export interface TestSheet {
  id: number;
  title: string;
  product: string;
  serialNumber: string;
  purpose: string;
  results: string;
  testDate: Date | null;
  /** Parent project lookup (resolved to title when projects list is loaded). */
  parentProject: ProjectReference | null;
  /** Parent task lookup. */
  parentTask: TaskReferenceLite | null;
  /** Single-person field. */
  tester: Person | null;
  testingSteps: string;
  firmwareVersion: string;
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
}

export interface TestSheetItemFields {
  Title?: string;
  Product?: string;
  SerialNumber?: string;
  Purpose?: string;
  Results?: string;
  TestDate?: string;
  ProjectReferenceLookupId?: string | number;
  TaskReferenceLookupId?: string | number;
  Tester?: unknown;
  TestingSteps?: string;
  FirmwareVersion?: string;
  [key: string]: unknown;
}

// =============================================================================
// EIR (Engineering Information Request) list — separate SharePoint list:
// https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering/Lists/EIREngineering%20Information%20Request
//
// Acts a lot like a task: has a Title, Description, status workflow, a
// pipe-delimited Communication field for comments, lookups to a Project,
// and people fields (single Reporter + multi Assigned Engineers + multi
// Watchers). Adds part-detail fields (MFG, P/N, EAU, etc.) that tasks
// don't have.
// =============================================================================

export const EIR_STATUSES = [
  "Under Review",
  "EIR Not Accepted",
  "Response Accepted",
  "Response Not Accepted",
  "Closed",
] as const;
export type EirStatus = (typeof EIR_STATUSES)[number];

export const EIR_RESOLUTIONS = [
  "Pending",
  "Resolved",
  "EIR Not Approved",
  "Promoted to Task",
] as const;
export type EirResolution = (typeof EIR_RESOLUTIONS)[number];

export const EIR_REQUEST_TYPES = ["EIR", "ECR", "Temporary Deviation"] as const;
export type EirRequestType = (typeof EIR_REQUEST_TYPES)[number];

export const EIR_REQUESTED_PRIORITIES = ["High", "Medium", "Low"] as const;
export type EirRequestedPriority = (typeof EIR_REQUESTED_PRIORITIES)[number];

export const EIR_RISK_LEVELS = ["Level 1", "Level 2", "Level 3"] as const;
export type EirRiskLevel = (typeof EIR_RISK_LEVELS)[number];

export const EIR_RISK_PARTS = ["Active", "InActive"] as const;
export type EirRiskPart = (typeof EIR_RISK_PARTS)[number];

export const EIR_MEETING_RELEVANTS = ["Yes", "No"] as const;
export type EirMeetingRelevant = (typeof EIR_MEETING_RELEVANTS)[number];

/** Buyer Code choice column on the EIR list (code - buyer name). */
export const EIR_BUYER_CODES = [
  "001 - Patricia Scarnecchia",
  "002 - Adele Riffle",
  "003 - Katie Fleming",
  "004 - Danielle Opatich",
  "005 - Michelle Evans",
  "081 - Panels",
] as const;
export type EirBuyerCode = (typeof EIR_BUYER_CODES)[number];

/** A single EIR row from the Engineering Information Request list. */
export interface Eir {
  id: number;
  /** "EIR No" — the human-readable identifier like EIR-1234. */
  eirNo: string;
  title: string;
  description: string;
  requestType: EirRequestType | null;
  status: EirStatus;
  resolution: EirResolution;
  requestedPriority: EirRequestedPriority | null;

  reporter: Person | null;
  assignedEngineers: Person[];
  watchers: Person[];
  /**
   * Project Reference is a multi-value Lookup column on the EIR list —
   * same shape as the Tasks list's "Related Projects" (also called
   * `ProjectReference` there). Stored as an array of project lookups;
   * may be empty if no project was selected.
   */
  parentProjects: ProjectReference[];
  /** Free-text reference to a task (e.g. the NumberedTitle or item id). */
  taskReference: string;

  engineeringResponse: string;

  // Part details
  whereUsed: string;
  eau: string;
  currentStock: string;
  mfg: string;
  mfgPartNumber: string;
  currentPrice: string;
  /**
   * Stock and cost NOW (BusinessIT#23) — Supply Chain updates these at any
   * time. `currentStock` / `currentPrice` above hold the figures from when
   * the EIR was raised and are SHOWN as Initial Stock / Initial Cost; their
   * names follow the SharePoint columns, which kept their internal names.
   */
  latestStock: string;
  latestCost: string;
  altronicPartNumber: string;

  // Dates
  requestedCompletionDate: Date | null;
  ltbDate: Date | null;
  priorityDate: Date | null;

  // Priority + risk classification (mostly procurement-side)
  priorityNumber: number | null;
  priorityCount: number | null;
  technicalPriority: EirRiskLevel | null;
  riskPart: EirRiskPart | null;
  riskPartLevel: EirRiskLevel | null;

  // Misc
  eirMeetingRelevant: EirMeetingRelevant | null;
  buyerCode: string;
  taskPromotedFlag: boolean;

  // Audit + comments
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
  /**
   * Person who last modified this EIR (Graph `lastModifiedBy.user`).
   * Optional to match the Task type — older mocks / fixtures can omit
   * it without a type error.
   */
  editor?: Person | null;
  comments: Comment[];
  hasAttachments: boolean;
}

/** Raw EIR field bag as returned by Graph under `item.fields`. */
export interface EirItemFields {
  Title?: string;
  EIRNo?: string;
  Description?: string;
  ProjectReferenceLookupId?: string | number;
  Priority?: string; // the "Requested Priority" choice column (took the Priority name)
  Reporter?: unknown;
  Resolution?: string;
  AssignedEngineer?: unknown;
  Status?: string;
  EngineeringResponse?: string;
  WhereUsed?: string;
  EAU?: string;
  CurrentStock?: string;
  Watchers?: unknown;
  MFG?: string;
  MFGP_x002f_N?: string;
  Communication?: string;
  Current_x0020_Price?: string;
  /** "Current Stock" since BusinessIT#23 (CurrentStock is now shown "Initial Stock"). */
  LatestStock?: string;
  /** "Current Cost" since BusinessIT#23 (Current_x0020_Price is now shown "Initial Cost"). */
  LatestCost?: string;
  Altronic_x0020_Part_x0020_Number?: string;
  /** Display name "Requested Completion Date" — internal name is truncated at 32 chars. */
  Requested_x0020_Completion_x0020?: string;
  /** Numeric Priority (renamed `Priority0` because the choice column above won the original name). */
  Priority0?: number | string;
  PriorityDate?: string;
  PriorityCount?: number | string;
  EngResUsers?: string;
  RiskPart?: string;
  RiskPartLevel?: string;
  TechnicalPriority?: string;
  LTBDate?: string;
  RequestType?: string;
  TaskReference?: string;
  TaskPromotedFlag?: boolean;
  EIRMeetingRelevant?: string;
  BuyerCode?: string;
  Attachments?: boolean;
  [key: string]: unknown;
}

// =============================================================================
// Operations Task List — separate SharePoint site (Altronic_PMO), separate
// list from Engineering's Task List:
// https://coopermachineryservices.sharepoint.com/sites/Altronic_PMO/Lists/Operations%20Task%20List
//
// Structurally similar to a Task (Title, Description, Status, a comment
// thread in the same Communication format, Due Date, Watchers) but: Assigned
// is SINGLE-person (not multi), there's no parent/child task hierarchy, and
// it has two fields Engineering tasks don't — Location (shop-floor area) and
// a lookup to the Altronic Equipment List. Its own project reference list
// (Operations Projects) is separate from Engineering's Project Overview list,
// but resolves to the same `ProjectReference` shape used everywhere else.
// =============================================================================

export const OPERATIONS_STATUSES = ["Backlog", "WIP", "On Hold", "Complete", "Canceled"] as const;
export type OperationsStatus = (typeof OPERATIONS_STATUSES)[number];

/** "Priority Request" choice column — "Med" (not "Medium") is the actual SharePoint choice value. */
export const OPERATIONS_PRIORITIES = ["Low", "Med", "High"] as const;
export type OperationsPriority = (typeof OPERATIONS_PRIORITIES)[number];

/** "Task Type" choice column — this list's Category-equivalent. */
export const OPERATIONS_TASK_TYPES = [
  "NEW Equipment",
  "Administrative",
  "Existing Equipment",
  "Programming",
  "Plant Relayout",
  "Quality Data Review",
  "Test Engineering",
  "Fixtures",
  "Packaging",
  "Documentation",
  "Routers/COGS",
  "Process Improvement",
  "Logistics",
] as const;
export type OperationsTaskType = (typeof OPERATIONS_TASK_TYPES)[number];

/** "Location" choice column — shop-floor area. No Engineering Task equivalent. */
export const OPERATIONS_LOCATIONS = [
  "Office/Admin",
  "SMT",
  "Through Hole",
  "Conformal Coating",
  "Final Assy",
  "QC",
  "Harness",
  "Coils",
  "Shipping",
  "Repair",
  "Receiving",
  "PCB Sub",
  "Warehouse",
  "Machine Shop",
  "Panels",
] as const;
export type OperationsLocation = (typeof OPERATIONS_LOCATIONS)[number];

/** A single task from the Operations Task List. */
export interface OperationsTask {
  id: number;
  /** App-owned identifier, e.g. "Task 0002-4" — this list's NumberedTitle-equivalent (the `TaskNumber` column). */
  taskNumber: string;
  title: string;
  /** Long-form description (the `TaskDescription` column) — HTML or plain text, same as a Task's Description. */
  description: string;
  status: OperationsStatus;
  priority: OperationsPriority | null;
  taskType: OperationsTaskType | null;
  location: OperationsLocation | null;
  dueDate: Date | null;
  createdAt: Date;
  modifiedAt: Date;
  authorLookupId: number;
  author: Person | null;
  editorLookupId: number;
  editor?: Person | null;
  /** Single person — the `Assigned` column disallows multiple values, unlike a Task's. */
  assigned: Person | null;
  watchers: Person[];
  /** Lookup into the Operations Projects list (a different list from Engineering's Project Overview). */
  parentProject: ProjectReference | null;
  /** Lookup into the Altronic Equipment List — read-only reference, no admin management in ARC. */
  equipment: ProjectReference | null;
  /** Parsed from the `Communication` field — identical pipe-delimited format to a Task's comments. */
  comments: Comment[];
  hasAttachments: boolean;
  rawFields?: Record<string, unknown>;
}

/** Raw Operations Task field bag as returned by Graph under `item.fields`. */
export interface OperationsTaskItemFields {
  Title?: string;
  TaskDescription?: string;
  Status?: string;
  PriorityRequest?: string;
  TaskType?: string;
  Location?: string;
  DueDate?: string;
  Created?: string;
  Modified?: string;
  AuthorLookupId?: string | number;
  EditorLookupId?: string | number;
  /** Single-person field — Graph returns the same `{LookupId, LookupValue, Email}` shape as a multi-person entry, just not wrapped in an array. */
  Assigned?: unknown;
  Watchers?: unknown;
  ProjectRefLookupId?: string | number;
  ProjectRef?: unknown;
  AltronicEquipmentLookupId?: string | number;
  AltronicEquipment?: unknown;
  Communication?: string;
  TaskNumber?: string;
  Attachments?: boolean;
  [key: string]: unknown;
}

// =============================================================================
// Build Requests — TWO SharePoint lists on the Engineering site forming a
// master-detail pair:
//   - Build Request Tracker: the header (BR No, status workflow, requestor,
//     engineer, customer info, its own Communication thread).
//   - Build Request Items: any number of parts per request, joined via the
//     `BuildRequestNo` lookup (items carry `BuildRequestNoLookupId` = the
//     header's item id). Each item has its OWN Communication thread, own
//     Watchers, Part-Type-dependent boolean checklists, and multi-choice
//     Assembly / Operations / Testing columns.
// =============================================================================

/**
 * FALLBACK ONLY — pickers, pills and the dashboard read BRStatus's live
 * choices from SharePoint (listBuildRequestStatusChoices). This is what mock
 * mode offers and what's used if the column can't be read.
 */
export const BUILD_REQUEST_STATUSES = [
  // The default for a new request (Ray, 2026-10-10): still being worked on,
  // not yet handed to production. It REPLACED "Submitted" — a row still
  // holding that reads as Pending Submission (normaliseBuildRequestStatus).
  "Pending Submission",
  "In-process",
  // The production hand-off (Ray, 2026-09-29). See lib/buildRequestProduction.ts.
  "Ready for Production",
  "Production Complete",
  "Blocked",
  "Complete",
  "Information Needed",
  "On Hold",
] as const;
export type BuildRequestStatus = (typeof BUILD_REQUEST_STATUSES)[number];

export const BUILD_REQUEST_TYPES = [
  "Prototype",
  "Standard",
  "Sample (A-D)",
  "Modification",
  "NPI",
  "Component Obsolescence",
  "Design Update Testing (ECN)",
] as const;
export type BuildRequestType = (typeof BUILD_REQUEST_TYPES)[number];

export const BUILD_REQUEST_BLOCKED_REASONS = [
  "Engineering Feedback",
  "Part Shortage",
  "Costing",
  "Sales Feedback",
  "Manufacturing",
] as const;
export type BuildRequestBlockedReason = (typeof BUILD_REQUEST_BLOCKED_REASONS)[number];

export const BUILD_REQUEST_LEAD_TIMES = ["STD Lead Time", "Rush", "Ship Date"] as const;
export type BuildRequestLeadTime = (typeof BUILD_REQUEST_LEAD_TIMES)[number];

export const BUILD_REQUEST_SAMPLE_PHASES = ["A", "B", "C", "D"] as const;
export type BuildRequestSamplePhase = (typeof BUILD_REQUEST_SAMPLE_PHASES)[number];

export const BUILD_REQUEST_PART_TYPES = [
  "Product",
  "PCB",
  "Harness",
  "Machining",
  "Panel",
] as const;
export type BuildRequestPartType = (typeof BUILD_REQUEST_PART_TYPES)[number];

/**
 * FALLBACK ONLY — the Part Status picker reads the column's live choices from
 * SharePoint (listBuildRequestPartStatusChoices). This list is what mock mode
 * offers and what the picker falls back to if the column can't be read.
 */
export const BUILD_REQUEST_PART_STATUSES = [
  "Review Checklist",
  "Information Needed",
  "Ready for Production",
  // Set by the part's production buttons (2026-10-05) — must ALSO be a choice
  // on the SharePoint column, or the write is refused.
  "In Production",
  "Production Complete",
  "On Hold",
] as const;
export type BuildRequestPartStatus = (typeof BUILD_REQUEST_PART_STATUSES)[number];

export const BUILD_REQUEST_DISPOSITIONS = ["For Stock", "For Requestor"] as const;
export type BuildRequestDisposition = (typeof BUILD_REQUEST_DISPOSITIONS)[number];

/** Multi-choice columns on Build Request Items — Graph returns arrays; write plain string arrays. */
export const BUILD_REQUEST_ASSEMBLY_OPTIONS = [
  "PCB Assy / Sub-Assy",
  "PCB Final Assy",
  "Final Assy",
  "Harness Assy",
  "Coil Assy",
] as const;

export const BUILD_REQUEST_OPERATIONS_OPTIONS = [
  "Programming",
  "Conformal Coating",
  "Machining",
  "Create Work Instruction",
  "Create BOO",
  "Create Packaging",
  "Export Classification",
] as const;

export const BUILD_REQUEST_TESTING_OPTIONS = [
  "AOI",
  "X-RAY",
  "In Circuit",
  "Intermediate",
  "HI-POT",
  "Coil",
  "Final",
  "Visual",
  "Safe Power-Up",
  "PPAP/ Source Release",
] as const;

/** A header row from the Build Request Tracker list. */
export interface BuildRequest {
  id: number;
  /** "BR No." — app-generated `BR_YYYY-####` (the `BRNo_x002e_` column). */
  brNo: string;
  /** "Product or Project Name" (the Title column). */
  title: string;
  product: string;
  /**
   * Whatever SharePoint holds (BRStatus) — NOT clamped, so a status added in
   * SharePoint shows as itself. Blank reads as "Submitted".
   */
  status: string;
  brType: BuildRequestType | null;
  blockedReason: BuildRequestBlockedReason | null;
  requiredLeadTime: BuildRequestLeadTime | null;
  quotedShipDate: Date | null;
  samplePhase: BuildRequestSamplePhase | null;
  /** Single-person columns — Graph returns bare LookupIds; names resolved via the site user list. */
  requestor: Person | null;
  engineerAssigned: Person | null;
  customerName: string;
  customerPO: string;
  /** The "Lead Free" (RoHS) boolean. */
  leadFree: boolean;
  watchers: Person[];
  /** Multi-value lookup into the Projects list (same shape as EIR's parentProjects). */
  parentProjects: ProjectReference[];
  /** Single lookup into the Task List (Task Reference) — bare id; title resolved from the tasks cache. */
  taskReferenceLookupId: number | null;
  /**
   * The record this request was raised FROM (BusinessIT#68/#69/#65) — stored
   * ONCE, here; the source's side is derived (lib/buildRequestFromSource.ts).
   * `EIRReference` / `FAITReference` are single lookups (same site);
   * `GrayMarketRequestId` is a NUMBER, since the Gray Market list is on the PMO
   * site collection. Optional only so older test fixtures needn't name them —
   * the mapper always sets all three.
   */
  eirReferenceLookupId?: number | null;
  faitReferenceLookupId?: number | null;
  grayMarketRequestId?: number | null;
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
  editor?: Person | null;
  /** Parsed from the `Communication` field — identical pipe format to tasks/EIRs. */
  comments: Comment[];
  hasAttachments: boolean;
  rawFields?: Record<string, unknown>;
}

/** A part row from the Build Request Items list. */
export interface BuildRequestItem {
  id: number;
  /** "Part Number" (the Title column). */
  partNumber: string;
  /** The parent header's list-item id (`BuildRequestNoLookupId`). */
  buildRequestLookupId: number;
  projectRef: ProjectReference | null;
  partDesc: string;
  drawingNo: string;
  drawingRev: string;
  qty: number | null;
  /** "WO No." — filled in by manufacturing once a work order exists. */
  woNo: string;
  specialInstructions: string;
  testPlan: string;
  opSummary: string;
  serialNos: string;
  /** Free-text on the list (mixed formats in live data), so kept as text. */
  revisionDate: string;
  partType: BuildRequestPartType | null;
  /**
   * Whatever SharePoint holds, NOT clamped to BUILD_REQUEST_PART_STATUSES — a
   * status added to the column in SharePoint must render as itself, not as
   * "No status". The picker reads the live choices (listBuildRequestPartStatusChoices).
   */
  partStatus: string | null;
  disposition: BuildRequestDisposition | null;
  assembly: string[];
  operations: string[];
  testing: string[];
  /**
   * The boolean checklist columns, keyed by SharePoint internal name.
   * Which keys are shown in the UI depends on partType — see
   * lib/buildRequestChecklist.ts (PCB → 14 fields, Harness → 3).
   */
  checklist: Record<string, boolean>;
  /** Single lookup into the Task List (Task Ref). */
  taskRefLookupId: number | null;
  watchers: Person[];
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
  editor?: Person | null;
  /** This item's OWN comment thread — separate from the header's. */
  comments: Comment[];
  hasAttachments: boolean;
  rawFields?: Record<string, unknown>;
}

// =============================================================================
// Panels department — three lists on the ALTRONICPANELTEAM site:
//   - Panel Order Headers: one item per panel sales order (the main entity).
//     Header-only — no line-items list. Has its own Communication thread,
//     Watchers, a single-person Engineer Assigned, and a single lookup into
//     the Panel Project Reference list.
//   - Panel Project Reference: admin-managed; Title = the project reference
//     number (numbering scheme TBD), plus type/description/DWG/customer/dept.
//   - Panel User Roles: admin-managed; one row = one User + one Role choice.
//     Multiple roles per user = multiple rows. Rights mapping lives in
//     lib/panelRoles.ts; NO fields are gated — everyone edits everything (Tim, 2026-11-05).
// =============================================================================

export const PANEL_ORDER_STATUSES = [
  "Submitted",
  "In Engineering",
  "In Production",
  "Testing",
  "Shipped",
  "On Hold",
] as const;
export type PanelOrderStatus = (typeof PANEL_ORDER_STATUSES)[number];

export const PANEL_PROJECT_TYPES = [
  "PRD-Production Order",
  "FS-Field Support",
  "IS-Internal Support",
  "DEV-Product Development",
  "PRG-Programming",
  "MSC-Misc",
] as const;
export type PanelProjectType = (typeof PANEL_PROJECT_TYPES)[number];

export const PANEL_PROJECT_DEPARTMENTS = ["Sales", "Engineering", "Operations"] as const;
export type PanelProjectDepartment = (typeof PANEL_PROJECT_DEPARTMENTS)[number];

/** The Panel User Roles list's `Role` choice values (as configured in SharePoint). */
export const PANEL_ROLE_CHOICES = [
  "Super User",
  "Manager",
  "Tech",
  "Engineer",
  "Admin",
  "Viewer",
] as const;
export type PanelRole = (typeof PANEL_ROLE_CHOICES)[number];

/** A panel sales order from the Panel Order Headers list. */
export interface PanelOrder {
  id: number;
  title: string;
  status: PanelOrderStatus;
  /** Single lookup into the Panel Project Reference list. */
  projectRef: ProjectReference | null;
  salesOrder: string;
  /**
   * `SAPNumber` — the job's SAP number (Wrike's SAP# custom field). NOT the
   * Sales Order: the panel team confirmed they're different things
   * (2026-10-30). A standard task copies it when it's raised.
   */
  sapNumber: string;
  /**
   * `DrawingNumber` — the panel's drawing number ("5900-FLX36-V2-007"), the
   * old Panel Job Dashboard's DWG No. (BusinessIT#42, 2026-11-19). "" when
   * the list hasn't got the column yet.
   */
  drawingNumber: string;
  purchaseOrder: string;
  customerReference: string;
  /** Choice column — values discovered at runtime (mirrors the reference list's customer choices). */
  customer: string;
  customerContactEmail: string;
  /** Long-form notes — supports `- [ ]` Description checklists like a Task's Description. */
  orderNotes: string;
  /** Single person — Graph returns only the bare EngineerAssignedLookupId; names resolve via panel site users. */
  engineerAssigned: Person | null;
  watchers: Person[];
  /** Parsed from the `Communication` field — identical pipe format to tasks/EIRs. */
  comments: Comment[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
  editor?: Person | null;
  /**
   * `Archived` (yes/no) — a finished order brought over from the old Panel
   * Job Dashboard list by scripts/move-panel-orders-to-arc.ps1. Hidden from
   * the Panel Orders list unless asked for (lib/panelOrderArchive.ts).
   */
  archived: boolean;
  /** `LegacySource` — "PanelJobDashboard#<old item id>" on a moved order, else "". */
  legacySource: string;
  /** `LegacyCreated` — when the order was created on the OLD list (Graph can't set Created). */
  legacyCreatedAt: Date | null;
  rawFields?: Record<string, unknown>;
}

/** A row from the Panel Project Reference list (admin-managed). */
export interface PanelProject {
  id: number;
  /** The project reference number — the list's Title column. */
  title: string;
  projectType: PanelProjectType | null;
  description: string;
  dwgNo: string;
  customer: string;
  department: PanelProjectDepartment | null;
}

/**
 * Row in the Panel User Roles SharePoint list (admin-managed). One row per
 * user PER role — a user holding two roles appears twice. `id` is the SP
 * list item id (used for update/delete).
 */
export interface PanelRoleEntry {
  id: number;
  user: Person | null;
  role: PanelRole | null;
  /** The Title column — free-text note/label. */
  note: string;
  /**
   * `OnCapacity` — give this person a row on Panel Engineering Capacity
   * although the row's role isn't Engineer (Tim, 2026-10-30). An Engineer row
   * always counts; this is for anyone else who does engineering work.
   */
  onCapacity: boolean;
}

/**
 * A production panel QC issue from the panel team's Panel QC Issues list
 * (ALTRONICPANELTEAM site). Fields split into what the PANEL DEPARTMENT
 * records when the defect is first found (panelSerialNumber through
 * panelsResolution) and what the REPAIR DEPARTMENT records afterward
 * (repairTechnician through status) — renamed 2026-09-03 to match a
 * SharePoint column rename Ray made directly on the list (see CLAUDE.md's
 * Panel QC Issue Tracker section for the old→new mapping). `failureReported`
 * is the list's free-text column describing the defect — kept apart from
 * `comments`, the real Communication comment thread, the same collision
 * CostImpactNotice's `notes` field was named around.
 */
export interface PanelQcIssue {
  id: number;
  panelSerialNumber: string;
  /** The PANEL's own part number — distinct from `subComponentPartNumber`,
   * the defective part found inside it. */
  panelPartNumber: string;
  date: Date | null;
  subComponentPartNumber: string;
  partDescription: string;
  subComponentSerialNumber: string;
  defectCategory: string | null;
  failureReported: string;
  panelsResolution: string;
  repairTechnician: string;
  /** Choice column — see PANEL_QC_REPAIR_DEFECT_CHOICES_HINT in panelQcMockData.ts;
   * real mode reads the live SharePoint choice list, never a hardcoded set. */
  repairDefectCategory: string | null;
  repairIssueFound: string;
  repairResolution: string;
  /** Choice column, defaults to "Created" on create; not shown on the New
   * Issue form (Ray, 2026-09-03) — only editable once the issue exists. */
  status: string;
  watchers: Person[];
  /** The Communication comment thread, parsed from the SharePoint column. */
  comments: Comment[];
  hasAttachments: boolean;
  tagNumber: string;
}

export interface PanelQcIssueInput {
  panelSerialNumber: string;
  panelPartNumber: string;
  date: Date | null;
  subComponentPartNumber: string;
  partDescription: string;
  subComponentSerialNumber: string;
  defectCategory: string | null;
  failureReported: string;
  panelsResolution: string;
  repairTechnician: string;
  repairDefectCategory: string | null;
  repairIssueFound: string;
  repairResolution: string;
  status: string;
  watchers: Person[];
  tagNumber: string;
}

export interface PanelQcDefect {
  id: number;
  name: string;
}

/**
 * Panel task statuses — the panel team's Wrike "Panel Workflow", one for one
 * (BusinessIT#42, Tim, 2026-10-28), in Wrike's order. Each sits in one of
 * Wrike's four GROUPS (`PANEL_TASK_STATUS_GROUP`), which do the coarse work:
 * Open = Active + Deferred, and Completed / Canceled count nowhere.
 * Must match the SharePoint Status column's choices —
 * scripts/set-panel-task-statuses.ps1 sets them.
 */
export const PANEL_TASK_STATUSES = [
  "New",
  "Pending Scheduling",
  "Ready",
  "In Progress",
  "Revision Needed",
  "Awaiting Pre-Req",
  "Possible Support",
  "Completed",
  "On Hold - Approval",
  "On Hold - Internal",
  "Canceled",
] as const;
export type PanelTaskStatus = (typeof PANEL_TASK_STATUSES)[number];

/** Wrike's four status groups. */
export const PANEL_TASK_STATUS_GROUPS = ["Active", "Deferred", "Completed", "Canceled"] as const;
export type PanelTaskStatusGroup = (typeof PANEL_TASK_STATUS_GROUPS)[number];

export const PANEL_TASK_STATUS_GROUP: Record<PanelTaskStatus, PanelTaskStatusGroup> = {
  New: "Active",
  "Pending Scheduling": "Active",
  Ready: "Active",
  "In Progress": "Active",
  "Revision Needed": "Active",
  "Awaiting Pre-Req": "Active",
  "Possible Support": "Active",
  Completed: "Completed",
  "On Hold - Approval": "Deferred",
  "On Hold - Internal": "Deferred",
  Canceled: "Canceled",
};

/** A new panel task's status. */
export const PANEL_TASK_DEFAULT_STATUS: PanelTaskStatus = "New";

// BOM and Programming arrived with the order's standard tasks (Wrike's
// "Panel Blueprint - Production Job"). The SharePoint TaskType column must
// declare the same values — scripts/setup-panel-planning.ps1 adds them.
export const PANEL_TASK_TYPES = [
  "Drawings",
  "BOM",
  "SOO",
  "Programming",
  "Quote",
  "Administrative",
] as const;
export type PanelTaskType = (typeof PANEL_TASK_TYPES)[number];

/**
 * Work Type — the panel space's Wrike custom field (Tim, 2026-10-29). Must
 * match the SharePoint WorkType choices (scripts/setup-panel-planning.ps1).
 */
export const PANEL_TASK_WORK_TYPES = [
  "Production Order",
  "Non-Production",
  "Improvement / Internal",
] as const;
export type PanelTaskWorkType = (typeof PANEL_TASK_WORK_TYPES)[number];

/** Priority — the panel space's Wrike custom field, in Wrike's order (Tim, 2026-10-29). */
export const PANEL_TASK_PRIORITIES = ["High", "Medium", "Low"] as const;
export type PanelTaskPriority = (typeof PANEL_TASK_PRIORITIES)[number];

/**
 * A task from the Panel Tasks list (ALTRONICPANELTEAM site). Structurally a
 * lighter panel order: single-person Assigned, a single lookup into the same
 * Panel Project Reference list, a Description that supports checklists, its
 * own Communication comment thread, and Watchers. No sales-order fields.
 */
export interface PanelTask {
  id: number;
  title: string;
  status: PanelTaskStatus;
  taskType: PanelTaskType | null;
  /** `WorkType` — Production Order / Non-Production / Improvement / Internal; null = not set. */
  workType: PanelTaskWorkType | null;
  /** `Priority` — High / Medium / Low; null = not set. */
  priority: PanelTaskPriority | null;
  /** Single lookup into the Panel Project Reference list (shared with panel orders). */
  projectRef: ProjectReference | null;
  /**
   * `PanelOrderRef` — single lookup into Panel Order Headers: the order this
   * task was raised for (its standard tasks). A project can carry several
   * orders, so the project alone can't say which. Title "" until joined.
   */
  orderRef: ProjectReference | null;
  /**
   * `ChainStep` — where a standard task sits in its order's chain (the
   * template's SortOrder when it was raised). Null for any other task. A
   * chained task waits as Awaiting Pre-Req until every earlier step of the
   * same order is done — lib/panelOrderChain.ts.
   */
  chainStep: number | null;
  /**
   * `StatusBeforeHold` — the status this task had when its Panel Order went
   * On Hold; restored when the order comes off hold, then cleared. Null when
   * the order didn't put it on hold.
   */
  statusBeforeHold: PanelTaskStatus | null;
  /** `SAPNumber` — copied from the order when raised, editable on the task. */
  sapNumber: string;
  /**
   * Everyone assigned — a MULTI-person column since 2026-10-29 (Tim); the
   * Capacity view splits the hours evenly between them. Read either shape:
   * rows saved while it was single come back as one person.
   */
  assigned: Person[];
  /** Long-form description — supports `- [ ]` checklists like a task Description. */
  description: string;
  /** `StartDate` — date-only (midday UTC). With DueDate + EstimatedHours it places the task on the Capacity view. */
  startDate: Date | null;
  /** `DueDate` — date-only (midday UTC). */
  dueDate: Date | null;
  /** `EstimatedHours` — total hours, spread evenly over the working days from start to due. */
  estimatedHours: number | null;
  watchers: Person[];
  comments: Comment[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
  editor?: Person | null;
  rawFields?: Record<string, unknown>;
}

/**
 * One row of the Panel Task Templates list (ALTRONICPANELTEAM): a task every
 * new Panel Order raises — ARC's version of Wrike's "Panel Blueprint -
 * Production Job". Managed by the panel managers in ARC; a task stores its own
 * copy, so editing a template changes no task already raised.
 */
export interface PanelTaskTemplate {
  id: number;
  /** `Title` — the task's name, e.g. "Drawing Creation". */
  title: string;
  /** `TaskType` — same choices as Panel Tasks. */
  taskType: PanelTaskType | null;
  /** `EstimatedHours` — the task's usual total effort. */
  estimatedHours: number | null;
  /** `SortOrder` — the order the tasks are raised and listed in. */
  sortOrder: number;
  /** `Active` — false = kept, but no longer raised for new orders. */
  active: boolean;
}

/**
 * One row of the Panel Time Off list (ALTRONICPANELTEAM) — the panel team's
 * own "Where am I?". Unlike Engineering's, it has a PERSON column and a date
 * RANGE, because the Capacity view has to know whose capacity it takes away.
 */
export interface PanelTimeOff {
  id: number;
  /** `TeamMember` — single person; Graph returns a bare LookupId, names joined from the site's users. */
  person: Person | null;
  /** `Title` (shown "Reason") — free text. */
  reason: string;
  /** `StartDate` — date-only (midday UTC). */
  startDate: Date | null;
  /** `EndDate` — date-only (midday UTC), inclusive. */
  endDate: Date | null;
  /** `HoursPerDay` — hours off on each day; null = the whole day. */
  hoursPerDay: number | null;
  /**
   * `CompanyHoliday` — off for EVERYONE on the Capacity view, with no person
   * (Tim, 2026-10-29). Only a panel Super User or an ARC admin adds one.
   */
  companyHoliday: boolean;
}

// =============================================================================
// QC Time Tracking — the Panels team's log of hours QC spends on a project,
// on the same ALTRONICPANELTEAM site as the three lists above. Added
// 2026-09-01. A simple log: any signed-in user can add or edit an entry, no
// role gating, no delete (see api/qcTimeTracking.ts).
// =============================================================================

/** `EffortType` choices, mirrored from the live column. */
export const QC_EFFORT_TYPES = [
  "Repeat Panel",
  "Support",
  "New Panel",
  "Project Work",
] as const;
export type QcEffortType = (typeof QC_EFFORT_TYPES)[number];

/** One row from the QC Time Tracking list. */
export interface QcTimeEntry {
  id: number;
  /** `Title` — the project name (a repurposed column, same as CSA Listings/Visit Reports). */
  project: string;
  /** `Week` — a plain number column; `null` where the source CSV was blank. */
  week: number | null;
  /** `DateintoQC` — date-only; mostly blank in the imported data. */
  dateIntoQc: Date | null;
  /** `DateStarted` — date-only. */
  dateStarted: Date | null;
  sapNo: string;
  serialNo: string;
  /** `PerformedByPeople` — multi-person; a combo row (two names in one CSV cell) carries both. */
  performedBy: Person[];
  /**
   * `PerformedByRaw` — the original CSV text, kept as a backup of what
   * `performedBy` was parsed from. Read-only from ARC's side: correcting who
   * did the work means editing `performedBy`, not this column.
   */
  performedByRaw: string;
  /**
   * `HoursRaw` — TEXT, not a number, because the source data has non-numeric
   * entries. Held and shown as-is; don't parse it into a number anywhere that
   * would silently drop an entry that isn't one.
   */
  hoursRaw: string;
  effortType: QcEffortType | null;
  notes: string;
  /**
   * `OnHold` — a real boolean column, added 2026-09-16.
   *
   * A panel stalls for reasons outside QC's control (a bad Altronic
   * component, missing parts, a customer delay). The Excel sheet this list
   * replaced highlighted those rows; ARC had no way to record it at all, so
   * a tech had nowhere to flag a panel that needs revisiting and management
   * had nothing to correlate against when times climb.
   *
   * Blank genuinely means "not on hold" — there is no third unanswered
   * state — so it is written on every create, false included, or SharePoint's
   * own views read the column as blank rather than No.
   */
  onHold: boolean;
  /**
   * `HoldReason` — a SINGLE choice, not free text, so the reasons stay
   * countable. NOT clamped to `QC_TIME_HOLD_REASONS` on read: a value
   * configured in SharePoint before the const catches up must render as
   * itself rather than vanish.
   *
   * Empty when the panel isn't on hold, and when somebody flagged one
   * without saying why.
   */
  holdReason: string;
  createdAt: Date;
  modifiedAt: Date;
}

/**
 * Why a panel is on hold — the FALLBACK list, not the live source.
 *
 * The picker (QcTimeEntryFormModal) no longer reads this: as of 2026-09-25 it
 * calls `listQcTimeHoldReasonChoices` (api/qcTimeTracking.ts), which reads
 * the `HoldReason` column's actual configured choices straight off
 * SharePoint — so adding a reason there shows up in ARC with no code change.
 * Reported when a newly-added reason "not showing in ARC" turned out to be
 * this const going stale, the exact trap the old comment here warned about.
 *
 * This array is still used for: mock mode (no live SharePoint schema to
 * read) and as the fallback if the live column-metadata read fails. Keeping
 * it in step with SharePoint's real choices is no longer load-bearing for
 * the picker, but IS still worth doing so mock mode demos the current list.
 */
export const QC_TIME_HOLD_REASONS = [
  "Bad Altronic component",
  "Missing parts",
  "Customer-caused delay",
  "Waiting on engineering",
  "Recurring issue",
  "Other",
] as const;

/** Everything `QcTimeEntry` holds except the id/timestamps — what a form edits. */
export interface QcTimeEntryInput {
  project: string;
  week: number | null;
  dateIntoQc: Date | null;
  dateStarted: Date | null;
  sapNo: string;
  serialNo: string;
  performedBy: Person[];
  hoursRaw: string;
  effortType: QcEffortType | null;
  notes: string;
  onHold: boolean;
  holdReason: string;
}

// QC Forms records are `QcFormRecord` in lib/qcFormEngine.ts, beside the form
// engine that reads them.

// =============================================================================
// Drawing File Logs — Engineering's drawing registers, on the Engineering site.
// Four lists behind one screen: CAD, CCC and CEC Drawings plus Engineering
// Sketches.
//
// Two shapes, not one:
//
//  - The DRAWING logs (CAD / CCC / CEC) share a column set: `Title` is the
//    drawing number (SharePoint displays it as "CAD_DWG"), plus part number,
//    description, sizes, dates and a revision — and a CHANGE LOG spread across
//    48 columns: CH_DAT01…16, CH_ECN01…16, CH_REV01…16. Sixteen fixed slots,
//    each a (date, ECN, revision) triple. `drawingLogMapper.ts` folds them into
//    a `changes` array so nothing else has to know about the numbering.
//  - SKETCHES has no change log at all, and carries its own fields instead
//    (SK_Num, V_CODE, VENTURA).
//
// One type covers both, with the log's `kind` saying which fields mean anything.
// =============================================================================

export const DRAWING_LOG_KINDS = ["cad", "ccc", "cec", "sketches"] as const;
export type DrawingLogKind = (typeof DRAWING_LOG_KINDS)[number];

/** One entry in a drawing's change log — one CH_DAT/CH_ECN/CH_REV triple. */
export interface DrawingChange {
  /** 1-based slot number, i.e. which CH_*nn* columns this came from. */
  slot: number;
  date: Date | null;
  /** Engineering Change Notice reference. */
  ecn: string;
  /** Revision this change produced. */
  rev: string;
}

/** A single field's value. Dates stay Dates so formatting and sorting are honest. */
export type DrawingFieldValue = string | number | Date | null;

/**
 * One row of a drawing register.
 *
 * The per-register columns live in `values`, keyed by the descriptors in
 * `src/lib/drawingLogFields.ts`, because the four lists share almost no columns
 * — see the note in that file. `changes` is modelled properly rather than as
 * values, since the 16-slot change log is the one structure the registers do
 * share and it needs its own handling.
 */
export interface DrawingLogEntry {
  id: number;
  kind: DrawingLogKind;
  values: Record<string, DrawingFieldValue>;
  changes: DrawingChange[];
  createdAt: Date;
  modifiedAt: Date;
}

/** Editable values for a create/update, keyed the same way as `values`. */
export type DrawingLogInput = Record<string, DrawingFieldValue>;

/** A new change-log entry, appended to the next free slot. */
export interface DrawingChangeInput {
  date: Date | null;
  ecn: string;
  rev: string;
}

// =============================================================================
// CSA Listings — Engineering's CSA product-certification register, on the
// Engineering site.
//
// One quirk worth knowing: the list's `Title` column is repurposed as the
// **File Number** (the CSA file identifier), so nothing here is called "title".
// The three long fields are SharePoint multi-line ("Note") columns.
// =============================================================================

export interface CsaListing {
  id: number;
  /** CSA file number. Stored in the list's `Title` column. */
  fileNumber: string;
  product: string;
  /** Multi-line: other products/models the same file covers. */
  alsoCover: string;
  /** Multi-line: part numbers included under the listing. */
  partNoIncluded: string;
  /** Multi-line: running notes on the listing's history. */
  history: string;
  dateCertified: Date | null;
  /**
   * Legacy id from the original data (`CSA_ID`). Read and displayed, never
   * written — same arrangement as Teradyne's IDEmp / IDProd.
   */
  csaId: number | null;
  /** Whether the list item has files attached (certificate PDFs and the like). */
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create/update of a CSA listing needs. */
export interface CsaListingInput {
  fileNumber: string;
  product: string;
  alsoCover: string;
  partNoIncluded: string;
  history: string;
  dateCertified: Date | null;
}

// =============================================================================
// Altronic Parts List — every Altronic part number, on the Engineering site.
//
// Two lists, replacing a Power App over 175 legacy per-prefix lists (the "101"
// … "915" lists plus the three HCO lists), loaded 2026-09-28:
//
//   Altronic Part List       every prefix EXCEPT the HCO components
//   Altronic Component List  601/611 Through Hole, 701/711/712 Surface Mount,
//                            722 Controlled Parts (stored "SIL") — with ratings, temps, footprint
//
// `Title` is the Altronic Part # on both, and its first three digits are the
// "parts list" people think in (the old list name). Choice columns are NOT
// clamped on read: the lists are new, but a value somebody adds in SharePoint
// must render as itself rather than vanish.
//
// Sign-off is blank on every LOADED row — those predate approval tracking,
// and loading them as Approved would record approvals nobody gave.
// =============================================================================

/** The first digit's "parts book", 1–9 — the old app's top-level tiles. */
export const PARTS_BOOKS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Part List approval: two steps (Tim, 2026-09-25). */
export const PART_SIGN_OFF_STATUSES = ["Pending SAP", "Approved"] as const;

/** Component List approval: three steps — an engineer reviews first. */
export const COMPONENT_SIGN_OFF_STATUSES = [
  "Pending Engineering Review",
  "Pending SAP",
  "Approved",
] as const;

/**
 * Sign-off on a DELETED part number (Tim, 2026-09-28). The row stays, blanked,
 * so the number can be handed out again — see lib/partLifecycle.ts. A choice
 * on both lists' SignOffStatus column, alongside the approval steps.
 */
export const PART_DELETED_STATUS = "Deleted";

/** What ARC CALLS each category. 722's is stored "SIL" (lib/altronicPartMapper.ts `categoryColumnValue`). */
export const COMPONENT_CATEGORIES = ["Surface Mount", "Through Hole", "Controlled Parts"] as const;
export type ComponentCategory = (typeof COMPONENT_CATEGORIES)[number];

export const PART_PROTOTYPE_OR_PRODUCTION = ["Prototype", "Production"] as const;
export const PART_PURCHASED = ["Purchased", "Not Purchased"] as const;

/**
 * Parts Roles tags — who may edit and approve. What each one grants, and what
 * implies what, is in lib/partsRoles.ts.
 */
export const PARTS_ROLE_TAGS = ["editor", "hco editor", "reviewing engineer", "sap admin"] as const;
export type PartsRole = (typeof PARTS_ROLE_TAGS)[number];

/** One row of the Parts Roles list. Title holds the email. */
export interface PartsRoleEntry {
  id: number;
  email: string;
  displayName: string;
  roles: PartsRole[];
  note: string;
}

/**
 * What a Component Description Options row is: a component Description
 * (with the Types offered under it), or a SIL category offered in front of
 * a 722 part's description. The Choice column's values, verbatim.
 */
export const COMPONENT_DESCRIPTION_OPTION_KINDS = ["Description", "SIL Category"] as const;
export type ComponentDescriptionOptionKind = (typeof COMPONENT_DESCRIPTION_OPTION_KINDS)[number];

/** One row of the Component Description Options list. */
export interface ComponentDescriptionOption {
  id: number;
  kind: ComponentDescriptionOptionKind;
  /** The Description ("Capacitor") or the SIL category ("SIL CAT 1"). */
  name: string;
  /** The Types offered under a Description, in order. Always [] for a SIL category. */
  types: string[];
  sortOrder: number;
}

/** Who raised an item — Graph's item-level createdBy. */
export interface ItemAuthor {
  displayName: string;
  email: string;
}

export interface AltronicPart {
  id: number;
  /** Altronic Part #, stored in `Title`. */
  partNumber: string;
  description: string;
  dateAssigned: Date | null;
  drawingSize: string;
  dateDrawing: Date | null;
  manufacturer: string;
  mfgPartNumber: string;
  notes: string;
  /** Initials or a name, as typed — not a person column. */
  assignedBy: string;
  /** "Prototype" / "Production", or null. */
  prototypeOrProduction: string | null;
  /** "Purchased" / "Not Purchased", or null. */
  purchased: string | null;
  sapNumber: string;
  itemValue: string;
  /** One of PART_SIGN_OFF_STATUSES, or null for a legacy (pre-tracking) row. */
  signOffStatus: string | null;
  /** "<old list>#<old item id>" — where the row was loaded from. */
  legacySource: string;
  /** The approval history (Communication), newest first. */
  comments: Comment[];
  /** Graph's item-level createdBy — the submitter. The load account on legacy rows. */
  createdBy: ItemAuthor | null;
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

export interface AltronicComponent {
  id: number;
  /** Altronic Part #, stored in `Title`. */
  partNumber: string;
  category: string | null;
  description: string;
  mfgName: string;
  mfgNumber: string;
  ratingA: string;
  ratingB: string;
  ratingC: string;
  tempMin: string;
  tempMax: string;
  tolerance: string;
  footprint: string;
  notes: string;
  hasDataSheet: boolean;
  /** One of COMPONENT_SIGN_OFF_STATUSES, or null for a legacy row. */
  signOffStatus: string | null;
  legacySource: string;
  /** The approval history (Communication), newest first. */
  comments: Comment[];
  /** Graph's item-level createdBy — the submitter. */
  createdBy: ItemAuthor | null;
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

// =============================================================================
// Teradyne — the PCB test log run by Operations, on the PMO site. Four lists:
// "Teradyne Log" (the entity) plus three reference lists it looks up against
// (Employees, Products, Remarks), all editable in-app.
//
// Two things about this data are load-bearing and easy to get wrong:
//
//  1. Graph returns single-value lookups under `<Field>LookupId` ONLY — there
//     is no `LookupValue` in the `expand=fields` payload. Every display name
//     has to be joined client-side against the reference lists, which is why
//     `listTeradyneLog()` fetches all four lists and hands back entries whose
//     lookups are already resolved to `TeradyneRef`.
//  2. `Title` on both the log and the Employees list is DERIVED. The app owns
//     the format (see buildTeradyneLogTitle / buildTeradyneEmployeeTitle in
//     src/lib/teradyneMapper.ts) and writes it on every create/update, the
//     same way it owns `NumberedTitle` on Engineering tasks.
// =============================================================================

/** A resolved single-value lookup — the target item's SP id plus its Title. */
export interface TeradyneRef {
  lookupId: number;
  title: string;
}

/** One row of the Teradyne Log, with its four lookups already resolved. */
export interface TeradyneLogEntry {
  id: number;
  /** App-derived: "{Product} - {Defective Parts}". Not user-editable. */
  title: string;
  enterDate: Date | null;
  product: TeradyneRef | null;
  employee1: TeradyneRef | null;
  employee2: TeradyneRef | null;
  remark: TeradyneRef | null;
  /** Denormalised copy of the picked employee's ClockNum, as the source data does it. */
  employee1Clock: number | null;
  employee2Clock: number | null;
  defectiveParts: string;
  numberOfBoards: number | null;
  boardsTested: number | null;
  failuresPerBoard: number | null;
  sapNumber: string;
  /**
   * The Altronic part number. Stored in the SharePoint column still named
   * `OldSAPNumber` — the column predates the rename and renaming it in
   * SharePoint would break the existing views and any report pointing at it,
   * so the mapping lives in teradyneMapper.ts instead.
   */
  altronicPartNumber: string;
  operatorNotes: string;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create/update of a log entry needs. `title` is computed, never passed. */
export interface TeradyneLogInput {
  enterDate: Date | null;
  productLookupId: number | null;
  employee1LookupId: number | null;
  employee2LookupId: number | null;
  remarkLookupId: number | null;
  employee1Clock: number | null;
  employee2Clock: number | null;
  defectiveParts: string;
  numberOfBoards: number | null;
  boardsTested: number | null;
  failuresPerBoard: number | null;
  sapNumber: string;
  altronicPartNumber: string;
  operatorNotes: string;
}

// =============================================================================
// Harness Production Log — Operations, on the PMO site. Replaces an Access
// database on a production PC. Two lists: the log itself and "Harness Part
// Numbers", the admin-managed list its PartNumber single lookup points at.
// Same two traps as Teradyne: the lookup arrives as a bare `PartNumberLookupId`
// (joined to a title client-side) and the log's `Title` is app-derived.
// =============================================================================

/** One row of "Harness Part Numbers". Never deleted — retired via `active`. */
export interface HarnessPartNumber {
  lookupId: number;
  /** The part number itself (the list's Title, shown as "Part Number"). */
  title: string;
  description: string;
  active: boolean;
  note: string;
}

export interface HarnessPartNumberInput {
  title: string;
  description?: string;
  active?: boolean;
  note?: string;
}

/** One row of the Harness Production Log, with its part lookup resolved. */
export interface HarnessLogEntry {
  id: number;
  /** App-derived: "{Part} / WO {Work Order}". Not user-editable. */
  title: string;
  productionDate: Date | null;
  workOrder: string;
  /** null when no part was recorded; "(missing #n)" when the part row is gone. */
  part: TeradyneRef | null;
  quantity: number | null;
  reworkQuantity: number | null;
  comments: string;
  /** Clock number(s) or initials of whoever built it ("342", "342/208", "PJ"). */
  builtBy: string;
  /** Clock number(s) or initials of whoever did the visual check. */
  visualCheck: string;
  /** What the Access import changed on this row. Read-only; blank for ARC rows. */
  dataQualityNotes: string;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create/update of a log entry needs. `title` is computed. */
export interface HarnessLogInput {
  productionDate: Date | null;
  workOrder: string;
  partLookupId: number | null;
  quantity: number | null;
  reworkQuantity: number | null;
  comments: string;
  builtBy: string;
  visualCheck: string;
}

/** Row in "Teradyne Employees". Title is derived from first + last name. */
export interface TeradyneEmployee {
  lookupId: number;
  title: string;
  firstName: string;
  lastName: string;
  clockNum: number | null;
  workCenter: string;
  /** Legacy id carried over from the imported source data. Read-only here. */
  idEmp: number | null;
}

/** Row in "Teradyne Products". The Title column displays as "Product". */
export interface TeradyneProduct {
  lookupId: number;
  title: string;
  testOnStation: string;
  /** Legacy id carried over from the imported source data. Read-only here. */
  idProd: number | null;
}

/** Row in "Teradyne Remarks" — a canned defect description. */
export interface TeradyneRemark {
  lookupId: number;
  title: string;
  /**
   * The remark's number — the code operators know a remark by. Unlike the
   * Employees/Products legacy ids, this one IS user-maintained: it's set when
   * adding a remark and editable afterwards.
   */
  idRem: number | null;
}

/** Which of the three reference lists a generic ref operation is targeting. */
export const TERADYNE_REF_KINDS = ["employees", "products", "remarks"] as const;
export type TeradyneRefKind = (typeof TERADYNE_REF_KINDS)[number];

/** Union of the three reference row shapes. */
export type TeradyneRefRow = TeradyneEmployee | TeradyneProduct | TeradyneRemark;

/**
 * Editable payload for a reference row. Which keys matter depends on the kind:
 * employees use firstName/lastName/clockNum/workCenter (title is derived from
 * the names), products use title + testOnStation, remarks use title + idRem.
 *
 * `IDEmp` and `IDProd` are deliberately NOT writable — they belong to the
 * original import and new rows leave them blank. `IDRem` is the exception: the
 * remark number is a code operators use, so they set and edit it here.
 */
export interface TeradyneRefInput {
  title: string;
  firstName?: string;
  lastName?: string;
  clockNum?: number | null;
  workCenter?: string;
  testOnStation?: string;
  /** Remarks only — the remark's number. */
  idRem?: number | null;
}

// =============================================================================
// Microsoft Graph response shapes — only the fields we touch
// =============================================================================

export interface GraphListItem {
  id: string;
  createdDateTime: string;
  lastModifiedDateTime: string;
  /**
   * Graph returns createdBy / lastModifiedBy by default on every list item
   * as identitySet objects. We capture `user` (displayName, email) because
   * the SharePoint `AuthorLookupId` is just an integer and resolving names
   * from it would otherwise require an extra User Information List call.
   */
  createdBy?: { user?: { displayName?: string; email?: string; id?: string } };
  lastModifiedBy?: { user?: { displayName?: string; email?: string; id?: string } };
  fields: GraphItemFields;
}

export interface GraphItemFields {
  id?: string;
  Title?: string;
  NumberedTitle?: string;
  Description?: string;
  Status?: string;
  Priority?: string;
  Category?: string;
  Labels?: string;
  DueDate?: string;
  Created?: string;
  Modified?: string;
  AuthorLookupId?: string | number;
  EditorLookupId?: string | number;
  Parent_x0020_Project_x0020_ReferLookupId?: string | number;
  /**
   * Multi-value related-projects lookup. SharePoint returns multi-value
   * lookup fields as an array of { LookupId, LookupValue } objects under
   * `<FieldName>` (not `<FieldName>LookupId`). The field's actual internal
   * name needs to be verified — `ProjectReference` is the best guess from
   * our PowerShell exploration (it came back as `{}`, which is the empty
   * state for a multi-value lookup). Run the column-discovery query in
   * CLAUDE.md against the task list to confirm.
   */
  ProjectReference?: unknown;
  /**
   * Parent task lookup. Internal field name TBD — common patterns are
   * `ParentTaskLookupId` or `Parent_x0020_Task_x0020_ReferLookupId`. Run
   * column discovery to confirm. The mapper falls back gracefully when
   * the field is absent so the app keeps working until we know the name.
   */
  ParentTaskLookupId?: string | number;
  /**
   * Software revision text field. Internal name assumed `SoftwareRevision`;
   * verify against the actual SharePoint column. Free-text in the Power App.
   */
  SoftwareRevision?: string;
  /**
   * `EIRReference` Hyperlink column. Graph returns hyperlink fields as
   * `{ Url, Description }` (or occasionally a bare string). Parsed by
   * `parseHyperlinkField` in taskMapper.ts.
   */
  EIRReference?: unknown;
  Attachments?: boolean;
  Communication?: string;
  /** Person-or-group fields are returned as hashtables/objects. Shape varies. */
  Assigned?: unknown;
  Watchers?: unknown;
  /** Anything else SharePoint hands us — we don't enumerate all 200 columns. */
  [key: string]: unknown;
}

export interface GraphListResponse<T> {
  value: T[];
  "@odata.nextLink"?: string;
}

// =============================================================================
// Visit Reports — Customer Service / Sales, on the ALTRONICSALESTEAM site.
//
// A regional manager's record of a customer visit. Schema discovered live
// 2026-08-18 (scripts/visit-reports-schema.json). Three things about this list
// are load-bearing:
//
//  1. **`Title` is the Customer Name.** Same repurposing as CSA Listings —
//     there is no "title" in the domain type.
//  2. **`City0` / `State0` carry the trailing zero.** A City/State column
//     existed before and was replaced; SharePoint kept the old internal names
//     out of the way by suffixing the new ones. Writing `City` saves nothing.
//  3. **Month / Year / Day / Cal Title are CALCULATED** off Visit Date and are
//     read-only. The app never writes them — it derives what it needs from
//     `visitDate` instead.
// =============================================================================

export interface VisitReport {
  id: number;
  /** Customer visited. Stored in the list's `Title` column. */
  customerName: string;
  /** Regional manager who made the visit (`RMName` choice). */
  rmName: string;
  reasonForVisit: string;
  /** Multi-line: what happened on the visit. Required by the list. */
  visitSummary: string;
  /** Multi-line: what needs doing next. Optional. */
  actionItems: string;
  /** Date-only column — read and written in UTC terms (see lib/spDates.ts). */
  visitDate: Date | null;
  customerStatus: string;
  /** Free text: the product(s) the visit was about. */
  product: string;
  city: string;
  /** US state name, spelled out ("Ohio") — `State0` choice column. */
  state: string;
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create/update of a visit report needs. */
export interface VisitReportInput {
  customerName: string;
  rmName: string;
  reasonForVisit: string;
  visitSummary: string;
  actionItems: string;
  visitDate: Date | null;
  customerStatus: string;
  product: string;
  city: string;
  state: string;
}

/**
 * The `ReasonForVisit` choices, mirrored from the live column.
 *
 * As everywhere else in this file, these are a copy of the SharePoint choice
 * list — update both if the column changes.
 */
export const VISIT_REASONS = [
  "Home Office",
  "General Visit",
  "Site Visit",
  "Sales Call",
  "Training",
] as const;

/** The `CustomerStatus` choices. Drives the status pills and the row chip. */
export const VISIT_CUSTOMER_STATUSES = [
  "Satisfied",
  "Needs Attention",
  "Issue",
  "Quote Request",
  "Potential New Customer",
  "N/A",
] as const;

/**
 * The `RMName` choices as the column currently defines them.
 *
 * The stored data does NOT stay inside this list — reports going back to 2022
 * carry managers who have since left ("Neal Keeton"), and the same person
 * appears under two spellings ("Paul McHenry" / "Paul Mchenry"). So this is
 * the list of people to OFFER, not the list of values to expect: the picker
 * folds in whatever the data actually holds (see rmNameOptions in
 * lib/visitReportMapper.ts) rather than hiding an old report behind a
 * placeholder.
 */
export const VISIT_RM_NAMES = [
  "Curtis Ward",
  "Mike Porter",
  "Michael Young",
  "Paul McHenry",
  "Wes Wagner",
  "Chad Tucker",
  "Gregg Grubbs",
] as const;

/** The `State0` choices — the 50 US states, spelled out. */
export const US_STATES = [
  "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado",
  "Connecticut", "Delaware", "Florida", "Georgia", "Hawaii", "Idaho",
  "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine",
  "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
  "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey",
  "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio",
  "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina",
  "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia",
  "Washington", "West Virginia", "Wisconsin", "Wyoming",
] as const;

// =============================================================================
// Gray Market Requests — Supply Chain, on the Altronic_PMO site.
//
// A part bought outside normal distribution, tracked from the request through
// purchasing, engineering test, inspection and production sign-off. Schema
// discovered live 2026-08-19 (scripts/gray-market-request-schema.json).
//
// The thirty-odd workflow columns live in `values`, keyed by the domain keys in
// `src/lib/grayMarketFields.ts` — see the note there for why the columns are
// data rather than thirty properties (and for the internal names that lie).
// Only the fields needing their own handling are named here.
// =============================================================================

export interface GrayMarketRequest {
  id: number;
  /** `Title` — the SAP P/N (Katie Fleming, 2026-10-28; it was labelled the Altronic assembly number). */
  title: string;
  /**
   * `LogNo_x002e_Raw`, e.g. "GMR_2026-004". SharePoint's calculated
   * "Log No." column derives from it, so the app only ever writes the raw one
   * — same arrangement as the EIR's EIRNo / EIR Log No.
   */
  logNo: string;
  /** `RequestStatus` — Open | Complete. */
  status: string;
  /** `TodaysDate`, the date the request was raised. Required by the list. */
  requestDate: Date | null;
  dateCompleted: Date | null;
  /** `ProductionTest`, labelled "Testing Required". Blank until it is decided. */
  testingRequired: string;
  requestor: Person | null;
  /** `Parts_x0020_Location` — a PERSON column, whatever its name suggests. */
  partsLocation: Person | null;
  watchers: Person[];
  comments: Comment[];
  hasAttachments: boolean;
  /** Every other column, keyed by the descriptor keys in grayMarketFields.ts. */
  values: Record<string, string>;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create needs. Edits go field-by-field from the detail page. */
export interface GrayMarketRequestInput {
  title: string;
  status: string;
  requestDate: Date | null;
  testingRequired: string;
  requestor: Person | null;
  values: Record<string, string>;
}

// =============================================================================
// "Where am I?" — Engineering's out-of-office calendar, on the Engineering site.
//
// The whole entity is a line of text and a day: `Title` carries both the person
// and the reason as free text ("Sarah - half day vacation", "GaryK Keystone
// AM"), and `Date` is a required date-only column.
//
// There is NO end date on the list, so an absence spanning several days is
// several rows. The add form can create them in one go, but the data model is
// one row per day and nothing here pretends otherwise.
// =============================================================================

export interface WhereAmIEntry {
  id: number;
  /** Free text — usually who, and what they're doing. */
  title: string;
  /** Date-only. Null only if the required column is somehow empty. */
  date: Date | null;
  createdAt: Date;
  modifiedAt: Date;
}

// =============================================================================
// ECNs (Engineering Change Notices) — Engineering, on the Altronic_Engineering
// site. The record of a change to a released product: what changed, which
// assemblies and serial numbers it touches, what happens to stock on hand, and
// whether the drawings have caught up.
//
// Every workflow column on this list is named `field_2` … `field_12`, so they
// live in `values`, keyed by the domain keys in `src/lib/ecnFields.ts`. That
// file is the ONLY place the field_N → meaning mapping exists.
//
// Two absences shape the feature:
//
//  - **No Watchers column.** ECN comments notify the submitter and anyone
//    @-mentioned, and nobody else (Ray, 2026-08-19). There is no watch button
//    because there is nowhere to store a watch.
//  - **No requester column.** `submittedBy` comes from Graph's `createdBy`,
//    which for the 1,809 migrated rows is whoever ran the migration rather
//    than the engineer who raised the original ECN.
// =============================================================================

export interface Ecn {
  id: number;
  /** `Title` — the part or assembly the change is against. */
  title: string;
  /**
   * `field_2`, labelled "Log#". Free text. In practice it reads `YY####`
   * (e.g. "260059"), with an `R#` suffix on a revision of an earlier notice
   * ("260059R1") — but the app does NOT generate or enforce it (Ray,
   * 2026-08-19): the number comes from the ECN paperwork, and a revision has
   * to keep the number of the notice it revises.
   */
  logNo: string;
  /**
   * `ProjectReferenceLookupId` — a SINGLE lookup into the Projects list, added
   * to the list on 2026-08-19. Held as a lookupId with an empty title, like
   * a task's `parentProject`; the title is resolved against the loaded
   * Projects list by whatever renders it.
   */
  parentProject: ProjectReference | null;
  /**
   * Graph's `createdBy` — there is no requester column on the list. For rows
   * that came in with the migration this is the migration account, not the
   * original author.
   */
  submittedBy: Person | null;
  comments: Comment[];
  hasAttachments: boolean;
  /** Every workflow column, keyed by the descriptor keys in ecnFields.ts. */
  values: Record<string, string>;
  /**
   * `Distribution` — the roles ticked on the form's DISTRIBUTION block
   * (BusinessIT#57). A MULTI-choice column (checkboxes). See
   * lib/ecnDistribution.ts.
   */
  distribution: string[];
  /**
   * `DistributedTo` — who the ECN was actually emailed to when its Sign-off
   * status was first filled in, one "Name <email>" per line. Empty until then.
   */
  distributedTo: Person[];
  /** `DistributedAt` — when that email went. Null = not sent yet. */
  distributedAt: Date | null;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create needs. Edits go field-by-field from the detail page. */
export interface EcnInput {
  title: string;
  /** Projects-list lookupId, or null for an ECN not tied to one. */
  projectLookupId: number | null;
  /** Typed by whoever raises the ECN — see the note on `Ecn.logNo`. */
  logNo: string;
  values: Record<string, string>;
  /** The distribution roles ticked on the form. Omitted = none. */
  distribution?: string[];
}

/**
 * One row of ECN Distribution Groups (Engineering site): a role on the ECN
 * form's DISTRIBUTION block and who receives an ECN for it.
 */
export interface EcnDistributionGroup {
  id: number;
  /** The role, as printed on the form ("QUALITY MANAGER" → "Quality Manager"). */
  role: string;
  members: Person[];
  sortOrder: number;
}

// =============================================================================
// ECN Checklist — the Cross-Functional ECN Checklist (Form# MFGFRM-038) as it
// applies to ONE ECN.
//
// One row per ECN on the ECN Checklists list. The 84 per-item answers live in
// a single multi-line `Answers` column as JSON — see `src/lib/ecnChecklist.ts`
// for the shape, the merge and why it isn't 84 rows per ECN. The four count
// columns are REAL columns so SharePoint's own views can answer "which
// checklists are outstanding" without parsing that blob.
//
// The template (the item text, and the form's "On ECN" / "requires review"
// flags) is NOT stored here — it is identical on every ECN and lives in
// `src/lib/ecnChecklistTemplate.ts`. Nor is the RACI matrix, which is static
// reference material shown in a modal (`src/lib/ecnChecklistRaci.ts`).
// =============================================================================

export interface EcnChecklist {
  id: number;
  /** The ECN this checklist belongs to — a SINGLE lookup into the ECNs list. */
  ecnId: number;
  /** App-derived from the ECN's Log#, so the row is identifiable in SharePoint. */
  title: string;
  /** Derived from the answers — never written independently of them. */
  status: "Not Started" | "In Progress" | "Complete";
  /** Which revision of MFGFRM-038 the answers were given against. */
  templateRevision: string;
  /** The raw `Answers` column. Parse with `parseAnswers()`; never read by hand. */
  answersJson: string;
  /** Rollups, so a SharePoint view needn't parse `answersJson`. */
  itemsTotal: number;
  itemsComplete: number;
  itemsNa: number;
  itemsFlagged: number;
  /** Who marked the checklist finished, and when. Null until it is. */
  completedBy: Person | null;
  completedDate: Date | null;
  comments: Comment[];
  watchers: Person[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

// =============================================================================
// FAITs (First Article Inspection Tests) — Supply Chain, on the Altronic
// Engineering site.
//
// A new or changed part arrives from a supplier, quality inspects it, and SQE,
// Engineering and the KAM each sign off. Fifty-one workflow columns live in
// `values`, keyed by the descriptors in `src/lib/faitFields.ts`.
//
// Two things about the data as it stands (schema captured 2026-08-20):
//
//  - **`Title` is empty on every existing row.** Rows are identified in
//    practice by SAP Part Number + Description + Drawing Number, so that's
//    what the list leads with.
//  - **The three lookups are unused so far.** Project Reference, EIR Reference
//    and Test Document Reference all exist on the list and are blank on the 36
//    rows that predate ARC.
// =============================================================================

export interface Fait {
  id: number;
  /** `Title` — present on the list but empty on every row so far. */
  title: string;
  /** `Status` — Open → …with SQE/ENG/KAM → Closed. */
  status: string;
  /** Single lookup into the Projects list. */
  parentProject: ProjectReference | null;
  /** Single lookup into the EIRs list. */
  eirLookupId: number | null;
  /** Single lookup into the Test Results list. */
  testDocumentLookupId: number | null;
  initiator: Person | null;
  assignedEngineer: Person | null;
  kam: Person | null;
  watchers: Person[];
  comments: Comment[];
  hasAttachments: boolean;
  /** Every workflow column, keyed by the descriptor keys in faitFields.ts. */
  values: Record<string, string>;
  createdAt: Date;
  modifiedAt: Date;
}

/** Everything a create needs. Edits go card-by-card from the detail page. */
export interface FaitInput {
  title: string;
  status: string;
  projectLookupId: number | null;
  values: Record<string, string>;
}

// =============================================================================
// Open Orders Report Tool (Customer Service / Sales)
//
// A weekly job: somebody exports the open-orders report out of SAP, uploads the
// raw workbook to ARC, and ARC builds ONE branded master dashboard plus ONE
// workbook per customer on the managed account list — the files the regional
// managers send out.
//
// The raw extract is SAP's, so its column headers are whatever SAP calls them
// that week; `openOrdersFields.ts` owns the header→field mapping and this type
// is what everything downstream sees. Nothing outside the parser should touch a
// raw header string.
// =============================================================================

/**
 * Open Orders role tags — the same mechanism as EIR_ROLES ("treat like the eir
 * permissions", Ray, 2026-08-24), with its own tag namespace.
 *
 *   "report manager" → may edit the customer list and run the weekly
 *                      generation.
 *
 * Everyone else signed in can read and download the reports, which is what
 * most of Sales needs. As with the EIR roles this is UI-level gating only; the
 * real boundary is the SharePoint permission on the list and the folder.
 */
export const OPEN_ORDERS_ROLES = ["report manager"] as const;
export type OpenOrdersRole = (typeof OPEN_ORDERS_ROLES)[number];

/** Row in the Open Orders Roles list. Same shape as EirRoleEntry. */
export interface OpenOrdersRoleEntry {
  id: number;
  email: string;
  displayName: string;
  roles: OpenOrdersRole[];
  note: string;
}

/**
 * One open order line, after parsing. Money is in `currency` units.
 *
 * Field names are ARC's; the SAP header each one comes from is in
 * `openOrdersFields.ts`. Verified against a live extract (2,031 rows,
 * 2026-08-21) — see the notes there for the columns that don't say what
 * they mean.
 */
export interface OpenOrderLine {
  /** `Customer` — sold-to account number, the key the customer list matches. */
  soldTo: string;
  /** `Customer Name` — SAP TRUNCATES this at 30 characters. */
  customerName: string;
  salesOrder: string;
  /** `Item (SD)` — line number, kept as text ("110", "1400"). */
  lineNo: string;
  material: string;
  /** `AI Part Number` — the Altronic number customers order by. */
  altronicPartNumber: string;
  description: string;
  /** `Sales Document Type` — ZTA / repair / ZKL in the live extract. */
  orderType: string;
  /** `Repair order` — the repair order number, set only on repair lines. */
  repairOrder: string;
  orderQty: number;
  /** Derived: order qty − open qty. The extract has no shipped column. */
  shippedQty: number;
  openQty: number;
  unitPrice: number;
  /** `Open Order Value` — openQty × unitPrice, which the extract ties out to. */
  openValue: number;
  /** `Net Value` — the extract's own line total. Carried so the reports can
   * reproduce the raw layout column for column. */
  netValue: number;
  /** Money is per line: an extract can mix USD and EUR, so never sum blindly. */
  currency: string;
  /** `Customer Reference` — their PO. */
  customerPo: string;
  /** `Created On` — when the order was raised. */
  orderDate: Date | null;
  /** `Customer required date` — what they asked for. */
  requestedDate: Date | null;
  /** `Ship Date` — OUR promise, and what every aging calculation keys off. */
  promiseDate: Date | null;
  /** `Ship-to Party` — may differ from sold-to. */
  shipTo: string;
  salesOffice: string;
  /** `Delivery Status` — A / B in the live extract. */
  status: string;
  /** `Delivery Block` — blank throughout the live extract, kept for when it isn't. */
  deliveryBlock: string;
  /** `Reason for rejection` — likewise blank so far. */
  rejectionReason: string;
  /**
   * `Comments` — customer-safe, and shown in the customer workbooks.
   *
   * Text only. In the live extract 147 of 166 comments are DATES rather than
   * prose (see `commentDate`), so this holds just the 19 that are words.
   */
  comments: string;
  /**
   * The `Comments` cell when it holds a DATE — a revised expected ship date.
   *
   * Whoever maintains this report types a date into Comments when the promised
   * one has moved: 147 of the 166 comments in the live extract are dates, and
   * the prose ones say the same thing in words ("Shipping in September. Exact
   * date is pending when the tooling is received"). Kept as a real date so it
   * sorts and filters as one in Excel instead of arriving as text.
   */
  commentDate: Date | null;
  mrpController: string;
  createdBy: string;
  /**
   * The customer's OWN part number, consolidated from the extract's two
   * same-named columns.
   *
   * The extract can carry BOTH `Customer Material Number` and
   * `Customer material number` — the same words, differing only in case, as
   * two separate columns. When both are present the capitalised one wins
   * wherever it has a value, falling back to the lower-case one; blank in
   * both is blank here. See `consolidateCustomerMaterial` in
   * `lib/openOrdersParse.ts`.
   *
   * Whether it reaches a CUSTOMER's workbook is per-account —
   * `OpenOrderCustomerAccount.includeCustomerMaterialNumber`. The master
   * always carries it.
   */
  customerMaterialNumber: string;
  /**
   * Cell values for columns THIS week's extract carries that ARC doesn't map
   * to a typed field above — keyed by the column's index in that file's
   * header row. SAP's column set changes week to week (a field added,
   * dropped, or renamed), and the reports mirror the raw file's layout
   * exactly, so an unrecognised column still has to make it into the sheet
   * verbatim rather than being silently dropped. Never read for aging,
   * repairs, or any other calculation — those all go through the typed
   * fields above, resolved by alias regardless of the file's exact wording.
   * See `layoutFromColumns` in `lib/openOrdersFields.ts`.
   */
  raw?: Record<number, unknown>;
}

/** Aging buckets, by promise date against the run date. Past due leads. */
export const OPEN_ORDER_AGING_BUCKETS = [
  "Past due",
  "0–30 days",
  "31–60 days",
  "61–90 days",
  "90+ days",
  "No promise date",
] as const;

export type OpenOrderAgingBucket = (typeof OPEN_ORDER_AGING_BUCKETS)[number];

/** Count + value for one aging bucket. */
export interface OpenOrderAgingRow {
  bucket: OpenOrderAgingBucket;
  lines: number;
  openQty: number;
  openValue: number;
}

/** The numbers on a dashboard or a customer Summary tab. */
export interface OpenOrderMetrics {
  lines: number;
  openQty: number;
  openValue: number;
  pastDueLines: number;
  /**
   * Past due with REPAIR orders excluded — what the reports lead with.
   *
   * A repair is unpriced and on its own workflow, so counting them made the
   * headline read worse than the parts backlog is (Ray, 2026-08-25).
   * `pastDueLines` above is still every late line, for anything that wants it.
   */
  pastDueStandardLines: number;
  pastDueValue: number;
  /** Repairs (ZS1) split out, since they're reported in their own table. */
  repairLines: number;
  repairValue: number;
  aging: OpenOrderAgingRow[];
  /** Soonest promise date still open, or null when nothing is dated. */
  nextPromiseDate: Date | null;
  orders: number;
  /**
   * Value per currency, biggest first.
   *
   * An extract CAN mix currencies (the live one carries two EUR lines among
   * 2,029 USD), and adding them produces a number that is simply wrong. So
   * `openValue` is the arithmetic total for convenience, and anything that
   * shows money to a person reads this instead whenever `currencies` has more
   * than one entry.
   */
  byCurrency: Array<{ currency: string; openValue: number; pastDueValue: number }>;
  /** Every currency present, so a caller can tell whether a total is safe. */
  currencies: string[];
  /**
   * Lines carrying no price at all.
   *
   * Every repair line in the live extract is unpriced, so "repairs = $0" is
   * the data rather than a bug — but it has to be SAID, or the split reads as
   * broken.
   */
  unpricedLines: number;
}

/** One customer's slice of the report. */
export interface OpenOrderCustomerReport {
  soldTo: string;
  customerName: string;
  metrics: OpenOrderMetrics;
  /** Everything that isn't a repair, promise date ascending. */
  standardLines: OpenOrderLine[];
  /** ZS1 / Repairs, promise date ascending — their own table on the tab. */
  repairLines: OpenOrderLine[];
}

/**
 * A customer on the managed list — who gets an individual workbook each week.
 *
 * The account number is the join key onto the extract; the name is what the
 * file is named after, so it's the customer-facing spelling rather than SAP's.
 */
export interface OpenOrderCustomerAccount {
  id: number;
  /** `Title` — the sold-to account number. */
  accountNumber: string;
  /** Customer-facing name, used for the workbook filename. */
  customerName: string;
  /** Off the weekly run without deleting the row. */
  active: boolean;
  /**
   * Does THIS customer's workbook carry the Customer Material Number column?
   *
   * Their own part number for our material — useful to some customers,
   * meaningless clutter to others, so it is opt-in per account. Defaults to
   * FALSE when the SharePoint column is missing or unset: an absent flag
   * means nobody has opted this customer in, and adding a column to a file a
   * customer receives is not something that should happen silently at the
   * next deploy. (Deliberately the opposite default from `active`, where an
   * absent column reading as false would empty the whole weekly run.)
   *
   * The MASTER always carries the column regardless — this governs only what
   * leaves the building.
   */
  includeCustomerMaterialNumber: boolean;
  notes: string;
}

/** Everything a create/edit on the customer list needs. */
export interface OpenOrderCustomerAccountInput {
  accountNumber: string;
  customerName: string;
  active: boolean;
  includeCustomerMaterialNumber: boolean;
  notes: string;
}

// =============================================================================
// CRM Tool (Customer Service / Sales, salesOrderEntry site)
//
// Four lists, all sharing one customer record: "Customer Notes" is the
// anchor — Contacts, Special Pricing and Capacity each carry a lookup back to
// it, so the app is customer-first: open a customer, see everything that
// points at them. Discovered live 2026-08-26 — see CLAUDE.md for the
// per-list column notes (truncated internal names, single vs multi choice).
// =============================================================================

/** `Group` on Customer Notes — a SINGLE choice, unlike CustomerType below. */
export const CUSTOMER_GROUPS = [
  "Arrow",
  "CAT",
  "CES",
  "Cummins",
  "Jenbacher",
  "Other",
  "Palmero",
  "Perkins",
  "Rolls-Royce",
  "Wartsila",
  "Waukesha",
] as const;
export type CustomerGroup = (typeof CUSTOMER_GROUPS)[number];

/** `CustomerType` on Customer Notes — a MULTI choice (Graph returns an array). */
export const CUSTOMER_TYPES = ["OEM", "AM", "IC", "Packager", "GTI", "Panels"] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

/**
 * "Customer Notes" — the anchor record for the CRM tool.
 *
 * `Communication` has no Watchers column behind it: a comment here reaches
 * only whoever is @-mentioned, the same rule ECNs use (see
 * `customerNoteCommentRecipients` in lib/mentions.ts). `GeneralNotes` and
 * `ComplianceNotes` hold rich HTML in practice even though Graph reports
 * their column type as plain text — see CLAUDE.md.
 */
export interface CustomerNote {
  id: number;
  /** `Title` — the customer's name. */
  customerName: string;
  oldCustomerNumber: string;
  sapCustomerNumber: string;
  generalNotes: string;
  complianceNotes: string;
  group: CustomerGroup | null;
  customerTypes: CustomerType[];
  /** Multi-person. */
  csr: Person[];
  /** Single-person. */
  kam: Person | null;
  comments: Comment[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

export interface CustomerNoteInput {
  customerName: string;
  oldCustomerNumber: string;
  sapCustomerNumber: string;
  group: CustomerGroup | null;
  customerTypes: CustomerType[];
  csr: Person[];
  kam: Person | null;
}

/** "Customer Contacts" — one row per person at a customer. */
export interface CustomerContact {
  id: number;
  /** `Title` — the contact's name. */
  name: string;
  /** `Customer` lookup, into Customer Notes. */
  customerId: number | null;
  email: string;
  phoneNumber: string;
  jobTitle: string;
  contactNotes: string;
}

export interface CustomerContactInput {
  name: string;
  customerId: number;
  email: string;
  phoneNumber: string;
  jobTitle: string;
  contactNotes: string;
}

/** "Special Pricing" — a pricing note or agreement tied to a customer. */
export interface SpecialPricingEntry {
  id: number;
  /** `Title` — a part number or a short description, whatever the row was named. */
  title: string;
  /** `Customer` lookup, into Customer Notes. */
  customerId: number | null;
  pricingNotes: string;
  aiPartNumber: string;
}

export interface SpecialPricingInput {
  title: string;
  customerId: number;
  pricingNotes: string;
  aiPartNumber: string;
}

/** "Capacity" — a per-part weekly production capacity commitment to a customer. */
export interface CapacityEntry {
  id: number;
  /** `Title` — the Altronic part number. */
  partNumber: string;
  /** `Customer` lookup, into Customer Notes. */
  customerId: number | null;
  description: string;
  weeklyMax: number | null;
  notes: string;
  /** `CustomerP/N` — the customer's own part number. */
  customerPartNumber: string;
}

export interface CapacityInput {
  partNumber: string;
  customerId: number;
  description: string;
  weeklyMax: number | null;
  notes: string;
  customerPartNumber: string;
}

// =============================================================================
// SRM Tool (Supply Chain, Altronic_PMO site)
//
// Three lists, all sharing one supplier record: "Suppliers List" is the
// anchor — Supplier Contacts and Supplier Issue Tracker each carry a lookup
// back to it (the `BPReference` column, named for the Business Partner
// Number, on both). Discovered live 2026-08-26 — see CLAUDE.md for the
// per-list column notes (the QualityPeformance/QualityPerformance typo trap,
// the two unconfigured placeholder choice columns).
// =============================================================================

export const SUPPLIER_STATUSES = ["Active", "Phase Out", "Archive", "Indirect"] as const;
export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number];

/**
 * `PrimarySupplyFocus` — whatever the column currently offers.
 *
 * SharePoint still has this column UNCONFIGURED: Graph reports its choice
 * list as the single literal placeholder "Choice", and all 531 rows are
 * blank (confirmed live 2026-09-09). This mirrors that, exactly like
 * SUPPLIER_ISSUE_STATUSES mirrors its own placeholder trio. **Update this
 * const and the SharePoint column together** the day Supply Chain sets real
 * values; until then the picker can only offer what the column offers.
 *
 * `Supplier.primarySupplyFocus` is deliberately a plain `string`, not this
 * union, so a real value configured in SharePoint renders immediately.
 */
export const SUPPLIER_PRIMARY_SUPPLY_FOCUSES = ["Choice"] as const;

/**
 * `Category` — a SINGLE choice, one per supplier (Supply Chain, Teresa
 * Yurcich-Shannon, 2026-12-03). Added to the Suppliers List by
 * scripts/set-supplier-categories.ps1. Mostly SAP material-group wording,
 * and deliberately mixed in level (Maintenance beside Turning Parts).
 *
 * Only the FALLBACK: screens offer the column's LIVE choices
 * (`listSupplierCategoryChoices`), and a supplier keeps whatever its row holds.
 */
export const SUPPLIER_CATEGORIES = [
  "Actuators",
  "Adhesives",
  "Aluminum / other grades",
  "Aluminum / Profile",
  "Asset Tool",
  "Auxiliary Material",
  "Cable & Wire",
  "Capacitors",
  "Casting / Aluminum",
  "Chemical",
  "Conduit",
  "Connectors",
  "Diodes",
  "Display - LCD, HMI, Touchscreen, etc.",
  "Electric Motor",
  "Electro magnets",
  "Electronic",
  "Filter",
  "Forming Part",
  "Gray Market",
  "Hose / Fitting",
  "Ignition coil",
  "Information Technology",
  "Injection Molding",
  "Injection Molding / Machining",
  "Integrated Circuits (IC)",
  "Isolator",
  "Keypads",
  "Machinery & Equipment",
  "Machining",
  "Machining Element / Bearing",
  "Machining Element / JL Nut",
  "Magnetics - Transformers, Ferrite, Choke, Inductor, etc",
  "Maintenance",
  "Marketing Material",
  "Miscellaneous Components",
  "Miscellaneous grades",
  "Miscellaneous Hardware",
  "Monitoring / Sensors",
  "Moulding Die",
  "Office Material",
  "Outsourced Process",
  "Packaging",
  "Perishable Tool",
  "Plant & Office Equipment",
  "Printed CB - PCB Assy",
  "Product",
  "Raw Material",
  "Raw Material / Non-Ferrous",
  "Repair- and Spare parts",
  "Resistor",
  "Rubber Products",
  "Seal and sealing element / Gasket",
  "Service",
  "Sinter Part",
  "Spark Plugs",
  "Stamping Part",
  "Support Labor",
  "Switches",
  "Terminal",
  "Test Fixtures",
  "Transducers",
  "Transistors",
  "Turning Parts",
  "Type Plate / Label",
  "Valve/Valve spare part (non HOERBIGER)",
] as const;
/**
 * `CoreCompetency` — shown as **Sub-Category** since 2026-12-03. A MULTI
 * choice (Graph returns an array); the internal name is unchanged so
 * SharePoint views and reports keep working. A Sub-Category is NOT a child of
 * the Category — the same one sits under many — so it is never narrowed by
 * the Category picked. Teresa's reviewed list (2026-12-03).
 *
 * Only the FALLBACK: screens offer the column's LIVE choices
 * (`listSupplierCoreCompetencyChoices`), and a supplier keeps whatever its row
 * holds — this list once clamped the read, so a choice added in SharePoint
 * vanished from ARC and the next edit (a whole-array write) erased it.
 */
export const SUPPLIER_CORE_COMPETENCIES = [
  "Aluminum / other grades",
  "Aluminum / Profile",
  "Bar",
  "Batteries",
  "Bobbins",
  "Cable & Wire",
  "Capacitors",
  "Casting / Aluminum",
  "Ceramics",
  "Chemical",
  "Cleaners",
  "Coating",
  "Connecting",
  "Connectors",
  "Consulting general",
  "Control system",
  "Conveyor belt",
  "Crystals",
  "Display - LCD, HMI, Touchscreen, etc.",
  "Electro magnets",
  "Engineering",
  "Extinguishing Unit",
  "Eye Detectors",
  "Forming Part",
  "GTI Mixers",
  "Hardware",
  "Ignition coil",
  "Injection Molding",
  "Integrated Circuits (IC)",
  "Isolator",
  "IT Consulting",
  "Keypads",
  "LEDs",
  "Logistics / Handling",
  "Machined Parts",
  "Machinery & Equipment",
  "Machining Element / Bearing",
  "Machining Element / JL Nut",
  "Magnetics - Transformers, Ferrite, Choke, Inductor, etc",
  "Maintenance service",
  "Marketing Material",
  "Mecatronic",
  "Milling Parts",
  "Miscellaneous auxiliary materials",
  "Miscellaneous Components",
  "Miscellaneous Hardware",
  "Modems",
  "Monitoring / Sensors",
  "Motors",
  "Moulding Die",
  "Office Equipment",
  "Office Material",
  "Operating Equipment",
  "Packaging",
  "Paint",
  "Pallets",
  "Perishable Tool",
  "Powder",
  "Printed CB - PCB Assy",
  "Production incl. fitter assignments",
  "Profile",
  "Regulators",
  "Repair- and Spare parts",
  "Resistor",
  "Seal and sealing element / Gasket",
  "Software and Software maintenance",
  "Spark Plugs",
  "Spring",
  "Stamping Part",
  "Supplier Tools (miscellaneous)",
  "Switches",
  "System Unit",
  "Technician",
  "Teflon Tape",
  "Terminal",
  "Thermocouples",
  "Threaded Pin",
  "Tools and tool parts according drawing",
  "Transducers",
  "Transistors",
  "Turning Parts",
  "Type Plate / Label",
  "Work safety and accident prevention articles",
] as const;
/** Any string: whatever the live column offers, or a row already holds. */
export type SupplierCoreCompetency = string;

/**
 * "Suppliers List" — the SRM tool's anchor record.
 *
 * `logisticalPerformance` and `qualityPerformance` are a naming trap: the
 * SharePoint column labelled "Logistical Performance" is internally
 * `QualityPeformance` (missing the second R), and the one labelled
 * "Quality Performance" is `QualityPerformance` (correctly spelled). Getting
 * this backwards silently writes the wrong number to the wrong card.
 */
/**
 * `Logo` — a modern SharePoint "Image" column. It stores no binary itself;
 * the value is JSON metadata pointing at a reserved (hidden) attachment on
 * the same item, named `fileName` here. `SupplierLogo` resolves that
 * attachment's actual download URL — see `lib/supplierMapper.ts`.
 */
export interface SupplierLogoRef {
  fileName: string;
  originalImageName: string;
}

export interface Supplier {
  id: number;
  /** `Title` — "{BusinessPartnerNumber}-{CompanyName}", SharePoint's own display convention. */
  title: string;
  companyName: string;
  businessPartnerNumber: string;
  address: string;
  website: string;
  /** `SupplierScore` — a TEXT column despite the name; values seen are small integers as strings. */
  supplierScore: string;
  /** `CoreCompetency`, shown as Sub-Category — several per supplier. */
  coreCompetencies: SupplierCoreCompetency[];
  /** `Category` — one per supplier; null when unset, or before the column exists. */
  category: string | null;
  status: SupplierStatus | null;
  /**
   * `PrimarySupplyFocus` — a choice column that is NOT CONFIGURED in
   * SharePoint: its only choice is the literal placeholder "Choice", and
   * every sampled row is blank (confirmed live 2026-09-09). Read and written
   * as a free string rather than clamped to `SUPPLIER_PRIMARY_SUPPLY_FOCUSES`,
   * so whatever real values Supply Chain configures later show up without a
   * code change — the same shape-tolerant treatment the Equipment list's
   * fill-in choice columns get.
   */
  primarySupplyFocus: string;
  /**
   * `PanelsOnly` — a real SharePoint BOOLEAN, so there is no third
   * "unanswered" state: blank genuinely means No.
   */
  panelsOnly: boolean;
  notes: string;
  assignedBuyer: Person | null;
  supplierIdentifier: string;
  watchers: Person[];
  /** Single lookup into Supplier Contacts — the one person to go to first. */
  pointOfContactId: number | null;
  allDeliveries: number | null;
  supplierPerformanceRate: number | null;
  logisticalPerformance: number | null;
  qualityPerformance: number | null;
  /** `Logo` — null when the supplier has none. See `SupplierLogoRef`. */
  logo: SupplierLogoRef | null;
  comments: Comment[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

export interface SupplierInput {
  companyName: string;
  businessPartnerNumber: string;
  address: string;
  website: string;
  status: SupplierStatus | null;
  primarySupplyFocus: string;
  panelsOnly: boolean;
  /** Left out of the create when blank, or while the Category column doesn't exist. */
  category?: string | null;
  assignedBuyer: Person | null;
  watchers: Person[];
}

export const SUPPLIER_CONTACT_STATUSES = ["Active", "Not Active"] as const;
export type SupplierContactStatus = (typeof SUPPLIER_CONTACT_STATUSES)[number];

/**
 * "Supplier Contact List" — one row per person at a supplier. `Title`,
 * `FirstName` and `LastName` are empty on every row seen live (566 rows) —
 * every contact so far is identified by email alone. `supplierContactLabel`
 * falls back through name → email → a numbered placeholder, the same shape
 * as `faitLabel`.
 */
export interface SupplierContact {
  id: number;
  name: string;
  firstName: string;
  lastName: string;
  /** `BPReference` lookup, into Suppliers List. */
  supplierId: number | null;
  email: string;
  phone: string;
  status: SupplierContactStatus | null;
  /**
   * `ContactCategory` — a single choice (Quality / Accounting / Customer
   * Service to begin with; BusinessIT#80). Held as the stored string, so a
   * category added in SharePoint shows with no deploy.
   */
  category: string | null;
  contactNotes: string;
  comments: Comment[];
  watchers: Person[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

export interface SupplierContactInput {
  name: string;
  firstName: string;
  lastName: string;
  supplierId: number;
  email: string;
  phone: string;
  status: SupplierContactStatus | null;
  category?: string | null;
  contactNotes: string;
  watchers: Person[];
}

/**
 * The Supplier Contact List's `ContactCategory` choices (Katie Fleming via
 * BusinessIT#80, 2026-11-24). Only the FALLBACK — screens offer the column's
 * live choices (`listSupplierContactCategoryChoices`).
 */
/**
 * A supplier's document slots (Teresa Yurcich-Shannon, 2026-12-01) — one
 * folder each inside the supplier's folder in the Supplier Documents library
 * (lib/supplierDocuments.ts). A slot is found by its FOLDER NAME, so renaming
 * one here leaves the old folders as "other folders" on every supplier.
 * Miscellaneous is where files put straight into a supplier's folder show.
 */
export const SUPPLIER_DOCUMENT_LABELS = [
  "NDA",
  "W-9",
  "Liability Certification",
  "Quality Certifications",
  "Miscellaneous",
] as const;

// The last nine are Teresa Yurcich-Shannon's (2026-12-01). The FALLBACK
// only: ARC reads the column's live choices, so this list and the script's
// must change together with the SharePoint column.
export const SUPPLIER_CONTACT_CATEGORIES = [
  "Quality",
  "Accounting",
  "Customer Service",
  "Sales",
  "Operations",
  "Shipping",
  "Project Manager",
  "Quoting",
  "Purchasing",
  "General Manager",
  "Administration",
  "General Inbox",
] as const;

/**
 * "Supplier Issue Tracker" — `Status` and `Severity` are UNCONFIGURED
 * placeholder choice columns in the live list ("Choice 1" / "Choice 2" /
 * "Choice 3") as of 2026-08-26 — nobody has set real values in SharePoint
 * yet. These consts mirror whatever the list currently holds; update BOTH
 * places the day Supply Chain configures real options (see CLAUDE.md).
 */
export const SUPPLIER_ISSUE_STATUSES = ["Choice 1", "Choice 2", "Choice 3"] as const;
export type SupplierIssueStatus = (typeof SUPPLIER_ISSUE_STATUSES)[number];
export const SUPPLIER_ISSUE_SEVERITIES = ["Choice 1", "Choice 2", "Choice 3"] as const;
export type SupplierIssueSeverity = (typeof SUPPLIER_ISSUE_SEVERITIES)[number];

export interface SupplierIssue {
  id: number;
  title: string;
  /** `BPReference` lookup, into Suppliers List. */
  supplierId: number | null;
  description: string;
  status: SupplierIssueStatus | null;
  resolution: string;
  severity: SupplierIssueSeverity | null;
  comments: Comment[];
  watchers: Person[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

export interface SupplierIssueInput {
  title: string;
  supplierId: number;
  description: string;
  status: SupplierIssueStatus | null;
  severity: SupplierIssueSeverity | null;
  watchers: Person[];
}

// =============================================================================
// Cost Impact Notices — Supply Chain, on the "Cost Impact Portal" list on the
// ALTRONICSALESTEAM site (SITES.salesTeam) — the same "Supply Chain feature,
// Sales-site list" arrangement as Gray Market Requests living on PMO: that's
// where the list has always been, and the Sales Team grant already covers it.
// Schema discovered live 2026-08-27 (scripts/cost-impact-portal-schema.json).
//
// Supply Chain raises one of these to tell Sales/Engineering/Purchasing that a
// purchased part's cost has gone up (or down): the old price, the new price,
// the delta, and how soon the change bites. There's no Watchers column, so —
// same call as ECNs and Customer Notes — the comment thread notifies only
// whoever is @-mentioned, and a fixed intake list is emailed on every create
// (see `lib/costImpactAlerts.ts`) so nobody has to be watching the list to
// hear about a new one.
// =============================================================================

/** The `TimeofImpact` choices — required on every notice. */
export const COST_IMPACT_TIMES = [
  "Immediate",
  "Near Future (<6 mo)",
  "Future (6+ mo)",
] as const;
export type CostImpactTime = (typeof COST_IMPACT_TIMES)[number];

export interface CostImpactNotice {
  id: number;
  /** `Title` — the part's description, e.g. "DATA LOGGING MODULE". */
  title: string;
  supplier: string;
  sapNumber: string;
  oldPartNumber: string;
  mpn: string;
  /**
   * `OriginalCost` / `NewCost` — SharePoint TEXT columns holding a decimal
   * string ("604.50"), not a Currency column. Kept as strings so a value
   * round-trips exactly as typed; render with the app's own currency
   * formatting rather than assuming a parsed number is safe to re-display.
   */
  originalCost: string;
  newCost: string;
  /**
   * `Delta_x0020_Cost` — a SharePoint CALCULATED column
   * (`=[New Cost]-[Original Cost]`), read-only. Parsed to a number here
   * since SharePoint already did the subtraction; null if it hasn't
   * computed yet (a brand-new item) or came back unparseable.
   */
  deltaCost: number | null;
  timeOfImpact: CostImpactTime | null;
  /** `Panels` — Yes / No / not set. Whether the part is used on a panel build. */
  usedOnPanels: "Yes" | "No" | null;
  /** `WhereUsed` — Enhanced rich text (HTML), the same as EIR/Gray Market's field of the same name. Required. */
  whereUsed: string;
  eau: string;
  bpReference: string;
  /**
   * `Comments` — a free-text notes column, distinct from the `Communication`
   * comment thread below. SharePoint's own label for it really is "Comments";
   * ARC calls it `notes` in the domain to keep it apart from `comments`
   * (the thread) everywhere else in this codebase.
   */
  notes: string;
  /** `Year_x0020_Issued` — calculated (`=CONCATENATE(YEAR(Created))`), read-only. */
  yearIssued: string;
  /** Item-level `createdBy` — the list has no requester column of its own, same as ECNs. */
  submittedBy: Person | null;
  comments: Comment[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

export interface CostImpactNoticeInput {
  title: string;
  supplier: string;
  sapNumber: string;
  oldPartNumber: string;
  mpn: string;
  originalCost: string;
  newCost: string;
  timeOfImpact: CostImpactTime | null;
  usedOnPanels: "Yes" | "No" | null;
  whereUsed: string;
  eau: string;
  bpReference: string;
  notes: string;
}

// =============================================================================
// CMMS — Altronic Maintenance Tasks, Scheduled Maintenance, Altronic Equipment
// List. All three on the PMO site (SITES.pmo), alongside the Operations Task
// List. Schemas captured live 2026-08-27:
//   scripts/altronic-maintenance-tasks-schema.json
//   scripts/scheduled-maintenance-schema.json
//   scripts/altronic-equipment-list-schema.json
//
// The two maintenance lists were empty at discovery, so ARC is the only thing
// that has ever written to them — which is why their choice values are clamped
// to unions below. The Equipment list is NOT: it holds 378 rows of imported
// legacy data whose choice columns allow fill-in values, so its choices stay
// raw strings (a value ARC doesn't recognise must still render, not vanish).
// =============================================================================

/** `Category` — the same choice set on BOTH maintenance lists. */
export const MAINTENANCE_CATEGORIES = [
  "Corrective / Repair",
  "Preventive",
  "Inspection",
  "Calibration",
  "Cleaning",
  "Oil Change",
  "Safety",
  "Improvement",
] as const;
export type MaintenanceCategory = (typeof MAINTENANCE_CATEGORIES)[number];

/**
 * `TaskType` — NEVER a user-picked field. ARC sets it from whether the work
 * order came off a schedule: "Regular Maintenance" when ScheduledMaintenanceRef
 * is set, "Request" when it isn't (see `maintenanceTaskTypeFor`).
 */
export const MAINTENANCE_TASK_TYPES = ["Request", "Regular Maintenance"] as const;
export type MaintenanceTaskType = (typeof MAINTENANCE_TASK_TYPES)[number];

/** `Status` — the work-order workflow. Wider than the Operations task one. */
export const MAINTENANCE_STATUSES = [
  "Backlog",
  "Up Next",
  "Started",
  "Awaiting Parts",
  "On Hold",
  "Complete",
  "Canceled",
] as const;
export type MaintenanceStatus = (typeof MAINTENANCE_STATUSES)[number];

/** `Priority` — "Med" (not "Medium") is the real SharePoint choice, plus Emergency. */
export const MAINTENANCE_PRIORITIES = ["Low", "Med", "High", "Emergency"] as const;
export type MaintenancePriority = (typeof MAINTENANCE_PRIORITIES)[number];

/**
 * `DueStatus` — **maintained by a Power Automate flow, never written by ARC.**
 * Read it, show it, don't touch it (see api/maintenanceTasks.ts).
 */
export const MAINTENANCE_DUE_STATUSES = ["On-Track", "Late"] as const;
export type MaintenanceDueStatus = (typeof MAINTENANCE_DUE_STATUSES)[number];

/**
 * `FrequencyUnit` on Scheduled Maintenance.
 *
 * **`Hours` is not a unit of time here — it is a unit of RUN TIME.** A
 * schedule measured in Hours counts the asset's hourmeter, not the calendar,
 * and every date function in lib/maintenanceSchedule.ts refuses it rather
 * than quietly treating 500 hours as 500 days. See `SCHEDULE_BASES` below.
 */
export const FREQUENCY_UNITS = ["Days", "Weeks", "Months", "Years", "Hours"] as const;
export type FrequencyUnit = (typeof FREQUENCY_UNITS)[number];

/** The date-based units — everything `addInterval` can actually add to a Date. */
export const DATE_FREQUENCY_UNITS = ["Days", "Weeks", "Months", "Years"] as const;

/**
 * `ScheduleBasis` — how the next occurrence is computed once one is completed.
 *
 * Fixed advances from the previous DUE date (a monthly PM stays on the 1st
 * however late it was done); Floating advances from the completion date (an
 * oil change is due 90 days after the last one, not 90 days after it was
 * supposed to happen).
 *
 * **Hourmeter is a different kind of thing from either.** It has no date at
 * all: it is due at a READING (`NextDueHours`) and becomes due when the
 * asset's `CurrentMachineHours` reaches it. Fixed vs Floating has no meaning
 * there — there is one behaviour — so nothing should branch on those two for
 * a meter schedule. See lib/maintenanceSchedule.ts.
 */
export const SCHEDULE_BASES = ["Fixed", "Floating", "Hourmeter"] as const;
export type ScheduleBasis = (typeof SCHEDULE_BASES)[number];

/** `Criticality` on the Equipment list. */
export const EQUIPMENT_CRITICALITIES = ["Critical", "Important", "Standard"] as const;
export type EquipmentCriticality = (typeof EQUIPMENT_CRITICALITIES)[number];

/** `AssetStatus` on the Equipment list. */
export const EQUIPMENT_ASSET_STATUSES = ["In Service", "Down", "Standby", "Retired"] as const;
export type EquipmentAssetStatus = (typeof EQUIPMENT_ASSET_STATUSES)[number];

/**
 * The nine departments the **Maintenance Departments** lookup list was seeded
 * from, when `Department` stopped being a choice column (2026-08-28).
 *
 * **No longer read on any live path.** Department is a single lookup now
 * (`DepartmentRef`), so the allowed values live in a SharePoint LIST that
 * maintenance admins maintain from /operations/maintenance/reference-lists —
 * see SP_MAINTENANCE_DEPARTMENTS_LIST_ID in api/config.ts for why. This array
 * survives as the seed for the mock reference list (data/maintenanceMockData.ts)
 * and as the record of what the choice column held; do NOT wire a picker back
 * to it, or the demo and the live app will offer different departments.
 */
export const EQUIPMENT_DEPARTMENTS = [
  "COILS",
  "ENG.",
  "MACH SHOP",
  "Panels",
  "PCB",
  "PROD",
  "QC",
  "REPAIR",
  "SMT",
] as const;
export type EquipmentDepartment = (typeof EQUIPMENT_DEPARTMENTS)[number];

/**
 * `EquipmentType` — 53 legacy asset-class codes carried over from the old
 * maintenance system. Offered as picker options; NOT clamped on read.
 */
export const EQUIPMENT_TYPES = [
  "4-AXIS",
  "AIRCOMP",
  "AIRDRYER",
  "APPLI",
  "APRESS",
  "AUTOTEST",
  "BPUMP",
  "CC TRAY",
  "CHUCK",
  "CMM",
  "CMM-ROOM",
  "COILWIND",
  "CONFCOAT",
  "CONVEYOR",
  "COOLER",
  "CUT/STRP",
  "CUTCLNCH",
  "CYL.",
  "DGRNDR",
  "DISPENSE",
  "DRLPRS",
  "ELATHE",
  "EXTMAINT",
  "FILTER",
  "HMC",
  "HOIST",
  "HVAC DIF",
  "LABEL",
  "MILLMACH",
  "MISC",
  "OVEN",
  "PC-N-PLC",
  "PEDGRND",
  "POTTING",
  "PREFEED",
  "PRESS",
  "PRESTEST",
  "PRINTER",
  "SAW",
  "SGRNDR",
  "TAPPER",
  "TOWMOTOR",
  "TRNGCNTR",
  "TST STND",
  "TST-EQUP",
  "VAPDEGRE",
  "VISE",
  "VMC",
  "VPUMP",
  "WAT DISP",
  "WJET",
  "XRAY",
  "Other",
] as const;
export type EquipmentType = (typeof EQUIPMENT_TYPES)[number];

/**
 * The 64 locations the **Maintenance Locations** lookup list was seeded from.
 * Same story as EQUIPMENT_DEPARTMENTS above: a seed and a record, not a live
 * picker source.
 *
 * The junk is deliberate and is NOT tidied here. A literal `-`, "HARNESS
 * DEPARMENT" beside "HARNESS DEPARTMENT", "Q.C." beside "QC", "Q.C. DIGITAL"
 * beside "QC DIGITAL" — that is what the choice column held and what the
 * lookup list was seeded with. Merging near-duplicates is a judgement a person
 * makes about real rows (the admin screen flags them; it never merges them),
 * and a value silently rewritten in ARC stops matching the SharePoint views
 * people also read.
 */
export const EQUIPMENT_LOCATIONS = [
  "-",
  "@ MORI LATHE",
  "ALL PARKING LOTS",
  "ASSEMBLY",
  "CIM/CD FINAL ASSEMBLY",
  "CMM ROOM @ BACK OF MACHINE",
  "COIL",
  "COIL DEPARTMENT",
  "COMPRESSOR ROOM",
  "DEMAK PLATFORM",
  "DIGITAL",
  "DIGITAL LAB",
  "DIGITAL PRODUCTION",
  "DIGITAL PRODUCTION FLOOR",
  "DIGITAL Q.C.",
  "DIP ROOM",
  "DRIVE COM LINE",
  "ENGINEERING",
  "ENTRANCE GATE",
  "FADAL 6030",
  "FINAL ASSEMBLY",
  "HARNESS",
  "HARNESS DEPARMENT",
  "HARNESS DEPARTMENT",
  "IGNITION LAB",
  "INSP & TESTING",
  "INSPECTION AND TESTING ROOM",
  "JR",
  "LOGISTICS",
  "MACHINE SHOP",
  "MACHINE SHOP  MORI SEIKI LATHE",
  "MACHINE SHOP @ FADAL",
  "MACHINE SHOP @ KITAMURA",
  "MAINT SHOP SPARE",
  "MAINTENANCE ROOM",
  "MS",
  "NEAR CUT AND CLINCH MACHINES",
  "OUTSIDE DIP ROOM",
  "PANELS",
  "PCB",
  "PLANT WIDE",
  "POTTING ROOM",
  "PRODUCTION",
  "PRODUCTION @ 3 LINE",
  "PRODUCTION DEPARTMENT",
  "Q.C.",
  "Q.C. DIGITAL",
  "QC",
  "QC DIGITAL",
  "QC IGNITION",
  "QUALITY TEST LAB",
  "REAR OF KITAMURA",
  "REAR OF MACHINE SHOP",
  "REAR PARKING AREA",
  "REAR STORAGE AREA",
  "RECEIVING",
  "REPAIR DEPARTMENT",
  "STATOR DEPARTMENT",
  "SURFACE MOUNT AREA",
  "TEST RM #1",
  "TEST RM #4",
  "TEST RM# 3",
  "V LINE",
  "WASH ROOM",
] as const;
export type EquipmentLocation = (typeof EQUIPMENT_LOCATIONS)[number];

/**
 * The two admin-managed CMMS reference lists — Maintenance Departments and
 * Maintenance Locations.
 *
 * They exist because `Department` and `Location` used to be CHOICE columns,
 * and adding a value to a choice column is a change to the column DEFINITION
 * (site-manage rights). ARC holds `Sites.Selected` — item read/write — so the
 * shop could never add its own. As lookup lists, adding a department is adding
 * a list item, which ARC can do. See api/config.ts.
 */
export const MAINTENANCE_REFERENCE_KINDS = ["departments", "locations"] as const;
export type MaintenanceReferenceKind = (typeof MAINTENANCE_REFERENCE_KINDS)[number];

/** One row of a CMMS reference list. */
export interface MaintenanceReferenceValue {
  /** SharePoint item id — the value every `DepartmentRef` / `LocationRef` holds. */
  lookupId: number;
  /** `Title` — the value itself ("MACH SHOP", "COMPRESSOR ROOM"). */
  title: string;
  /**
   * `Active`. **Retiring is what "delete" means on these lists.**
   *
   * A value hundreds of rows already point at must not be deletable — the
   * lookups would dangle and every affected asset would read as having no
   * department. `Active = false` takes it out of the pickers while every row
   * already pointing at it keeps showing it.
   */
  active: boolean;
  /** `Note` — free text, for whoever maintains the list. */
  note: string;
}

/** What the admin screen supplies when adding or renaming a value. */
export interface MaintenanceReferenceInput {
  title: string;
  active?: boolean;
  note?: string;
}

/**
 * One asset from the Altronic Equipment List.
 *
 * The Operations task form has always seen this list as a bare
 * `ProjectReference` (`{ lookupId, title }`) through `listOperationsEquipment()`
 * — that contract is unchanged and still in use. `Equipment` is the full
 * record, read by `listEquipment()`, for the CMMS screens that need more than
 * a name.
 */
export interface Equipment {
  /** SharePoint item id — the value every `EquipmentRef` lookup holds. */
  lookupId: number;
  /** `Title` — the asset name, e.g. "20 HP COMPRESSOR". */
  name: string;
  description: string;
  serialNo: string;
  manufacturer: string;
  modelNumber: string;
  /** Raw choice values — NOT clamped; see the note at the top of this section. */
  equipmentType: string | null;
  /**
   * `DepartmentRef` / `LocationRef` — SINGLE lookups into the Maintenance
   * Departments and Maintenance Locations lists (they were choice columns
   * until 2026-08-28).
   *
   * **The Equipment List still carries the old `Department` / `Location`
   * choice columns**, kept as a rollback path, and they are read here as a
   * FALLBACK when the lookup is empty — see `toEquipment`. The two work-order
   * lists never had them and must never select them.
   */
  department: ProjectReference | null;
  location: ProjectReference | null;
  criticality: string | null;
  assetStatus: string | null;
  /** `ParentAsset` — a single lookup into this same list (a sub-assembly's parent). */
  parentAsset: ProjectReference | null;
  installDate: Date | null;
  warrantyExpiry: Date | null;
  /** `ResponsibleTech` — a SINGLE person column (bare lookupId on the wire). */
  responsibleTech: Person | null;
  /**
   * `AssetTag` — the tag physically stuck on the machine, which is how the
   * shop floor names an asset when the SharePoint Title doesn't match what is
   * painted on it.
   *
   * A plain text column, and **blank on most of the register** — the field was
   * added with the CMMS and nobody has walked the plant filling it in. Empty
   * string, never null, so it reads like every other text column here.
   */
  assetTag: string;
  /**
   * `CurrentMachineHours` — the hourmeter reading, and the number a
   * meter-based PM would count against.
   *
   * **`null` means never recorded**, which is NOT the same as zero: a reading
   * that never moves means a meter PM never comes due, and nothing else on
   * screen would say so. The asset register surfaces the blanks for exactly
   * that reason (see lib/assetRegister.ts).
   */
  currentMachineHours: number | null;
  /**
   * Graph's item-level `lastModifiedDateTime` — when the ROW last changed, in
   * any column. Free on every read (it comes back without being asked for).
   *
   * It is deliberately NOT "when the hours were last read": SharePoint keeps
   * no per-column timestamp, so this is the closest honest signal, and the UI
   * labels it as the row's edit date rather than implying more.
   */
  modifiedAt: Date | null;
  hasAttachments: boolean;
}

/** One work order from the Altronic Maintenance Tasks list. */
export interface MaintenanceTask {
  id: number;
  /** `WONumber` — `WO-YYYY-####`, generated by ARC (see nextWorkOrderNumber). */
  woNumber: string;
  title: string;
  description: string;
  status: MaintenanceStatus;
  priority: MaintenancePriority | null;
  category: MaintenanceCategory | null;
  /** Derived by ARC from whether `scheduleRef` is set — never picked by a user. */
  taskType: MaintenanceTaskType | null;
  /** `DueStatus` — read-only here; a Power Automate flow owns this column. */
  dueStatus: MaintenanceDueStatus | null;
  startDate: Date | null;
  dueDate: Date | null;
  completedDate: Date | null;
  /** `EquipmentRef` — single lookup into the Altronic Equipment List. */
  equipment: ProjectReference | null;
  /** `ScheduledMaintenanceRef` — single lookup; set means this came off a PM schedule. */
  scheduleRef: ProjectReference | null;
  /** `OperationsTaskReference` — single lookup into the Operations Task List. */
  operationsTaskRef: ProjectReference | null;
  /**
   * `Department` and `Location` — the WORK ORDER's own values, not an echo of
   * the asset's.
   *
   * Plenty of maintenance is raised against something the equipment register
   * has never heard of — a light, a door, a leaking pipe — and it still has to
   * be attributable to a department and findable in a place. Picking an asset
   * PRE-FILLS both (see `prefilledFromAsset` in lib/maintenancePrefill.ts);
   * they stay editable afterwards, and a work order with no asset at all can
   * carry them on its own.
   *
   * SINGLE lookups (`DepartmentRef` / `LocationRef`) into the Maintenance
   * Departments and Maintenance Locations lists since 2026-08-28. Bare
   * `<Name>LookupId` on the wire, bare integer on the write.
   *
   * **The old choice columns were never created on this list**, so — unlike
   * the Equipment List — there is no legacy fallback here and nothing may
   * select `Department` / `Location`: selecting a column a list hasn't got
   * 400s the whole read.
   */
  department: ProjectReference | null;
  location: ProjectReference | null;
  /** `OperationsProjectRef` — single lookup into the Operations Projects list. */
  operationsProject: ProjectReference | null;
  /** SINGLE person columns — all three come back as bare lookupIds. */
  assigned: Person | null;
  reportedBy: Person | null;
  completedBy: Person | null;
  watchers: Person[];
  techNotes: string;
  failureCause: string;
  resolution: string;
  partsUsed: string;
  laborHours: number | null;
  downtimeHours: number | null;
  /** Parsed from `Communication` — the same pipe-delimited format as everywhere else. */
  comments: Comment[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

/** What a New Work Order form supplies. */
export interface MaintenanceTaskInput {
  title: string;
  description?: string;
  status?: MaintenanceStatus;
  priority?: MaintenancePriority | null;
  category?: MaintenanceCategory | null;
  startDate?: Date | null;
  dueDate?: Date | null;
  equipmentLookupId?: number | null;
  scheduleLookupId?: number | null;
  operationsTaskLookupId?: number | null;
  /** The work order's own Department / Location — see the note on MaintenanceTask. */
  departmentLookupId?: number | null;
  locationLookupId?: number | null;
  operationsProjectLookupId?: number | null;
  assigned?: Person | null;
  watchers?: Person[];
  techNotes?: string;
  /** Optional override; `createMaintenanceTask` generates one when absent. */
  woNumber?: string;
}

/** One PM schedule from the Scheduled Maintenance list. */
export interface ScheduledMaintenance {
  id: number;
  title: string;
  instructions: string;
  category: MaintenanceCategory | null;
  priority: MaintenancePriority | null;
  /** `EquipmentRef` — single lookup into the Altronic Equipment List. */
  equipment: ProjectReference | null;
  /**
   * The SCHEDULE's own Department / Location, and its Operations project.
   *
   * Same rule as the work order's (see `MaintenanceTask`): pre-filled from the
   * asset when one is picked, independently editable, and — since 2026-08-28 —
   * SINGLE lookups into the two Maintenance reference lists rather than choice
   * columns. This list never had the old choice columns either.
   */
  department: ProjectReference | null;
  location: ProjectReference | null;
  /** `OperationsProjectRef` — single lookup into the Operations Projects list. */
  operationsProject: ProjectReference | null;
  frequencyInterval: number | null;
  frequencyUnit: FrequencyUnit | null;
  scheduleBasis: ScheduleBasis | null;
  firstDueDate: Date | null;
  nextDueDate: Date | null;
  lastCompleted: Date | null;
  /**
   * `LastCompletedHours` — the asset's hourmeter reading when this PM was last
   * done. **Only meaningful on an Hourmeter schedule**, and `null` there means
   * it has never been done at a recorded reading (which is NOT the same as
   * zero — 0 is a real reading off a new machine).
   */
  lastCompletedHours: number | null;
  /**
   * `NextDueHours` — the reading this PM is next due AT. App-owned, written on
   * completion exactly the way `NextDueDate` is.
   *
   * A meter schedule is due when the asset's `CurrentMachineHours` reaches
   * this. There is deliberately no date derived from it: estimating one off
   * average usage would fabricate a number nobody measured.
   */
  nextDueHours: number | null;
  /** SINGLE person columns — bare lookupIds on the wire, same as the work orders'. */
  assignedTo: Person | null;
  lastCompletedBy: Person | null;
  watchers: Person[];
  /** `TimeNeeded` — estimated hours for one occurrence. */
  timeNeeded: number | null;
  /** Days past due before the schedule counts as overdue. */
  graceDays: number | null;
  /** Days BEFORE the due date that the occurrence should start showing up. */
  leadTimeDays: number | null;
  active: boolean;
  requiresShutdown: boolean;
  lotoRequired: boolean;
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
  /*
   * There is deliberately NO `comments` here. Scheduled Maintenance has no
   * `Communication` column and is not getting one — a schedule is a rule, and
   * the conversation belongs on the work order the rule produced.
   */
}

/** What a New Schedule form supplies. */
export interface ScheduledMaintenanceInput {
  title: string;
  instructions?: string;
  category?: MaintenanceCategory | null;
  priority?: MaintenancePriority | null;
  equipmentLookupId?: number | null;
  departmentLookupId?: number | null;
  locationLookupId?: number | null;
  operationsProjectLookupId?: number | null;
  frequencyInterval?: number | null;
  frequencyUnit?: FrequencyUnit | null;
  scheduleBasis?: ScheduleBasis | null;
  firstDueDate?: Date | null;
  nextDueDate?: Date | null;
  /** Hourmeter schedules only — see `ScheduledMaintenance`. */
  lastCompletedHours?: number | null;
  nextDueHours?: number | null;
  assignedTo?: Person | null;
  watchers?: Person[];
  timeNeeded?: number | null;
  graceDays?: number | null;
  leadTimeDays?: number | null;
  active?: boolean;
  requiresShutdown?: boolean;
  lotoRequired?: boolean;
}

// =============================================================================
// ARC Feature Requests — Engineering site. A place for any signed-in user to
// request a new ARC feature or change, separate from "Report issue" (Header's
// NotifyAppManagerButton), which is for something BROKEN. See
// scripts/create-feature-requests-list.ps1 for the SharePoint list this
// mirrors, and api/featureRequests.ts for the full write-up.
// =============================================================================

/** Mirrors DASHBOARD_DEPARTMENTS plus "Cross-department" for a request that isn't one team's alone. */
export const FEATURE_REQUEST_DEPARTMENTS = [
  "Cross-department",
  "Engineering",
  "Panels",
  "Operations",
  "Harness",
  "Coils",
  "Quality Control",
  "Supply Chain",
  "Customer Service / Sales",
  "Human Resources",
] as const;

export type FeatureRequestDepartment = (typeof FEATURE_REQUEST_DEPARTMENTS)[number];

export const FEATURE_REQUEST_PRIORITIES = ["Low", "Medium", "High"] as const;

export type FeatureRequestPriority = (typeof FEATURE_REQUEST_PRIORITIES)[number];

export const FEATURE_REQUEST_STATUSES = [
  "Pending Review",
  "In Work",
  "Completed",
  "Not Implementing",
] as const;

export type FeatureRequestStatus = (typeof FEATURE_REQUEST_STATUSES)[number];

export interface FeatureRequest {
  id: number;
  title: string;
  description: string;
  department: FeatureRequestDepartment | null;
  /**
   * Single person — auto-filled to the submitter on create, never
   * hand-picked. Graph returns only the bare `RequestedByLookupId` on a
   * single-value person column, so this is resolved after the fact against
   * the Engineering site's user directory — the same trap CLAUDE.md
   * documents for FAIT / Panel Orders. A resolved-but-nameless value never
   * happens here (create always resolves before writing), but an unresolved
   * id would render as `User #n` rather than "Not set" if it ever did.
   */
  requestedBy: Person | null;
  priority: FeatureRequestPriority | null;
  status: FeatureRequestStatus;
  /** Blank until the request is scheduled or shipped, e.g. "v0.142.0". */
  targetVersion: string;
  comments: Comment[];
  watchers: Person[];
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
  author: Person | null;
}

/** What the "Suggest a feature" form supplies. RequestedBy/Status/Watchers are set by the API, not the form. */
export interface FeatureRequestInput {
  title: string;
  description: string;
  department: FeatureRequestDepartment | null;
  priority: FeatureRequestPriority | null;
}

// =============================================================================
// MRB — Material Review Board (Supply Chain, "MRB Data" on the PMO site).
//
// Nonconforming material: what the part was, how much of it, why it was
// rejected, who caused it, and what was decided to do with it. 2,960 rows at
// discovery (2026-09-21), of which only 97 are live — see `dataFormat`.
//
// Every workflow column on this list is called `field_N`, the same migration
// artefact as the ECNs list. `lib/mrbFields.ts` is the ONLY place that
// translation exists.
// =============================================================================

/**
 * "Where Caused" (`field_6`) — what ARC OFFERS.
 *
 * The SharePoint column also declares `Unclassified(Legacy)`, deliberately
 * left out here: it is a migration placeholder, not a cause anybody should
 * newly pick. Reads are NOT clamped to this list, so a stored value outside
 * it still renders as itself.
 */
export const MRB_WHERE_CAUSED = [
  "Vendor",
  "Handling",
  "Operator Error",
  "Documentation",
] as const;

export type MrbWhereCaused = (typeof MRB_WHERE_CAUSED)[number];

/**
 * "Disposition" (`field_7`) — the MRB decision. Same rule as above:
 * `Unclassified(Legacy)` exists on the column and is not offered.
 *
 * "To be Determined" IS offered — it is a real, current state meaning the
 * board has looked and not decided yet, distinct from a blank nobody has
 * touched.
 */
export const MRB_DISPOSITIONS = [
  "To be Determined",
  "Use as is",
  "Rework",
  "RMA",
  "Scrap",
] as const;

export type MrbDisposition = (typeof MRB_DISPOSITIONS)[number];

/**
 * `field_12` "Data Format" — the live/archive discriminator, and the single
 * most important column on this list.
 *
 * `Legacy` rows are retained history imported from the old Excel workbooks
 * (Tim, 2026-09-21: "just data retention from older excel files and not
 * active items"). `Current` rows are the live register. Verified as a clean
 * split: 0 of the 97 Current rows carry a value in any `(Legacy)` column.
 */
export const MRB_DATA_FORMATS = ["Current", "Legacy"] as const;

export interface MrbEntry {
  id: number;
  /**
   * `Title` — the list repurposes it as the SAP Number, so there is no
   * "title" in the domain type (same as CSA Listings and Visit Reports).
   * NEVER write `LinkTitle`: it is read-only and carries the display name
   * "SAP Number", which is exactly the trap that 403'd every Panel QC create.
   */
  sapNumber: string;
  /** `field_1`, date-only. */
  mrbDate: Date | null;
  /** `field_2`. The pre-SAP part number; set on every live row. */
  oldPartNumber: string;
  /** `field_3`. A real number column — `null` is "not recorded", not zero. */
  quantity: number | null;
  /** `field_4`. */
  description: string;
  /** `field_5` — why it was rejected. The main free-text field. */
  reason: string;
  /** `field_6`, a choice. Blank on a live row means nobody has classified it. */
  whereCaused: string;
  /** `field_7`, a choice. Blank means the board has not looked at it yet. */
  disposition: string;
  /** `field_8`. */
  vendorName: string;
  /** `field_9`, currency. */
  pricePerUnit: number | null;
  /** `field_10`, currency. On every live row this is `pricePerUnit * quantity`. */
  pricePerIssue: number | null;
  /**
   * `field_11`, labelled "Comments" — a free-text NOTES column, and NOT the
   * comment thread. Deliberately named `notes` in the domain to keep the two
   * apart, the same collision Cost Impact Notices has.
   */
  notes: string;
  /**
   * `PanelDepartment`, a real boolean column (BusinessIT#71) — the entry came
   * from the panel department, so it can be sorted and filtered in reporting.
   * Blank is No; every row predating the column reads false. Added by
   * `scripts/add-mrb-panel-column.ps1`.
   */
  panelDepartment: boolean;
  /**
   * The comment thread, from the `Communications` column.
   *
   * **Note the PLURAL internal name** — every other list in ARC calls this
   * column `Communication`. It was added by hand on 2026-09-21 and named
   * that way, so `mrbFields.ts` carries the exact spelling.
   */
  comments: Comment[];
  /**
   * `Watchers`, multi-person.
   *
   * The column is added by `scripts/add-mrb-watchers-column.ps1`. Until that
   * has been run this is always `[]` and the watcher controls say they are
   * unavailable — the read degrades rather than failing, see
   * `listMrbEntries`.
   */
  watchers: Person[];
  /** `field_12` — "Current" or "Legacy". See MRB_DATA_FORMATS. */
  dataFormat: string;
  /** `field_13`. Carries three obvious typos in the data (2204, 5025, 2027). */
  sourceYear: number | null;
  /**
   * The `(Legacy)` and provenance columns (`field_14`–`field_23`), keyed by
   * the descriptor keys in `lib/mrbFields.ts`.
   *
   * Only shown on archive rows, and only where filled — a live entry would
   * otherwise carry six permanently blank "(Legacy)" fields, which reads as
   * an unmet requirement rather than as "not applicable".
   */
  provenance: Record<string, string>;
  hasAttachments: boolean;
  createdAt: Date;
  modifiedAt: Date;
}

/**
 * What the create form supplies and what an edit writes.
 *
 * `dataFormat`, `sourceYear` and every provenance column are deliberately
 * absent: ARC stamps `Current` on a new entry and never writes the migration
 * columns, which belong to the import that produced them.
 */
export interface MrbEntryInput {
  sapNumber: string;
  mrbDate: Date | null;
  oldPartNumber: string;
  quantity: number | null;
  description: string;
  reason: string;
  whereCaused: string;
  disposition: string;
  vendorName: string;
  pricePerUnit: number | null;
  pricePerIssue: number | null;
  notes: string;
  panelDepartment: boolean;
}

// =============================================================================
// SCNs — Supply Chain Notices (Supply Chain, on the ALTRONICSALESTEAM/SCN
// subsite). A notice that a product or part is going obsolete, being phased
// out, or otherwise changing in a way the customer-facing side has to act on:
// which parts, which customers, what the reviews found and what was decided.
//
// `Title` is the SCN# (`YYYY-NNNN`, app-generated — see lib/scnNumber.ts).
// Several internal column names LIE about their meaning (`Progress` is the
// Product, `Priority` is the Category, `PartsEffected` is the Old Number); the
// translation lives in `lib/scnFields.ts` and nowhere else, and the text,
// checklist and date columns are carried in `values` / `checks` / `dates`
// keyed by that file's descriptor keys.
// =============================================================================

/** `SCNStatus`. Default on create is WIP. The READ is not clamped. */
export const SCN_STATUSES = [
  "WIP",
  "CLOSED",
  "Cancelled",
  "On Hold",
  "LTB in process",
  "Customer Phase Out",
] as const;
export type ScnStatus = (typeof SCN_STATUSES)[number];

/** `Priority` — labelled "Category". Two live rows are blank; the READ is not clamped. */
export const SCN_CATEGORIES = ["OBS", "PHASE OUT", "EECR", "Notification"] as const;
export type ScnCategory = (typeof SCN_CATEGORIES)[number];

/** `ApprovalStatus` — REQUIRED by the list, so a create must pick one. */
export const SCN_APPROVAL_STATUSES = ["Approved", "Denied"] as const;
export type ScnApprovalStatus = (typeof SCN_APPROVAL_STATUSES)[number];

/** `ProjectStatus` — a MULTI-choice progress checklist (checkBoxes). */
export const SCN_PROJECT_STATUS_OPTIONS = [
  "Immediate Phase Complete",
  "Analysis Phase Complete",
  "Inventory Mgmt Phase Complete",
  "Final Obsolescence Complete",
] as const;

/** `PreliminaryReviews` — MULTI-choice (checkBoxes). */
export const SCN_PRELIMINARY_REVIEW_OPTIONS = [
  "Master List Reviewed",
  "Price List Reviewed",
  "Where Used Reviewed",
  "Service Team Review Completed",
] as const;

/** `SecondaryReview` — MULTI-choice (checkBoxes). */
export const SCN_SECONDARY_REVIEW_OPTIONS = [
  "Service Review Completed",
  "Master List Review Completed",
  "Price List Review Completed",
  "Sales History Review Completed",
] as const;

/** A SharePoint Hyperlink column's value (`Task_x0020_List` — Planner links). Read-only in ARC. */
export interface ScnLink {
  url: string;
  description: string;
}

export interface Scn {
  id: number;
  /** `Title` — the SCN#, `YYYY-NNNN`. Generated on create, never typed. */
  scnNumber: string;
  /** `YEAR` — text, written from the SCN# on create. Drives the Year filter. */
  year: string;
  /** `Progress` — the PRODUCT name, whatever the column is called. */
  product: string;
  /** `Priority` — the CATEGORY (OBS / PHASE OUT / EECR / Notification), not clamped. */
  category: string;
  /** `SCNStatus`, not clamped. */
  status: string;
  /** `ApprovalStatus` — Approved / Denied. */
  approvalStatus: string;
  /** `AssignedTo` — MULTI-person. */
  assignedTo: Person[];
  /** `Owner` — MULTI-person. */
  owner: Person[];
  watchers: Person[];
  comments: Comment[];
  hasAttachments: boolean;
  /** Every text / multiline column, keyed by the descriptor keys in lib/scnFields.ts. */
  values: Record<string, string>;
  /** The three multi-choice checklists (projectStatus / preliminaryReviews / secondaryReview). */
  checks: Record<string, string[]>;
  /** The three date-only columns (ltsExpires / ltbExpires / fixtureReview). */
  dates: Record<string, Date | null>;
  /** `Task_x0020_List` — a Hyperlink column. Rendered when present, never written. */
  taskList: ScnLink | null;
  /** Graph's item-level `createdBy` — shown as "Raised by". */
  createdBy: Person | null;
  createdAt: Date;
  modifiedAt: Date;
}

/**
 * Everything a create needs. `scnNumber` and `year` are computed by the API;
 * `status` defaults to WIP when blank. Edits go through `ScnPatch`.
 */
export interface ScnInput {
  product: string;
  category: string;
  /** Required by the list — a blank is refused by SharePoint. */
  approvalStatus: string;
  status?: string;
  assignedTo: Person[];
  owner: Person[];
  /** Usually left to the hook, which folds the creator, assignees and owners in. */
  watchers?: Person[];
  /** Other text columns by descriptor key: description, customer, oldNumber, sapNumber, partDescription, … */
  values: Record<string, string>;
}

/**
 * A field-level edit, keyed by descriptor key: a string for a text / choice
 * column, a string[] for a multi-choice checklist, a Date (or null) for a
 * date column. Person columns go through setScnAssigned / setScnOwner /
 * setScnWatchers, and `Task_x0020_List` is never written.
 */
export type ScnPatch = Record<string, string | string[] | Date | null>;

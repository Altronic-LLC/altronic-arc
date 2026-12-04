// =============================================================================
// API configuration — single source of truth for "where is the data coming
// from" decisions. Read from Vite env vars at build time.
// =============================================================================

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";

export const SP_SITE_ID = import.meta.env.VITE_SP_SITE_ID;
export const SP_LIST_ID = import.meta.env.VITE_SP_LIST_ID;
export const SP_PROJECTS_LIST_ID = import.meta.env.VITE_SP_PROJECTS_LIST_ID;
/** "Test Results" list on the same Altronic Engineering site. */
export const SP_TEST_RESULTS_LIST_ID = import.meta.env.VITE_SP_TEST_RESULTS_LIST_ID;

/** Panel QC issue and defect reference lists on ALTRONICPANELTEAM. */
export const SP_PANEL_QC_ISSUES_LIST_ID =
  import.meta.env.VITE_SP_PANEL_QC_ISSUES_LIST_ID || "46baeac6-4d56-413c-b7f2-d63ba67e4ed1";
export const SP_PANEL_QC_DEFECTS_LIST_ID =
  import.meta.env.VITE_SP_PANEL_QC_DEFECTS_LIST_ID || "862f2dc7-518e-432f-aeee-58386de4bf05";

/**
 * The exact Windows printer name (as installed/shared on the machine
 * running QZ Tray — see api/qzPrint.ts) that Panel QC's 3×2 label should
 * print directly to, bypassing the browser's print dialog. Left UNSET by
 * default: the feature ships dark until someone actually installs QZ Tray
 * and a real printer name is configured, the same lockout-safety shape as
 * every other "off until configured" flag in this app (EIR_ROLES_ENFORCED,
 * etc.) — an unset value just means "always fall back to window.print()",
 * never "the print button silently does nothing."
 */
export const PANEL_QC_LABEL_PRINTER_NAME: string | undefined =
  import.meta.env.VITE_PANEL_QC_LABEL_PRINTER_NAME || undefined;

/**
 * QZ Tray signing — the public certificate and its matching PKCS8 private
 * key (see api/qzPrint.ts's `configureQzSecurity`). Both unset (the default)
 * means every request goes out unsigned, exactly as the feature shipped
 * before signing existed: QZ Tray shows its own native "Allow this site to
 * print?" prompt once per machine instead of trusting this cert silently.
 * Signing is what lets IT pre-trust this cert across every machine at once
 * (a deployed override file) rather than someone clicking Allow locally.
 *
 * The private key WILL end up in the public bundle — ARC has no backend to
 * keep it off the client, and that trade-off (an embedded key, scoped to a
 * self-signed cert only machines Cooper has explicitly configured to trust
 * would ever act on) was the explicit choice made over standing up a signing
 * endpoint. See CLAUDE.md's QZ Tray section before changing this.
 */
export const QZ_CERTIFICATE: string | undefined = import.meta.env.VITE_QZ_CERTIFICATE || undefined;
export const QZ_PRIVATE_KEY: string | undefined = import.meta.env.VITE_QZ_PRIVATE_KEY || undefined;

/** "Engineering Information Request" (EIR) list on the same site. */
export const SP_EIRS_LIST_ID = import.meta.env.VITE_SP_EIRS_LIST_ID;

/**
 * Admins list — single-column ("Email" Title-field) SharePoint list that
 * controls who sees admin UI in this app. Optional; if unset, falls back
 * to a small hardcoded set in `useIsAdmin`.
 */
export const SP_ADMINS_LIST_ID = import.meta.env.VITE_SP_ADMINS_LIST_ID;

/**
 * EIR Roles list — one row per user (Title = email) with a `Roles` text
 * column (CSV of "engineer" / "supply chain"). Controls which EIR fields a
 * user may edit. Managed at /admin/eir-roles by admins.
 *
 * **The list exists**: `e85aeb77-9dbf-4962-ade2-08cb977a5b79` on the
 * Engineering site, confirmed live 2026-08-24.
 *
 * It is deliberately NOT a default here, unlike most list ids in this file.
 * Setting it switches EIR field gating ON (see EIR_ROLES_ENFORCED below), and
 * every engineer not yet on the list would lose fields they can edit today.
 * Populate the list first, then set the env var — the switch-on is a decision,
 * not a piece of configuration tidying.
 */
export const SP_EIR_ROLES_LIST_ID = import.meta.env.VITE_SP_EIR_ROLES_LIST_ID;

/**
 * Whether EIR field-level role gating is active. Off in real mode until the
 * EIR Roles list is configured, so nobody is locked out of editing the gated
 * fields before an admin has set the list up and added people. Always on in
 * mock mode so the feature is demoable.
 */
export const EIR_ROLES_ENFORCED = USE_MOCK || !!SP_EIR_ROLES_LIST_ID;

/**
 * Quick Links list — admin-managed external-link buttons shown above each
 * Dashboard department's cards. One shared list (Title = label, `Url` text,
 * `Department` choice matching `DASHBOARD_DEPARTMENTS`, `SortOrder` number),
 * on the Engineering site like Admins and EIR Roles. No default id: the list
 * doesn't exist yet, and (like Admins) the feature simply shows nothing —
 * not an error — until this is set. Managed at /admin/quick-links.
 */
export const SP_QUICK_LINKS_LIST_ID = import.meta.env.VITE_SP_QUICK_LINKS_LIST_ID;

/**
 * SharePoint site web URL — used to call the SP REST API (specifically for
 * list-item attachments, which Graph v1.0 doesn't surface cleanly).
 * Example: https://coopermachineryservices.sharepoint.com/sites/Altronic_Engineering
 * If unset, attachment features degrade gracefully.
 */
export const SP_SITE_URL = import.meta.env.VITE_SP_SITE_URL as string | undefined;

/**
 * Email address of the shared mailbox @-mention notifications send FROM.
 * Each user who can post comments needs BOTH Send-As and FullAccess on this
 * mailbox in Exchange — Send-As alone did NOT work, despite being what the
 * Graph docs imply is sufficient. See BACKLOG.md's onboarding item for the
 * exact PowerShell. Leave blank to disable email notifications — they fall
 * back to console.log entries instead.
 */
export const SHARED_MAILBOX = import.meta.env.VITE_SHARED_MAILBOX as string | undefined;

/**
 * Who receives "Report issue" reports — a recipient list in the same format
 * as the alert lists below: `"Ray White <ray.white@x.com>, tim@x.com"`,
 * comma-separated, names optional. Falls back to Ray if unset so the button
 * still works on day one even before the env var is wired up.
 *
 * `||`, never `??`, on every env default in this file: deploy.yml passes a
 * repo variable nobody has set as an EMPTY STRING, not undefined, and `??`
 * keeps it. That shipped a Report issue button that mailed nobody (Graph:
 * "Recipient 'App Manager' is not resolved"), 2026-10-22.
 */
export const APP_MANAGER_EMAIL =
  (import.meta.env.VITE_APP_MANAGER_EMAIL as string | undefined) ||
  "ray.white@altronic-llc.com";

// =============================================================================
// SharePoint site registry — ARC is going multi-site (one site per team).
//
// Each value is a Graph site ID: "host,siteCollectionId,webId". `Sites.Selected`
// is granted per SITE COLLECTION by an admin; a subsite shares its parent
// collection's grant. Order Entry is a SUBSITE of the Sales Team collection
// (same middle GUID) — one grant on ALTRONICSALESTEAM covers both.
//
// Values come from env vars when set (repo Action variables), otherwise the
// documented defaults below (discovered via Graph; stable, not secret). New
// cross-site api/<list>.ts modules should reference SITES.<name> instead of the
// single SP_SITE_ID so their Graph paths hit the right site.
// =============================================================================
export const SITES = {
  engineering:
    import.meta.env.VITE_SP_ENGINEERING_SITE_ID ||
    SP_SITE_ID ||
    "coopermachineryservices.sharepoint.com,ddb5fc80-ea51-4d56-b008-ce6a82af49b0,aa6b9467-3f57-4213-bbd4-60b94403421a",
  panelTeam:
    import.meta.env.VITE_SP_PANELTEAM_SITE_ID ||
    "coopermachineryservices.sharepoint.com,fdf31131-2076-4618-923b-a1856e6b0f2a,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb",
  salesTeam:
    import.meta.env.VITE_SP_SALESTEAM_SITE_ID ||
    "coopermachineryservices.sharepoint.com,dd86bf69-a010-481a-9920-78b079c5ec1e,aa6b9467-3f57-4213-bbd4-60b94403421a",
  salesOrderEntry:
    import.meta.env.VITE_SP_SALES_ORDERENTRY_SITE_ID ||
    "coopermachineryservices.sharepoint.com,dd86bf69-a010-481a-9920-78b079c5ec1e,583688a6-3238-4f79-aed5-8e2d8ce38c41",
  // ALTRONICSALESTEAM/SCN — a second SUBSITE of the Sales Team collection
  // (same middle GUID as salesTeam and salesOrderEntry), so it shares that
  // grant too. Discovered live 2026-10-07; home of the SCN Dashboard list.
  scn:
    import.meta.env.VITE_SP_SCN_SITE_ID ||
    "coopermachineryservices.sharepoint.com,dd86bf69-a010-481a-9920-78b079c5ec1e,ca3d027d-afcb-44e9-9d1b-f5cf4b025e80",
  // ALTRONICSALESTEAM/AltronicDocumentation — a third SUBSITE of the Sales
  // Team collection (same middle GUID), sharing that grant. Discovered live
  // 2026-10-12; its Documents library holds Sales Documentation (BusinessIT#24).
  salesDocumentation:
    import.meta.env.VITE_SP_SALES_DOCUMENTATION_SITE_ID ||
    "coopermachineryservices.sharepoint.com,dd86bf69-a010-481a-9920-78b079c5ec1e,0a686f85-1497-4ed7-8c6c-3114ba3c2a65",
  pmo:
    import.meta.env.VITE_SP_PMO_SITE_ID ||
    "coopermachineryservices.sharepoint.com,915a6183-2b71-4dfd-a8b9-181126dfbe78,3eb6cb9c-6535-4c69-a8d7-e90b2f90a9eb",
  // AltronicPC-ARCConnection ("Altronic P&C-ARC Connection") — Human
  // Resources. Its OWN site collection, granted separately (2026-11-20). A
  // QUIET site (QUIET_SITES in appAccess.ts): most people can't read it and
  // HR is hidden from them, so a refusal here is never shown or probed.
  hr:
    import.meta.env.VITE_SP_HR_SITE_ID ||
    "coopermachineryservices.sharepoint.com,eecf6524-72e1-449b-b464-5db3f479cf1d,b9f93aea-3484-458f-b206-66d0e233344d",
} as const;

// =============================================================================
// Operations department — all three lists live on the PMO site (SITES.pmo).
// IDs discovered live via Graph on 2026-07-15; env-overridable, same pattern
// as SITES above.
// =============================================================================

/** "Operations Task List" on the PMO site. */
export const SP_OPERATIONS_TASKS_LIST_ID =
  import.meta.env.VITE_SP_OPERATIONS_TASKS_LIST_ID ||
  "298ac5c5-6c53-4262-95e7-e1cfca06978b";

/** "Operations Projects" — this department's own parent-project reference list. */
export const SP_OPERATIONS_PROJECTS_LIST_ID =
  import.meta.env.VITE_SP_OPERATIONS_PROJECTS_LIST_ID ||
  "6734ddec-95e0-4cc7-93af-7fd20bf7ac22";

/** "Altronic Equipment List" — read-only reference for the task form's Equipment picker. */
export const SP_ALTRONIC_EQUIPMENT_LIST_ID =
  import.meta.env.VITE_SP_ALTRONIC_EQUIPMENT_LIST_ID ||
  "6f2fb6e1-3b41-40de-b78b-2c43c3c3d068";

// -----------------------------------------------------------------------------
// CMMS (maintenance) — two more lists on the PMO site, alongside the Operations
// Task List and the Altronic Equipment List those two already point at. IDs
// discovered live 2026-08-27 (see scripts/altronic-maintenance-tasks-schema.json
// and scripts/scheduled-maintenance-schema.json).
//
// Both are env-overridable with the documented default, the same shape as
// SP_OPERATIONS_TASKS_LIST_ID above — these lists exist and are empty, so a
// default can't lock anyone out of anything the way EIR Roles' would.
// -----------------------------------------------------------------------------

/** "Altronic Maintenance Tasks" — the work orders. */
export const SP_MAINTENANCE_TASKS_LIST_ID =
  import.meta.env.VITE_SP_MAINTENANCE_TASKS_LIST_ID ||
  "ff9d837f-227f-4a9b-b534-5fc722ff8c3b";

/** "Scheduled Maintenance" — the PM schedules work orders are raised from. */
export const SP_SCHEDULED_MAINTENANCE_LIST_ID =
  import.meta.env.VITE_SP_SCHEDULED_MAINTENANCE_LIST_ID ||
  "9179e16d-5cc8-41bd-b085-eccd39293f98";

/**
 * "Maintenance Departments" and "Maintenance Locations" — the two admin-managed
 * reference lists behind the `DepartmentRef` / `LocationRef` single lookups on
 * the Equipment List, Maintenance Tasks and Scheduled Maintenance.
 *
 * **They replaced CHOICE columns, and that is the whole point.** A choice
 * column's allowed values live in the column DEFINITION, so adding a
 * department means PATCHing the column — which needs site-manage rights. ARC
 * holds `Sites.Selected`: item read/write only. With a lookup, adding a
 * department is adding a LIST ITEM, which ARC can already do — so the shop can
 * maintain its own departments and locations from /admin rather than raising a
 * ticket. Same pattern as Operations Projects, Panel Projects and the three
 * Teradyne reference lists.
 *
 * Documented defaults, like the two list ids above and unlike
 * SP_MAINTENANCE_ROLES_LIST_ID below: these are plain reference lists that
 * gate nothing. A default here can't lock anyone out of anything — the worst
 * it can do is point a picker at the wrong list, which is visible immediately.
 *
 * Each list has `Title` (the value), `Active` (boolean) and `Note`
 * (multi-line). Discovered live 2026-08-28: 9 departments, 64 locations.
 */
export const SP_MAINTENANCE_DEPARTMENTS_LIST_ID =
  import.meta.env.VITE_SP_MAINTENANCE_DEPARTMENTS_LIST_ID ||
  "3c203f31-4c07-44fd-8108-7208bb2644bc";

export const SP_MAINTENANCE_LOCATIONS_LIST_ID =
  import.meta.env.VITE_SP_MAINTENANCE_LOCATIONS_LIST_ID ||
  "77f7c05f-acdc-46ff-bc5f-f73c48fc81e3";

/**
 * Maintenance Roles list — one row per user (Title = email) with a `Roles`
 * column carrying the level tags ("tech" / "admin"). Created by
 * scripts/create-maintenance-roles-list.ps1 on the PMO site, managed at
 * /admin/maintenance-roles by ARC admins.
 *
 * `Roles` is a CHOICE column, and whether it is single- or multi-value is not
 * confirmed — api/maintenanceRoles.ts reads and writes every shape it could
 * be rather than depending on one. See the note at the top of that file.
 *
 * **Deliberately NO default**, unlike the two list ids above — the same
 * reasoning as SP_EIR_ROLES_LIST_ID. Setting it switches CMMS role gating ON
 * (see MAINTENANCE_ROLES_ENFORCED below), and every tech not yet on the list
 * would lose the ability to close out a work order they can close today.
 * Populate the list first, then set the env var: the switch-on is a decision,
 * not a piece of configuration tidying.
 */
export const SP_MAINTENANCE_ROLES_LIST_ID = import.meta.env.VITE_SP_MAINTENANCE_ROLES_LIST_ID;

/**
 * Whether CMMS role gating is active.
 *
 * Same lockout-safety shape as EIR_ROLES_ENFORCED and
 * OPEN_ORDERS_ROLES_ENFORCED: OFF in real mode until the Maintenance Roles
 * list is configured, so an unconfigured list means "everyone keeps what they
 * can do today" and never "nobody can do anything". Always on in mock mode so
 * the gating is demoable.
 */
export const MAINTENANCE_ROLES_ENFORCED = USE_MOCK || !!SP_MAINTENANCE_ROLES_LIST_ID;

/**
 * PMO site's classic SharePoint REST root — needed for Operations task
 * attachments (SP REST, not Graph; see src/api/attachments.ts). Same tenant
 * as SP_SITE_URL, so the same acquired token covers both — only the path
 * differs.
 */
/**
 * Sales Team site's classic SharePoint REST root — needed for Visit Report
 * attachments (SP REST, not Graph; see src/api/attachments.ts). Same tenant as
 * SP_SITE_URL, so the same acquired token covers both — only the path differs.
 */
export const SP_SALESTEAM_SITE_URL =
  (import.meta.env.VITE_SP_SALESTEAM_SITE_URL as string | undefined) ||
  "https://coopermachineryservices.sharepoint.com/sites/ALTRONICSALESTEAM";

export const SP_PMO_SITE_URL =
  (import.meta.env.VITE_SP_PMO_SITE_URL as string | undefined) ||
  "https://coopermachineryservices.sharepoint.com/sites/Altronic_PMO";

// =============================================================================
// Drawing File Logs — FOUR drawing registers on the Engineering site, shown
// together under one screen. IDs discovered live 2026-07-29.
//
// A log with no configured id doesn't appear as a tab at all, so this stays
// tolerant of a list we can't resolve.
// =============================================================================

/**
 * "CAD Drawings" — 1,000+ rows. Its columns haven't been captured yet (only its
 * identity), so `api/drawingLogs.ts` deliberately fetches all fields for this one
 * rather than naming columns that might not exist. See the note there.
 */
export const SP_CAD_DRAWINGS_LIST_ID =
  import.meta.env.VITE_SP_CAD_DRAWINGS_LIST_ID ||
  "d1f818e9-a547-4277-a233-a9a790b79762";

/** "CCC Drawings" — 105 rows, with the 16-slot change log. */
export const SP_CCC_DRAWINGS_LIST_ID =
  import.meta.env.VITE_SP_CCC_DRAWINGS_LIST_ID ||
  "0ac690f8-1374-4df1-8057-35eb4220e54b";

/** "CEC Drawings" — 263 rows, same shape as CCC. */
export const SP_CEC_DRAWINGS_LIST_ID =
  import.meta.env.VITE_SP_CEC_DRAWINGS_LIST_ID ||
  "5d2d478a-ae19-47a9-8836-453001b756dc";

/** "Engineering Sketches" — 1,000+ rows, its own columns and NO change log. */
export const SP_ENGINEERING_SKETCHES_LIST_ID =
  import.meta.env.VITE_SP_ENGINEERING_SKETCHES_LIST_ID ||
  "dc9c015c-5284-43b4-ab90-40d73d515896";

/**
 * "CSA Listings" — Engineering's CSA product-certification register on the
 * Engineering site. `Title` is repurposed as the File Number; `CSA_ID` is a
 * legacy id from the original data. Attachments are enabled on the list (the
 * certificate PDFs). Schema discovered live 2026-07-29.
 */
export const SP_CSA_LISTINGS_LIST_ID =
  import.meta.env.VITE_SP_CSA_LISTINGS_LIST_ID ||
  "758defd2-693c-4324-9e0b-dd2a12c341fa";

/**
 * "Altronic Part List" — every Altronic part number EXCEPT the HCO components
 * (601/611/701/711/712/722), ~14,000 rows. Created and loaded 2026-09-28 by
 * `scripts/create-altronic-parts-lists.ps1` / `load-altronic-parts-lists.ps1`
 * from the 175 legacy per-prefix lists. `Title` is the Altronic Part #. A
 * default is safe: this list gates nothing, so the worst an unset override
 * can do is point at the live list.
 */
export const SP_ALTRONIC_PART_LIST_ID =
  import.meta.env.VITE_SP_ALTRONIC_PART_LIST_ID ||
  "b054a89a-1428-4a1f-82c5-461c41ae7b0e";

/**
 * "Altronic Component List" — the HCO electronic components, ~3,900 rows:
 * 601/611 Through Hole, 701/711/712 Surface Mount, 722 Controlled Parts (its
 * Category is stored "SIL"). Same origin and
 * the same `Title` = Altronic Part # rule as the Part List above.
 */
export const SP_ALTRONIC_COMPONENT_LIST_ID =
  import.meta.env.VITE_SP_ALTRONIC_COMPONENT_LIST_ID ||
  "c48dc016-1f49-4595-809c-9239fb2baeb3";

/**
 * "Parts Roles" — who may add, edit and approve parts (Tim, 2026-09-28).
 * Title = email, Roles = a CSV of editor / hco editor / reviewing engineer /
 * sap admin. Created by `scripts/create-altronic-parts-lists.ps1`; managed at
 * /admin/parts-roles.
 *
 * UNSET MEANS READ-ONLY. The opposite of EIR Roles, deliberately: nobody could
 * edit parts in ARC before this list existed, so leaving it unset takes
 * nothing away from anyone — while falling OPEN would hand every signed-in
 * user the write side of a 14,000-part register.
 *
 * The documented default (created 2026-09-28, Tim) is safe for the same
 * reason, and is why this one HAS a default where EIR Roles doesn't: pointing
 * at the list admits only the people on it. Set the env var only to override.
 */
export const SP_PARTS_ROLES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PARTS_ROLES_LIST_ID || "f783e1e3-f81f-4b18-99c3-c69ac96228f6";

/** Is the Parts List write side switched on? Mock mode always is, for demos. */
export const PARTS_ROLES_CONFIGURED = USE_MOCK || !!SP_PARTS_ROLES_LIST_ID;

/**
 * "Component Description Options" — the Description / Type dropdowns a new
 * component is described with, plus the control categories offered on the 722/723
 * list (Tim, 2026-09-28/29). Kind (Description | SIL Category), Title = the
 * option, Types = one per line, SortOrder. Created and seeded by
 * `scripts/create-altronic-parts-lists.ps1`; managed at
 * /engineering/parts/descriptions by the SAP admin and reviewing engineers.
 *
 * Created and seeded 2026-09-29 (Tim). The default is safe: this list gates
 * nothing, and the worst a wrong id can do is fall back to the plain
 * Description box — which is also what an unset id does.
 */
export const SP_COMPONENT_DESCRIPTION_OPTIONS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_COMPONENT_DESCRIPTION_OPTIONS_LIST_ID || "2a5c1ee1-558c-41ad-983a-96c97a29221b";

/** Are the description dropdowns switched on? Mock mode always is. */
export const COMPONENT_DESCRIPTION_OPTIONS_CONFIGURED = USE_MOCK || !!SP_COMPONENT_DESCRIPTION_OPTIONS_LIST_ID;

/**
 * "Where am I?" — Engineering's out-of-office / where-the-team-is calendar on
 * the Engineering site. Two columns that matter: `Title` (free text, e.g.
 * "Sarah - half day vacation") and `Date` (date-only, required). No end date,
 * so a week away is one row per day.
 *
 * Its date-only values are stored at 06:00Z — local midnight in US Central,
 * where this site's regional setting sits. Two other ARC lists store theirs at
 * 22:00Z and 23:00Z; `parseSpDateOnly`'s midday pivot reads all three as the
 * day the SharePoint view shows.
 *
 * Schema discovered live 2026-08-19 — scripts/where-am-i-schema.json.
 */
export const SP_WHERE_AM_I_LIST_ID =
  import.meta.env.VITE_SP_WHERE_AM_I_LIST_ID ||
  "9483c2c9-8af4-42cb-9e15-a170c8cac225";

/**
 * "Gray Market Request" — a part bought outside normal distribution, tracked
 * from request through purchasing, engineering test, inspection and production
 * sign-off. A **Supply Chain** feature (Ray, 2026-08-19), even though the list
 * lives on the **PMO site** (SITES.pmo) rather than a Supply Chain one — that's
 * where it has always been, and the PMO grant already covers it.
 *
 * `Title` is the SAP P/N, `LogNo_x002e_Raw` carries the
 * GMR_YYYY-### number the app generates, and the list already has the
 * `Communication` and `Watchers` columns the standard comment thread needs.
 * Schema discovered live 2026-08-19 — scripts/gray-market-request-schema.json.
 */
export const SP_GRAY_MARKET_LIST_ID =
  import.meta.env.VITE_SP_GRAY_MARKET_LIST_ID ||
  "bf5e3786-d2c1-4e8d-8bd1-c8d5bab9c85b";

/**
 * "MRB Data" — the Material Review Board register. Nonconforming material:
 * the part, the quantity, why it was rejected, who caused it and what was
 * decided to do with it. A **Supply Chain** feature on the **PMO site**,
 * the same arrangement as Gray Market Requests above.
 *
 * **2,960 rows, of which only 97 are live.** `field_12` ("Data Format")
 * splits them: `Legacy` rows are retained history imported from the old
 * Excel workbooks and are not work items; `Current` rows are the register
 * people actually use. Verified clean — 0 of the 97 Current rows carry a
 * value in any `(Legacy)` column.
 *
 * Every workflow column is called `field_N`; `lib/mrbFields.ts` is the only
 * place that translation lives. `Title` is the SAP Number, and `LinkTitle`
 * is a READ-ONLY column carrying the display name "SAP Number" — writing it
 * is the 403 that broke every Panel QC create.
 *
 * Under SharePoint's 5,000-item threshold, so the list is fetched whole and
 * filtered in the browser. It grows ~250 rows a year, giving roughly eight
 * years of headroom before that needs revisiting.
 *
 * Schema discovered live 2026-09-21 — scripts/mrb-data-schema.json.
 */
export const SP_MRB_LIST_ID =
  import.meta.env.VITE_SP_MRB_LIST_ID || "1ca33f70-c98f-4481-b518-4b15fc8fbfff";

/**
 * Who is emailed when a NEW gray market request is raised (Ray, 2026-08-23).
 *
 * Nobody watches the list itself, so a request used to sit until someone
 * opened ARC and noticed it. These are the people who pick one up, and they
 * are notified on every create — this is an intake queue, not a watch list, so
 * there is no way to opt out short of changing this setting.
 *
 * Format matches the EIR triage lists: comma-separated `Name <email>` or a
 * bare address, parsed by parseRecipientList. The actor is left off their own
 * request unless that would leave nobody.
 *
 * **The addresses below follow the tenant's firstname.lastname convention and
 * should be verified against the directory.** Ray named "katie.fleming",
 * "Alexandra.Russell@altronic-llc.com" and "glenn.terry"; the two bare names
 * are expanded to that convention here. A wrong address fails visibly (a
 * failed send is reported) but it fails as that person's silence.
 */
/**
 * Open Orders Report Customers — the managed list of who gets an individual
 * workbook each week (Ray, 2026-08-24).
 *
 * `Title` is the sold-to account number and `CustomerName` is the
 * CUSTOMER-FACING name. That second column is not a nicety: SAP truncates
 * Customer Name at 30 characters ("Wabtec Transportation Systems,",
 * "INNIO Waukesha Canada Corporat"), and the workbook a customer receives is
 * named after this list, not after a truncation.
 *
 * Lives on SITES.salesTeam. Create it with
 * scripts/create-open-orders-lists.ps1, then set this env var.
 */
export const SP_OPEN_ORDERS_CUSTOMERS_LIST_ID =
  import.meta.env.VITE_SP_OPEN_ORDERS_CUSTOMERS_LIST_ID;

/**
 * Open Orders Roles list — the same shape as EIR Roles ("treat like the eir
 * permissions", Ray, 2026-08-24): one row per user, `Title` = email, plus a
 * `Roles` text column holding a lowercase CSV of role tags.
 *
 * One tag today: `report manager` — may edit the customer list and run the
 * weekly generation. Everyone else signed in can read the reports and
 * download them, which is what most of Sales needs.
 *
 * Point this at the EIR Roles list instead if you would rather run one roles
 * list for the whole company; the shape is identical and the tag namespace is
 * separate.
 */
export const SP_OPEN_ORDERS_ROLES_LIST_ID =
  import.meta.env.VITE_SP_OPEN_ORDERS_ROLES_LIST_ID;

/**
 * Whether Open Orders role gating is active.
 *
 * Same lockout-safety shape as EIR_ROLES_ENFORCED: OFF in real mode until the
 * roles list is configured, so the first person to open the tool isn't told
 * they lack a role that nobody can grant yet. Always on in mock mode so the
 * gating is demoable.
 */
export const OPEN_ORDERS_ROLES_ENFORCED = USE_MOCK || !!SP_OPEN_ORDERS_ROLES_LIST_ID;

export const GRAY_MARKET_NEW_REQUEST_ALERTS =
  import.meta.env.VITE_GRAY_MARKET_NEW_REQUEST_ALERTS ||
  "Katie Fleming <katie.fleming@altronic-llc.com>, " +
  "Alexandra Russell <Alexandra.Russell@altronic-llc.com>, " +
  "Glenn Terry <glenn.terry@altronic-llc.com>";

/**
 * Gray Market field-change alert — told when Testing Required, or anything on
 * the Engineering or Production cards, changes on a request (Katie Fleming via
 * BusinessIT#20, 2026-10-06: "at minimum, Alex needs notified"). The request's
 * watchers are told too; see buildGrayMarketFieldChangeEmails.
 *
 * Its OWN variable, not a reuse of GRAY_MARKET_NEW_REQUEST_ALERTS: that is the
 * intake queue, and re-pointing it must not re-point who hears about changes.
 */
export const GRAY_MARKET_CHANGE_ALERTS =
  import.meta.env.VITE_GRAY_MARKET_CHANGE_ALERTS ||
  "Alexandra Russell <Alexandra.Russell@altronic-llc.com>";

/**
 * FAIT intake alert — who picks up a newly-raised First Article Inspection
 * Test (Ray, 2026-08-26). Same shape as GRAY_MARKET_NEW_REQUEST_ALERTS: an
 * intake queue, not the FAIT's Watchers column, so being on this list doesn't
 * subscribe anyone to later comments or status changes.
 *
 * Format is the usual comma-separated `Name <email>` or bare address, parsed
 * by parseRecipientList. **Verify these against the directory** — a wrong
 * address fails as that person's silence, not an error.
 */
export const FAIT_NEW_ALERTS =
  import.meta.env.VITE_FAIT_NEW_ALERTS ||
  "Jerrod Waldron <Jerrod.Waldron@altronic-llc.com>, " +
  "Alexandra Russell <Alexandra.Russell@altronic-llc.com>, " +
  "Katie Fleming <katie.fleming@altronic-llc.com>";

/**
 * FAIT **SQE reviewers** — who is asked to sign a FAIT off at the SQE stage,
 * and the fallback when a later stage has nobody to ask (Ray, 2026-08-28).
 *
 * There is deliberately no SQE person column on the list: SQE is whoever is
 * managing these requests after they're created — typically Jerrod Waldron —
 * and `SQEINITIALS` is only a text record of who signed, not an assignment.
 * So it's a configured list, the same shape as the EIR triage queues.
 *
 * Deliberately its OWN variable rather than reusing FAIT_NEW_ALERTS, even
 * though the two overlap today: that list is the intake queue for a newly
 * raised FAIT, and re-pointing it must not silently re-point who gets asked
 * to sign. Same reasoning as EIR_RESPONSE_ACCEPTED_ALERTS being separate from
 * EIR_TRIAGE_PROJECT_REVIEWERS.
 *
 * Format is the usual comma-separated `Name <email>` or bare address, parsed
 * by parseRecipientList. **Verify against the directory** (Admin →
 * Notification recipients) — a wrong address fails as that person's silence.
 */
export const FAIT_SQE_REVIEWERS =
  import.meta.env.VITE_FAIT_SQE_REVIEWERS ||
  "Jerrod Waldron <Jerrod.Waldron@altronic-llc.com>";

/**
 * Build Request production hand-off alerts (Ray, 2026-09-29) — three queues,
 * each its OWN variable so re-pointing one can never re-point another. Same
 * `Name <email>` format, parsed by parseRecipientList; verify at Admin →
 * Notification recipients. See lib/buildRequestAlerts.ts for who else is told.
 *
 * - PRODUCTION_ALERTS: told when a build request goes Ready for Production.
 * - COMPLETE_REVIEWERS: asked to review and set Complete once it is
 *   Production Complete.
 * - FINAL_ALERTS: told when it is finally set Complete.
 */
export const BUILD_REQUEST_PRODUCTION_ALERTS =
  import.meta.env.VITE_BUILD_REQUEST_PRODUCTION_ALERTS ||
  "Amanda Hoagland <Amanda.Hoagland@altronic-llc.com>, Sheila Horn <Sheila.Horn@altronic-llc.com>";

export const BUILD_REQUEST_COMPLETE_REVIEWERS =
  import.meta.env.VITE_BUILD_REQUEST_COMPLETE_REVIEWERS ||
  "Sheila Horn <Sheila.Horn@altronic-llc.com>";

export const BUILD_REQUEST_FINAL_ALERTS =
  import.meta.env.VITE_BUILD_REQUEST_FINAL_ALERTS ||
  "Amanda Hoagland <Amanda.Hoagland@altronic-llc.com>";

/**
 * "Visit Reports" — Customer Service / Sales' record of customer visits, on
 * the ALTRONICSALESTEAM site (SITES.salesTeam). `Title` is repurposed as the
 * Customer Name, City/State are `City0`/`State0`, and Month/Year/Day/Cal Title
 * are calculated off Visit Date (never written). Attachments are enabled.
 * Schema discovered live 2026-08-18 — scripts/visit-reports-schema.json.
 */
export const SP_VISIT_REPORTS_LIST_ID =
  import.meta.env.VITE_SP_VISIT_REPORTS_LIST_ID ||
  "7cc4db39-6612-4c2d-b1b2-1af34d0564e7";

/**
 * "FAIT" — First Article Inspection Tests. A **Supply Chain** feature (Ray,
 * 2026-08-20), though the list lives on the **Engineering** site rather than
 * PMO — worth knowing, because that's where we looked first and it isn't
 * there.
 *
 * Fifty-one workflow columns spanning quality inspection and three sign-offs
 * (SQE, Engineering, KAM). `Communication` and `Watchers` were added to the
 * list for ARC on 2026-08-20; `Project Reference` and attachments already
 * existed. Schema captured 2026-08-20 — scripts/fait-schema.json.
 */
export const SP_FAIT_LIST_ID =
  import.meta.env.VITE_SP_FAIT_LIST_ID ||
  "d655b5d6-ee28-45c4-85ab-128198569508";

/**
 * QCFRM-012 — CPU-95 Ignition Module Electrical Test and Inspection, the
 * first "QC Forms" module. The SharePoint list is "QCFRM-012 CPU-95 Test
 * Sheets" on Altronic_PMO (`SITES.pmo`), created 2026-10-21. It replaced the
 * "CPU-95" list on the Engineering site (4843afdc-…), which is kept as an
 * archive and no longer read. Any signed-in user can create/edit; no delete
 * (each row is a signed, dated test record).
 */
export const SP_QC_CPU95_LIST_ID =
  import.meta.env.VITE_SP_QC_CPU95_LIST_ID ||
  "01d4cb25-a642-4652-b3db-0370f9a04b98";

/**
 * GET-1 — GE Transportation Log Sheet (Quality Control Inspection), the QC
 * Forms Phase 1 pilot. "GET-1 GE Transportation Log Sheets" on Altronic_PMO,
 * built by `scripts/create-qc-form-list.ps1 -Columns qc-get1-columns.json`.
 * No default: the list doesn't exist until that script runs, and until this
 * is set the GET-1 screen says the variable isn't set.
 */
export const SP_QC_GET1_LIST_ID = import.meta.env.VITE_SP_QC_GET1_LIST_ID || "";

/**
 * QCFRM-035 — Series X Controller GE Transportation Log Sheet, the second GE
 * log sheet in QC Forms Phase 1. "QCFRM-035 Series X Controller Log Sheets" on
 * Altronic_PMO, built by
 * `scripts/create-qc-form-list.ps1 -Columns qc-series-x-columns.json`. No
 * default, the GET-1 arrangement: until this is set the Series X screen says
 * the variable isn't set.
 */
export const SP_QC_SERIES_X_LIST_ID = import.meta.env.VITE_SP_QC_SERIES_X_LIST_ID || "";

/**
 * "ECN NEW" — Engineering Change Notices, on the Engineering site.
 *
 * The list came out of a migration and its columns are named `field_2` …
 * `field_12`: NOTHING in the internal name says what the column holds. The
 * translation lives in `src/lib/ecnFields.ts` and is the only place that
 * mapping exists — guessing a name here is guaranteed to write nowhere.
 *
 * `Title` is the part / assembly the change is against, `field_2` is the Log#
 * (`YY####`, with an `R#` suffix on a revision), and the `Communication`
 * column the standard comment thread needs already exists. There is **no
 * Watchers column and no requester column** — the submitter is Graph's
 * `createdBy`, which is why ECN comments notify differently from every other
 * ARC entity (see the note in src/hooks/useEcns.ts).
 *
 * 1,813 rows at the time of wiring. Schema discovered live 2026-08-19 —
 * scripts/ecn-new-schema.json.
 */
/**
 * EIR triage recipients — who gets chased when a new EIR isn't owned yet.
 *
 * A raised EIR needs a project reference and then an engineer, and both used
 * to be chased by someone noticing (Ray, 2026-08-20). These two lists drive
 * the chain:
 *
 *   no project reference  →  VITE_EIR_TRIAGE_PROJECT_REVIEWERS
 *   project set, no engineer  →  VITE_EIR_TRIAGE_ASSIGNERS
 *
 * Format is a comma-separated list, either `Name <email>` or a bare address:
 *
 *   VITE_EIR_TRIAGE_ASSIGNERS="Glenn Terry <glenn.terry@altronic-llc.com>, brandon.mirto@altronic-llc.com"
 *
 * Ray is on both lists to watch the chain working (Ray, 2026-08-20). Note the
 * consequence: he raises a lot of EIRs while testing, and the actor is left
 * off their own chase email — so an EIR he raises himself won't email him,
 * only the others on that list.
 *
 * The defaults below follow the tenant's firstname.lastname convention.
 * **Verify them against the directory before relying on them** — a wrong
 * address fails visibly (the send is reported), but it fails to the wrong
 * person's absence rather than an error.
 */
export const EIR_TRIAGE_PROJECT_REVIEWERS =
  import.meta.env.VITE_EIR_TRIAGE_PROJECT_REVIEWERS ||
  "Sheila Horn <sheila.horn@altronic-llc.com>, Ray White <ray.white@altronic-llc.com>";

export const EIR_TRIAGE_ASSIGNERS =
  import.meta.env.VITE_EIR_TRIAGE_ASSIGNERS ||
  "Glenn Terry <glenn.terry@altronic-llc.com>, " +
  "Brandon Mirto <brandon.mirto@altronic-llc.com>, " +
  "Ray White <ray.white@altronic-llc.com>";

/**
 * Who is told when an EIR's Status becomes **"Response Accepted"**
 * (Ray, 2026-08-25).
 *
 * The email asks the first-named person to CLOSE the EIR — an accepted
 * response is the point at which somebody has to finish the job, and it was
 * being spotted by someone happening to look.
 *
 * Deliberately its OWN variable rather than reusing
 * EIR_TRIAGE_PROJECT_REVIEWERS, even though the default pair is identical
 * today: that list is the "no project reference" queue, and re-pointing it must
 * not silently re-point this.
 *
 * Format is the usual comma-separated `Name <email>` or bare address, parsed by
 * parseRecipientList. **Verify the addresses against the directory** — a wrong
 * one fails as that person's silence.
 */
export const EIR_RESPONSE_ACCEPTED_ALERTS =
  import.meta.env.VITE_EIR_RESPONSE_ACCEPTED_ALERTS ||
  "Sheila Horn <sheila.horn@altronic-llc.com>, Ray White <ray.white@altronic-llc.com>";

/**
 * Who is told when an EIR's Status becomes **"Closed"** (BusinessIT#44, Ray,
 * 2026-10-13): Glenn Terry, Brandon Mirto and Sheila Horn, who run the EIR
 * review — on top of the watchers, assigned engineer(s) and reporter, who
 * already get the generic status note.
 *
 * Its OWN variable, not a reuse of EIR_TRIAGE_ASSIGNERS (which includes Ray
 * and is the "assign an engineer" queue): re-pointing one must not silently
 * re-point the other. Same `Name <email>` format, parsed by parseRecipientList.
 */
export const EIR_CLOSED_ALERTS =
  import.meta.env.VITE_EIR_CLOSED_ALERTS ||
  "Glenn Terry <glenn.terry@altronic-llc.com>, " +
  "Brandon Mirto <brandon.mirto@altronic-llc.com>, " +
  "Sheila Horn <sheila.horn@altronic-llc.com>";

export const SP_ECNS_LIST_ID =
  import.meta.env.VITE_SP_ECNS_LIST_ID ||
  "f6917bf4-bdd1-4ff9-ba71-0a17b22b1ecc";

/**
 * ECN Checklists — the Cross-Functional ECN Checklist (Form# MFGFRM-038), one
 * row per ECN, on the Engineering site beside the ECNs list it points at.
 *
 * **No default**, deliberately: the list is created by
 * `scripts/create-ecn-checklist-list.ps1` and until its id is set the
 * checklist card reports itself "not configured yet" rather than erroring —
 * the same shape as Quick Links and ARC Feature Requests. An unset id here
 * can't take away anything anyone can do today, since nothing could edit a
 * checklist before this shipped at all.
 */
export const SP_ECN_CHECKLISTS_LIST_ID =
  import.meta.env.VITE_SP_ECN_CHECKLISTS_LIST_ID || "";

/**
 * ECN Distribution Groups (BusinessIT#57) — who receives an ECN for each role
 * on the form's DISTRIBUTION block. Engineering site, created and seeded by
 * `scripts/create-ecn-distribution.ps1`, managed by ARC admins in ARC.
 *
 * **No default**: until it is set, an ECN's distribution card says the groups
 * aren't set up and nothing is emailed. Nothing was emailed before this, so an
 * unset id takes nothing away.
 */
export const SP_ECN_DISTRIBUTION_GROUPS_LIST_ID =
  import.meta.env.VITE_SP_ECN_DISTRIBUTION_GROUPS_LIST_ID || "";

// =============================================================================
// Digital QC — EIGHTEEN lists on the Engineering site (SITES.engineering),
// one per product family. QC defect log entries are stored per-family list.
// IDs discovered live 2026-08-14; env-overridable using the pattern below.
// =============================================================================

export const SP_QC_DIG_AFM_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_AFM_LIST_ID || "9f648055-ae05-4a00-87ef-61ce9f63df74";
export const SP_QC_DIG_AFC_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_AFC_LIST_ID || "d9455d57-5666-4cdd-928e-895dd46a7ad7";
export const SP_QC_DIG_ANNUNCIATOR_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_ANNUNCIATOR_LIST_ID ||
  "e0c9306c-8534-408b-b222-48d0e1430e3c";
export const SP_QC_DIG_DE_DISPLAY_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_DE_DISPLAY_LIST_ID ||
  "b9160945-e0a4-4545-9795-616bdf0208e2";
export const SP_QC_DIG_DE_TERM_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_DE_TERM_LIST_ID || "8b940361-a82b-4de5-827e-787d1869bba0";
export const SP_QC_DIG_DRIVECOM_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_DRIVECOM_LIST_ID || "c6260e37-2173-4d65-82b3-9382a8b57646";
export const SP_QC_DIG_ENBASE_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_ENBASE_LIST_ID || "70e098de-6e14-4851-86d7-89d0dd81172e";
export const SP_QC_DIG_EPC_10X_50_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_EPC_10X_50_LIST_ID ||
  "c683a352-acef-45e5-a48c-339fa1adcb89";
export const SP_QC_DIG_EX_200_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_EX_200_LIST_ID || "afe12cfd-9033-47bd-a3b1-4fb3da8c04f2";
export const SP_QC_DIG_EXACTA_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_EXACTA_LIST_ID || "ab1b98b3-6317-4950-8ccb-0ef99990339b";
export const SP_QC_DIG_MISC_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_MISC_LIST_ID || "f2c8168a-1819-49ee-8f7f-40eacd105a99";
export const SP_QC_DIG_MORIS_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_MORIS_LIST_ID || "5727f6c4-d3dc-4903-92f2-c0883d24b578";
export const SP_QC_DIG_PMM_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_PMM_LIST_ID || "95b89df8-5c86-43a2-96d2-4ef255169141";
export const SP_QC_DIG_POWER_SUPPLY_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_POWER_SUPPLY_LIST_ID ||
  "e5c881f6-c96a-43a1-9a08-c851e51a6cd7";
export const SP_QC_DIG_PRESSURE_GAGE_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_PRESSURE_GAGE_LIST_ID ||
  "41a5e25b-003d-49f2-998c-ba55a23904aa";
export const SP_QC_DIG_PYRO_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_PYRO_LIST_ID || "146e0008-712e-416a-967b-dad90e019c7e";
export const SP_QC_DIG_SAVES_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_SAVES_LIST_ID || "fcdcb85d-9676-44ac-95c8-dea8d2e8979d";
export const SP_QC_DIG_TAC_LIST_ID =
  import.meta.env.VITE_SP_QC_DIG_TAC_LIST_ID || "404f99fb-1848-476c-a033-04204510a132";

// =============================================================================
// Coils QC — QCCoils and its two editable reference lists live on the
// Engineering site (SITES.engineering). Named defects, including `Other`, are
// numeric columns. Only `OtherFaultTable` holds JSON-selected extra faults and
// their comments.
// =============================================================================

/** "QCCoils" — coil production and defect-count quality records. */
export const SP_QC_COILS_LIST_ID =
  import.meta.env.VITE_SP_QC_COILS_LIST_ID || "efce900f-770e-4bc2-8796-6d0bc528523a";

/** "CoilPN" — the editable Coil Part Number picker source. */
export const SP_COIL_PART_NUMBERS_LIST_ID =
  import.meta.env.VITE_SP_COIL_PART_NUMBERS_LIST_ID || "6bbec3ae-e6d8-427a-9058-2000152d6d57";

/** "CoilOtherFaultList" — the editable Other-defect picker source. */
export const SP_COIL_OTHER_FAULTS_LIST_ID =
  import.meta.env.VITE_SP_COIL_OTHER_FAULTS_LIST_ID || "b5c8dae4-403c-4508-919f-5c4c7883b5f0";

// =============================================================================
// Teradyne — FOUR lists on the PMO site (SITES.pmo), part of the Operations
// department. "Teradyne Log" is the primary entity; the other three are its
// lookup/reference lists, each editable in-app from the Teradyne Log screen's
// "Manage lists" menu (no admin gate — any signed-in user, per Ray 2026-07-28).
// Site confirmed by Ray; list IDs supplied by Ray. Env-overridable, same
// pattern as the Operations lists above.
// =============================================================================

/** "Teradyne Log" — the primary log list. Every row references the three lists below. */
export const SP_TERADYNE_LOG_LIST_ID =
  import.meta.env.VITE_SP_TERADYNE_LOG_LIST_ID ||
  "1fc8d786-cbc0-4c0d-8473-b1eb7aca8f3d";

/** "Teradyne Employees" — lookup source for the log's employee field. */
export const SP_TERADYNE_EMPLOYEES_LIST_ID =
  import.meta.env.VITE_SP_TERADYNE_EMPLOYEES_LIST_ID ||
  "1d7900c4-a6a0-4a14-86f7-62024d846a7a";

/** "Teradyne Products" — lookup source for the log's product field. */
export const SP_TERADYNE_PRODUCTS_LIST_ID =
  import.meta.env.VITE_SP_TERADYNE_PRODUCTS_LIST_ID ||
  "0113f8d2-4c8b-4bba-955f-323c90a91a16";

/** "Teradyne Remarks" — lookup source for the log's remark field. */
export const SP_TERADYNE_REMARKS_LIST_ID =
  import.meta.env.VITE_SP_TERADYNE_REMARKS_LIST_ID ||
  "3d7ccd9a-e1d8-4faa-9d46-bcbf94d76e3b";

// =============================================================================
// Harness Production Log — TWO lists on the PMO site (SITES.pmo), part of the
// Harness department, replacing an Access database on a production PC.
// Created by scripts/create-harness-production-lists.ps1 and loaded by
// scripts/load-harness-production-log.ps1.
//
// NO DEFAULTS, on purpose: the lists don't exist until that script runs, and
// an unset id shows a "not set up yet" notice rather than a 404 on every load.
// Nothing gates on these, so setting them can't lock anybody out.
// =============================================================================

/** "Harness Production Log" — one row per harness build. ~22,000 rows at import. */
export const SP_HARNESS_PRODUCTION_LOG_LIST_ID =
  (import.meta.env.VITE_SP_HARNESS_PRODUCTION_LOG_LIST_ID as string | undefined) ?? "";

/** "Harness Part Numbers" — the log's PartNumber lookup source, admin-managed. */
export const SP_HARNESS_PART_NUMBERS_LIST_ID =
  (import.meta.env.VITE_SP_HARNESS_PART_NUMBERS_LIST_ID as string | undefined) ?? "";

// =============================================================================
// Crimp Height Checks (BusinessIT#55) — TWO lists on the PMO site, Harness
// department, replacing the paper Terminal Crimp Verification Chart (MFGFRM 002).
// Created by scripts/create-crimp-lists.ps1; the spec sheet is loaded by
// scripts/load-crimp-specs.ps1.
//
// NO DEFAULTS, the Harness Production Log's reasoning: the lists don't exist
// until the script runs, and an unset id shows "not set up yet". Nothing gates
// on them. `||`, never `??` — deploy.yml passes an unset repo variable as "".
// =============================================================================

/** "Crimp Specs" — one row per terminal + applicator + wire gauge. ARC admins manage it. */
export const SP_CRIMP_SPECS_LIST_ID = import.meta.env.VITE_SP_CRIMP_SPECS_LIST_ID || "";

/** "Crimp Height Checks" — one row per check of three readings. */
export const SP_CRIMP_CHECKS_LIST_ID = import.meta.env.VITE_SP_CRIMP_CHECKS_LIST_ID || "";

// =============================================================================
// Pull Tests (BusinessIT#64) — TWO lists on the PMO site, Harness department:
// pull tests off the Mark-10 WT3-200 for the machined pins crimp height can't
// judge. Created by scripts/create-pull-test-lists.ps1. No defaults, the crimp
// checks' reasoning; an unset id shows "not set up yet".
// =============================================================================

/** "Pull Test Specs" — the minimum pull force per terminal + gauge. ARC admins manage it. */
export const SP_PULL_TEST_SPECS_LIST_ID = import.meta.env.VITE_SP_PULL_TEST_SPECS_LIST_ID || "";

/** "Pull Tests" — one row per test of up to five pulls. */
export const SP_PULL_TESTS_LIST_ID = import.meta.env.VITE_SP_PULL_TESTS_LIST_ID || "";

/**
 * "Harness Alert Recipients" — who the Harness department's emails go to
 * (an out-of-spec crimp check, a part number request), one row per person per
 * alert. ARC admins manage it at /harness/alert-recipients, so changing who is
 * told needs no redeploy (Tim, 2026-10-27). Unset = nobody is told, and the
 * screens say so.
 */
export const SP_HARNESS_ALERT_RECIPIENTS_LIST_ID = import.meta.env.VITE_SP_HARNESS_ALERT_RECIPIENTS_LIST_ID || "";

// =============================================================================
// Conformal Coating Thickness Checks (BusinessIT#60) — Operations, THREE lists
// on the PMO site, created by scripts/create-coating-lists.ps1. The crimp
// log's arrangement: NO DEFAULTS (an unset id shows "not set up yet"), nothing
// gates on them, and `||` never `??` — deploy.yml passes an unset var as "".
// =============================================================================

/** "Coating Specs" — the min / max coating thickness in mils, and coated sides. ARC admins manage it. */
export const SP_COATING_SPECS_LIST_ID = import.meta.env.VITE_SP_COATING_SPECS_LIST_ID || "";

/** "Coating Checks" — one row per check of six readings. */
export const SP_COATING_CHECKS_LIST_ID = import.meta.env.VITE_SP_COATING_CHECKS_LIST_ID || "";

/**
 * "SFB Claims" (Altronic_PMO) — the Shop Floor kiosk's operator claims: one
 * row per job started, the lock held by the UNIQUE OPEN_JOB_KEY / OPEN_BADGE_KEY
 * columns. Created by scripts/create-shop-floor-lists.ps1. No default: unset
 * means Start / Finish stay off.
 */
export const SP_SFB_CLAIMS_LIST_ID = import.meta.env.VITE_SP_SFB_CLAIMS_LIST_ID || "";

/**
 * "SFB Work Center Settings" (Altronic_PMO) — when the kiosks close a job left
 * running: a DEFAULT row plus one row per work center that differs. ARC admins
 * manage it. No default id: unset means NO automatic close (a rule nobody can
 * change must not close jobs) — the kiosk only marks long-running jobs amber.
 */
export const SP_SFB_SETTINGS_LIST_ID = import.meta.env.VITE_SP_SFB_SETTINGS_LIST_ID || "";

/**
 * "SFB Areas" (Altronic_PMO) — groups of work centers and the supervisors who
 * look after them (Tim, 2026-11-13). The overview opens on a supervisor's own
 * areas, and a supervisor may release a job left running in one. ARC admins
 * manage it. No default: unset means no areas — everyone sees the whole
 * plant, and only ARC admins release.
 */
export const SP_SFB_AREAS_LIST_ID = import.meta.env.VITE_SP_SFB_AREAS_LIST_ID || "";

/**
 * Shop Floor Management is IN PILOT until this is "true": the overview and
 * work center pages open to ARC admins only, everyone else sees "Coming
 * soon". The KIOSK is never gated — a kiosk PC's account isn't an admin.
 * Going live is this repo variable and a redeploy (the MCN switch). Mock
 * mode is always live.
 */
export const SHOP_FLOOR_LIVE = USE_MOCK || import.meta.env.VITE_SHOP_FLOOR_LIVE === "true";

/**
 * The SAP order types the work center KIOSKS show (contract §4 rule 5; Dave,
 * 2026-12-03: production orders, ZP01, only). Comma-separated, so Ops can
 * widen it with a repo variable and a redeploy, no code change. Supervisor
 * screens and the build-request page show every type. Unset or blank = ZP01.
 */
export const SHOP_FLOOR_KIOSK_ORDER_TYPES: readonly string[] = (() => {
  const list = (import.meta.env.VITE_SHOP_FLOOR_KIOSK_ORDER_TYPES || "")
    .split(",")
    .map((t: string) => t.trim().toUpperCase())
    .filter(Boolean);
  return list.length > 0 ? list : ["ZP01"];
})();

/**
 * "Operations Alert Recipients" — who the Operations department's emails go
 * to (an out-of-spec coating check), one row per person per alert. ARC admins
 * manage it at /operations/alert-recipients, no redeploy. Unset = nobody is
 * told, and the screens say so.
 */
export const SP_OPERATIONS_ALERT_RECIPIENTS_LIST_ID = import.meta.env.VITE_SP_OPERATIONS_ALERT_RECIPIENTS_LIST_ID || "";

// =============================================================================
// Coils — Potting Sample Log, THREE lists on the PMO site (SITES.pmo). The
// sample log is operator-entered (any signed-in user); the limit + PSR
// notification lists are editable by any signed-in user (same pattern as
// Teradyne's reference lists). IDs supplied by Ray 2026-08-17.
// =============================================================================

/** "Coil-PottingSampleLog" — one row per potting sample (Date, Volume, Weight). */
export const SP_POTTING_SAMPLE_LOG_LIST_ID =
  import.meta.env.VITE_SP_POTTING_SAMPLE_LOG_LIST_ID ||
  "43d87a74-250c-41e7-8365-6d5b4f2bd095";

/** "Coil-PottingLimit" — two rows (Title = "Lower Spec Limit" / "Upper Spec Limit"). */
export const SP_POTTING_LIMIT_LIST_ID =
  import.meta.env.VITE_SP_POTTING_LIMIT_LIST_ID ||
  "a495c2fa-a194-4d49-8a3b-ce00d496e7cf";

/** "Coil PSR Notification List" — Title = display name, Email = notify address. */
export const SP_PSR_NOTIFICATION_LIST_ID =
  import.meta.env.VITE_SP_PSR_NOTIFICATION_LIST_ID ||
  "fe452a97-59e4-4d9d-88a6-f064c6040033";

// =============================================================================
// Build Requests — TWO lists on the Engineering site (SITES.engineering /
// SP_SITE_ID) forming a master-detail pair. IDs discovered live via Graph on
// 2026-07-16; env-overridable, same pattern as the Operations lists.
// =============================================================================

/** "Build Request Tracker" — the header list (BR No, status, requestor, …). */
export const SP_BUILD_REQUESTS_LIST_ID =
  import.meta.env.VITE_SP_BUILD_REQUESTS_LIST_ID ||
  "7e0f94cc-b3a3-4c89-8552-7fd97cfa46d9";

/** "Build Request Items" — the parts list; items join to headers via BuildRequestNoLookupId. */
export const SP_BUILD_REQUEST_ITEMS_LIST_ID =
  import.meta.env.VITE_SP_BUILD_REQUEST_ITEMS_LIST_ID ||
  "5572f186-961d-44b1-b01d-1fffffe17b26";

// =============================================================================
// Panels department — three lists on the ALTRONICPANELTEAM site
// (SITES.panelTeam). IDs discovered live via Graph on 2026-07-17;
// env-overridable, same pattern as the Operations lists.
// =============================================================================

/** "Panel Order Headers" — one item per panel sales order (the main entity). */
export const SP_PANEL_ORDERS_LIST_ID =
  import.meta.env.VITE_SP_PANEL_ORDERS_LIST_ID ||
  "8561acf4-b583-459b-aafd-2106803a70c7";

/** "Panel Project Reference" — admin-managed project reference list (Title = ref number). */
export const SP_PANEL_PROJECTS_LIST_ID =
  import.meta.env.VITE_SP_PANEL_PROJECTS_LIST_ID ||
  "7b2927fb-468e-4305-8d97-7415e70ae986";

/** "Panel User Roles" — admin-managed roles list (one row = one User person + one Role choice). */
export const SP_PANEL_ROLES_LIST_ID =
  import.meta.env.VITE_SP_PANEL_ROLES_LIST_ID ||
  "2d67d242-7419-453f-a388-7454bf3e7f4b";

/** "Panel Tasks" — the panel team's task list (references the same Panel Project Reference list as orders). */
export const SP_PANEL_TASKS_LIST_ID =
  import.meta.env.VITE_SP_PANEL_TASKS_LIST_ID ||
  "17a33ee1-c4aa-439b-9dc0-6269a8e04767";

/**
 * Panel team site's classic SharePoint REST root — needed for panel order
 * attachments and site-user resolution (single-person fields only return a
 * bare LookupId via Graph). Same tenant/token as SP_SITE_URL.
 */
export const SP_PANELTEAM_SITE_URL =
  (import.meta.env.VITE_SP_PANELTEAM_SITE_URL as string | undefined) ||
  "https://coopermachineryservices.sharepoint.com/sites/ALTRONICPANELTEAM";

/**
 * Whether panel field-level role gating is active. No fields are gated in
 * v1 — this flag (and useMyPanelRoles) ship dark, ready for the first gated
 * field. Same lockout-safety shape as EIR_ROLES_ENFORCED: off in real mode
 * until the roles list id is configured. (The default id above counts as
 * configured, so this is effectively USE_MOCK || true — kept in this shape
 * so an env override to "" can switch gating off without a code change.)
 */
export const PANEL_ROLES_ENFORCED = USE_MOCK || !!SP_PANEL_ROLES_LIST_ID;

/**
 * "Panel Time Off" — the panel team's own "Where am I?" (BusinessIT#42): a
 * person, a date range and the hours off each day, which the Capacity view
 * takes out of that person's capacity. Created by
 * scripts/create-panel-time-off-list.ps1. NO default: unset means the Time
 * Off screen says it isn't set up and Capacity assumes nobody is off.
 */
export const SP_PANEL_TIME_OFF_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PANEL_TIME_OFF_LIST_ID || undefined;

/**
 * "Panel Task Templates" — the tasks every new Panel Order raises (ARC's
 * version of Wrike's "Panel Blueprint - Production Job"), managed by the
 * panel managers in ARC. Created and seeded by
 * scripts/setup-panel-planning.ps1. NO default: unset means ARC raises the
 * built-in four (DEFAULT_PANEL_TASK_TEMPLATES) and the screen that edits them
 * says the list isn't set up.
 */
export const SP_PANEL_TASK_TEMPLATES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PANEL_TASK_TEMPLATES_LIST_ID || undefined;

/**
 * "Panel Settings" — the panel team's few adjustable settings, one row per
 * setting (Title = its name, Value = text): today the Capacity view's amber
 * threshold, changed in ARC by a panel Super User or an ARC admin. Created by
 * scripts/setup-panel-planning.ps1. NO default: unset means the built-in 85%,
 * and the setting can't be changed.
 */
export const SP_PANEL_SETTINGS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PANEL_SETTINGS_LIST_ID || undefined;

/**
 * Panel SAP BOM Builder (BusinessIT#59) — three lists on ALTRONICPANELTEAM,
 * created by scripts/create-panel-bom-lists.ps1 and loaded once from the
 * PANEL Parts Database workbook by scripts/load-panel-bom-lists.ps1. ARC is
 * the master for the parts and kits from then on (Tim, 2026-11-05).
 *
 *   - Panel BOM Parts — one row per part (Title = SAP #). NO cost column:
 *     cost comes from SAP through Fabric, per viewer.
 *   - Panel BOM Kits  — one row per kit (Title = kit name), components as JSON.
 *   - Panel BOMs      — saved BOMs, optionally linked to a Panel Order.
 *
 * NO defaults: unset, the screens say the builder isn't set up yet.
 */
export const SP_PANEL_BOM_PARTS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PANEL_BOM_PARTS_LIST_ID || undefined;
export const SP_PANEL_BOM_KITS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PANEL_BOM_KITS_LIST_ID || undefined;
export const SP_PANEL_BOMS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PANEL_BOMS_LIST_ID || undefined;

/**
 * The BOM Builder is in a LIMITED LIVE DEMO until this is "true" (Tim,
 * 2026-11-05): only panel Super Users (on Panel User Roles) can open it;
 * everyone else sees "Panel SAP BOM Builder — Coming soon" on the Dashboard
 * and in the Departments menu. Going live is this repo variable and a
 * redeploy, after which the whole panel team gets it — the MCN / Sales
 * Pricing switch. Mock mode is always live.
 */
export const PANEL_BOM_LIVE = USE_MOCK || import.meta.env.VITE_PANEL_BOM_LIVE === "true";

/**
 * Panel Orders, Panel Tasks, Panel Engineering Capacity and the Panel Project
 * Dashboard are in LIVE TESTING until this is "true" (Tim, 2026-11-19): only
 * panel Super Users (on Panel User Roles) can open them; everyone else, ARC
 * admins included, sees them as "Coming soon" on the Dashboard and in the
 * Departments menu, and the pages themselves say Coming soon — the BOM
 * Builder's arrangement. Going live is this repo variable and a redeploy.
 * Navigation, not security: SharePoint's list permissions are the boundary.
 * Mock mode is always live.
 */
export const PANEL_PLANNING_LIVE = USE_MOCK || import.meta.env.VITE_PANEL_PLANNING_LIVE === "true";

/**
 * "QC Time Tracking" — the panel team's log of hours QC spends on a project.
 * Same site as the other three Panels lists, its own list. Added 2026-09-01.
 */
export const SP_QC_TIME_TRACKING_LIST_ID =
  import.meta.env.VITE_SP_QC_TIME_TRACKING_LIST_ID ||
  "d3d97708-1d55-4307-8e3f-9411cd98a2fa";

/**
 * "ARC Feature Requests" — Engineering site. A place for any signed-in user
 * to request a new ARC feature or change, separate from "Report issue"
 * (which is for something BROKEN). See
 * scripts/create-feature-requests-list.ps1.
 *
 * **The list EXISTS** — Ray ran the script and confirmed the id below,
 * 2026-09-02. Unlike EIR Roles, there's no lockout risk in giving this one a
 * default: an unset list here means "the screen isn't configured," not
 * "someone loses an ability they have today" — nobody could create or edit a
 * feature request before this shipped at all. Still env-overridable.
 */
export const SP_FEATURE_REQUESTS_LIST_ID =
  import.meta.env.VITE_SP_FEATURE_REQUESTS_LIST_ID ||
  "c7b00c39-4370-4063-a852-05d2c1b9fbfb";

/**
 * Who hears about a NEW ARC feature request, and about one being closed out.
 *
 * ARC's own intake queue. Nothing watches the Feature Requests list, so a
 * suggestion used to sit until somebody happened to open the screen — the
 * same gap the Gray Market, FAIT and Cost Impact intake alerts each closed.
 *
 * **Deliberately just Ray** (Ray, 2026-09-16: "hard coded alerts to new ARC
 * Feature Requests to email myself"), because he is the person who acts on
 * them. It is still an env-overridable list rather than a literal address, so
 * adding a second person later is a repo variable rather than a code change —
 * and it gets its own var, NOT a reuse of another queue, for the reason
 * stated throughout this file: re-pointing one queue must never silently
 * re-point another with a different job.
 *
 * Needs its row in `AdminNotificationRecipientsView`'s `LISTS` and its line
 * in `deploy.yml` — a new recipient list without both is invisible to the
 * audit screen and unsettable in production.
 */
export const FEATURE_REQUEST_ALERTS =
  import.meta.env.VITE_FEATURE_REQUEST_ALERTS ||
  "Ray White <ray.white@altronic-llc.com>";

/**
 * Where a feature request becomes a GitHub issue: the private BusinessIT
 * repo, added to the "Business IT Tasks" Projects (v2) board. Confirmed live
 * 2026-10-06 (`gh project list --owner Altronic-LLC` → #8).
 *
 * Plain constants, not `VITE_*` vars: they name a GitHub repo, not a
 * SharePoint list, and they gate nothing — every call is made with the
 * signed-in person's OWN GitHub token, which is what decides whether it
 * succeeds. See `api/githubIssues.ts`.
 */
export const BUSINESS_IT_REPO = { owner: "Altronic-LLC", name: "BusinessIT" } as const;
export const BUSINESS_IT_PROJECT_ID = "PVT_kwDOBlqe584Bld8C";
export const BUSINESS_IT_PROJECT_URL = "https://github.com/orgs/Altronic-LLC/projects/8";
/**
 * The board's Status field and its "Backlog" option — a new issue lands there
 * (Tim, 2026-10-06). Read live 2026-10-06; renaming or recreating the option
 * on the board changes the id, and the status write then fails (as a warning;
 * the issue is still created).
 */
export const BUSINESS_IT_STATUS_FIELD_ID = "PVTSSF_lADOBlqe584Bld8CzhkKt3I";
export const BUSINESS_IT_BACKLOG_OPTION_ID = "f75ad846";

/**
 * ARC's live address, for links that are STORED somewhere else (a GitHub
 * issue). `appItemUrl` uses the current origin, which from the dev server is
 * localhost — fine for an email sent while testing, useless baked into an
 * issue Ray opens next month.
 */
export const ARC_PRODUCTION_URL = "https://altronic-llc.github.io/altronic-arc";

// =============================================================================
// CRM Tool — Customer Notes, Customer Contacts, Special Pricing and Capacity,
// all on the salesOrderEntry site (SITES.salesOrderEntry — the OrderEntry
// subsite of ALTRONICSALESTEAM). Customer Notes is the anchor: the other
// three each carry a `Customer` lookup back into it. IDs discovered live
// 2026-08-26.
// =============================================================================

/** "Customer Notes" — the anchor list. `Group` is a single choice; `CustomerType` is multi. */
export const SP_CUSTOMER_NOTES_LIST_ID =
  import.meta.env.VITE_SP_CUSTOMER_NOTES_LIST_ID ||
  "7e199193-5608-4e8d-b138-f146dc45d602";

/** "Customer Contacts" — one row per person at a customer, `Customer` lookup single. */
export const SP_CUSTOMER_CONTACTS_LIST_ID =
  import.meta.env.VITE_SP_CUSTOMER_CONTACTS_LIST_ID ||
  "8bcf0b63-93b5-43a7-b596-da119a7cd8f9";

/** "Special Pricing" — pricing notes tied to a customer. */
export const SP_SPECIAL_PRICING_LIST_ID =
  import.meta.env.VITE_SP_SPECIAL_PRICING_LIST_ID ||
  "254ce15b-7489-42ae-88bb-828b9307727a";

/** "Capacity" — per-part weekly capacity commitments tied to a customer. */
export const SP_CAPACITY_LIST_ID =
  import.meta.env.VITE_SP_CAPACITY_LIST_ID ||
  "28797b1c-d755-4c3a-b2c1-50517ff5e18a";

/**
 * OrderEntry subsite's classic SharePoint REST root — needed to resolve a
 * picked person's site lookupId for the CSR/KAM fields (`ensureSiteUserLookupId`
 * in api/siteUsers.ts). Same tenant/token as SP_SITE_URL; only the path differs.
 */
export const SP_SALES_ORDERENTRY_SITE_URL =
  (import.meta.env.VITE_SP_SALES_ORDERENTRY_SITE_URL as string | undefined) ||
  "https://coopermachineryservices.sharepoint.com/sites/ALTRONICSALESTEAM/OrderEntry";

// =============================================================================
// SCNs — Supply Chain Notices. ONE list, "SCN Dashboard", on the SCN subsite
// of ALTRONICSALESTEAM (SITES.scn). A **Supply Chain** feature on a Sales-site
// list (Ray, 2026-10-07), the same arrangement as Cost Impact Notices on
// salesTeam and Gray Market Requests on PMO. Discovered live 2026-10-07 —
// scripts/scn-dashboard-schema.json. (scripts/scn-log-schema.json is the OLDER
// "SCN LOG" list and is deliberately NOT wired.)
// =============================================================================

/**
 * "SCN Dashboard" — URL name `Progress tracker list`; the two drifted. 142
 * rows at discovery, fetched whole and filtered in the browser.
 *
 * Several internal names LIE about their meaning (`Progress` is the Product,
 * `Priority` is the Category, `PartsEffected` is the Old Number, `EOLExpires`
 * is "LTS Expires") — `lib/scnFields.ts` is the only place that translation
 * lives. `Title` is the SCN# (`YYYY-NNNN`), generated by `lib/scnNumber.ts`.
 *
 * Documented default: this list gates nothing, so a default can't lock anyone
 * out — set the env var only to override.
 */
export const SP_SCNS_LIST_ID =
  import.meta.env.VITE_SP_SCNS_LIST_ID || "1d7401c5-1751-430c-a0ab-38991f07120a";

/**
 * SCN subsite's classic SharePoint REST root — needed for SCN attachments and
 * to `ensureuser` a picked person who is new to the site collection
 * (api/siteUsers.ts). Same tenant/token as SP_SITE_URL; only the path differs.
 * Mirrors SP_SALES_ORDERENTRY_SITE_URL for the OrderEntry subsite.
 */
export const SP_SCN_SITE_URL =
  (import.meta.env.VITE_SP_SCN_SITE_URL as string | undefined) ||
  "https://coopermachineryservices.sharepoint.com/sites/ALTRONICSALESTEAM/SCN";

/**
 * The AltronicDocumentation subsite's web URL — the root of the Sales
 * Documentation folder's "Open in SharePoint" link (api/salesDocumentation.ts).
 */
export const SP_SALES_DOCUMENTATION_SITE_URL =
  (import.meta.env.VITE_SP_SALES_DOCUMENTATION_SITE_URL as string | undefined) ||
  "https://coopermachineryservices.sharepoint.com/sites/ALTRONICSALESTEAM/AltronicDocumentation";

// =============================================================================
// SRM Tool — Suppliers List, Supplier Contact List and Supplier Issue
// Tracker, all on the PMO site (SITES.pmo). Suppliers List is the anchor:
// the other two each carry a `BPReference` lookup back into it. IDs
// discovered live 2026-08-26.
// =============================================================================

/** "Suppliers List" — the anchor list. `CoreCompetency` is a multi choice. */
export const SP_SUPPLIERS_LIST_ID =
  import.meta.env.VITE_SP_SUPPLIERS_LIST_ID || "7e4dc4a4-40bf-4abd-a939-1c5d313526d0";

/**
 * "Supplier Contact List" — one row per person at a supplier, `BPReference`
 * lookup single. Communication and Watchers were added for ARC on
 * 2026-08-26 (`scripts/add-supplier-contact-columns.ps1`) — Suppliers List
 * and Supplier Issue Tracker already had both.
 */
export const SP_SUPPLIER_CONTACTS_LIST_ID =
  import.meta.env.VITE_SP_SUPPLIER_CONTACTS_LIST_ID || "efdb064b-be61-442e-9bae-f052569c3701";

/** "Supplier Issue Tracker" — near-empty (1 row at discovery); `Status`/`Severity` are unconfigured placeholder choices. */
export const SP_SUPPLIER_ISSUES_LIST_ID =
  import.meta.env.VITE_SP_SUPPLIER_ISSUES_LIST_ID || "8b22d37a-a520-46a1-8935-8537c46e4b54";

/**
 * "Supplier Cold Call Log" (BusinessIT#79) — suppliers we don't do business
 * with yet, on the PMO site. Created by scripts/create-supplier-cold-call-list.ps1.
 * NO default: unset means the screen says it isn't set up yet. It gates nothing,
 * so setting it locks nobody out.
 */
export const SP_SUPPLIER_COLD_CALLS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_SUPPLIER_COLD_CALLS_LIST_ID || undefined;

/** The Cold Call Log can be read and written — always in the demo. */
export const SUPPLIER_COLD_CALLS_CONFIGURED = USE_MOCK || !!SP_SUPPLIER_COLD_CALLS_LIST_ID;

/**
 * "Supplier Documents" — a document LIBRARY on the PMO site holding each
 * supplier's NDA, W-9, liability and quality certificates (Teresa
 * Yurcich-Shannon, 2026-12-01). The library's LIST id; its drive is looked up
 * from it. Created by scripts/create-supplier-documents-library.ps1, and
 * meant to carry its own SharePoint permissions (W-9s hold tax ids). NO
 * default: unset, the supplier page says it isn't set up yet.
 */
export const SP_SUPPLIER_DOCUMENTS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_SUPPLIER_DOCUMENTS_LIST_ID || undefined;

/** Supplier Documents can be read and written — always in the demo. */
export const SUPPLIER_DOCUMENTS_CONFIGURED = USE_MOCK || !!SP_SUPPLIER_DOCUMENTS_LIST_ID;

/**
 * "Cost Impact Portal" — Supply Chain's notice that a purchased part's cost
 * has changed, on the **ALTRONICSALESTEAM site** (SITES.salesTeam) — a
 * Supply Chain feature living on a Sales-site list, the same arrangement as
 * Gray Market Requests on PMO: that's where the list has always been.
 * `Original Cost` / `New Cost` are TEXT columns (not Currency); `Delta Cost`
 * is a SharePoint calculated column (`=[New Cost]-[Original Cost]`), and
 * `Where Used` is Enhanced rich text, the same as EIR's and Gray Market's
 * field of the same name. 31 rows at discovery. Schema discovered live
 * 2026-08-27 — scripts/cost-impact-portal-schema.json.
 */
export const SP_COST_IMPACT_NOTICES_LIST_ID =
  import.meta.env.VITE_SP_COST_IMPACT_NOTICES_LIST_ID || "6b75ab59-8da8-49b6-a8b1-6abbb8f988f8";

/**
 * Who is emailed when a NEW cost impact notice is raised (Ray, 2026-08-27).
 *
 * The list has no Watchers column, so — same call as Gray Market Requests
 * and FAITs — nobody hears about a new notice unless they're on this list or
 * happen to open ARC and notice it. This is an intake queue, not a watch
 * list: being on it doesn't subscribe anyone to later comments, and there's
 * no way to opt out short of changing this setting.
 *
 * Format is the usual comma-separated `Name <email>` or bare address, parsed
 * by parseRecipientList. **Verify these against the directory** — a wrong
 * address fails as that person's silence, not an error.
 */
export const COST_IMPACT_NOTICE_ALERTS =
  import.meta.env.VITE_COST_IMPACT_NOTICE_ALERTS ||
  "Keith Brooks <Keith.Brooks@altronic-llc.com>, " +
  "Ray White <ray.white@altronic-llc.com>, " +
  "David Bell <David.Bell@altronic-llc.com>, " +
  "Matthew Traina <Matthew.Traina@altronic-llc.com>, " +
  "Mark Balent <Mark.Balent@altronic-llc.com>, " +
  "Katie Fleming <katie.fleming@altronic-llc.com>";

// =============================================================================
// Insourcing Quotes (BusinessIT #37) — FOUR lists on the PMO site (SITES.pmo),
// created by `scripts/create-quote-lists.ps1` and kept off the site's
// navigation (reachable via Site contents only). Design:
// docs/INSOURCING-QUOTING-DESIGN.md.
//
// NO DEFAULTS, deliberately: the lists did not exist when this shipped, and
// an unset id must read as "not set up" rather than point at nothing. Set each
// as a repo variable once the script has run — and every one is in
// deploy.yml's named list, or a production build can never see it.
//
// A fifth list, "Quote Items" (the old component breakdown), still exists in
// SharePoint but ARC stopped reading it in v0.209.0: a line now carries its
// final material, labor and overhead.
// =============================================================================

/** "Quotes" — the header, one row per quote REVISION. */
export const SP_QUOTES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_QUOTES_LIST_ID || undefined;

/** "Quote Assemblies" — the lines on a quote. */
export const SP_QUOTE_ASSEMBLIES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_QUOTE_ASSEMBLIES_LIST_ID || undefined;

/** "Quote Customers" — name, generated code, SAP sold-to number. */
export const SP_QUOTE_CUSTOMERS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_QUOTE_CUSTOMERS_LIST_ID || undefined;

/**
 * "Quote Roles" — viewer / quoter / manager. UNSET MEANS NO ACCESS: nobody
 * could quote in ARC before this list existed, and the tool carries cost and
 * margin data, so falling closed takes nothing away while falling open would
 * hand that data to everyone signed in.
 */
export const SP_QUOTE_ROLES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_QUOTE_ROLES_LIST_ID || undefined;

/** Are all four quote lists configured? Mock mode always is, for demos. */
export const QUOTES_CONFIGURED =
  USE_MOCK ||
  (!!SP_QUOTES_LIST_ID &&
    !!SP_QUOTE_ASSEMBLIES_LIST_ID &&
    !!SP_QUOTE_CUSTOMERS_LIST_ID &&
    !!SP_QUOTE_ROLES_LIST_ID);

// =============================================================================
// Sales Pricing (BusinessIT#47) — four lists on ALTRONICSALESTEAM
// (SITES.salesTeam), created by scripts/create-pricing-lists.ps1 on
// 2026-10-13. Each has UNIQUE permissions: Pricing History and New Product
// Pricing hold cost and margin and are readable by managers and admins only.
//
// The ids carry documented defaults: they gate nothing by themselves (an
// unset Pricing Roles list means nobody has a role, and the preview switch
// below means nobody but the reviewer gets in while it's being built).
// =============================================================================

/** "Pricing Roles" — requester / manager / admin. No role = no access. */
export const SP_PRICING_ROLES_LIST_ID =
  import.meta.env.VITE_SP_PRICING_ROLES_LIST_ID || "b7d55541-b016-495c-b04b-e164b980862b";

/** "Pricing Requests" — every pricing role reads it; the FINAL price only. */
export const SP_PRICING_REQUESTS_LIST_ID =
  import.meta.env.VITE_SP_PRICING_REQUESTS_LIST_ID || "2b0e934b-5795-40f4-abb0-c7ccdcfcc5c6";

/** "Pricing History" — how each price was reached. Managers and admins only. */
export const SP_PRICING_HISTORY_LIST_ID =
  import.meta.env.VITE_SP_PRICING_HISTORY_LIST_ID || "a59a40e1-4470-4d42-bc11-a81d93c326d0";

/** "New Product Pricing" — worksheets for products not yet in SAP. Managers and admins only. */
export const SP_NEW_PRODUCT_PRICING_LIST_ID =
  import.meta.env.VITE_SP_NEW_PRODUCT_PRICING_LIST_ID || "1dae4eb5-058e-4a93-81c7-4bbf90f65b2a";

/**
 * "NP Sub-Assemblies" — each worksheet's sub-assemblies, one row per
 * sub-assembly per revision. NO default: created by a later run of
 * create-pricing-lists.ps1, and unset means the worksheet screens say so.
 */
export const SP_NP_SUBASSEMBLIES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_NP_SUBASSEMBLIES_LIST_ID || undefined;

/** "Customer Quotes" — SQ-YYYY-####-R#. NO default, for the same reason. */
export const SP_CUSTOMER_QUOTES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_CUSTOMER_QUOTES_LIST_ID || undefined;

/** Are the New Product Pricing lists all there? Mock mode always is. */
export const NEW_PRODUCT_PRICING_CONFIGURED = USE_MOCK || !!SP_NP_SUBASSEMBLIES_LIST_ID;
export const CUSTOMER_QUOTES_CONFIGURED = USE_MOCK || !!SP_CUSTOMER_QUOTES_LIST_ID;

// Sales Pricing is LIVE (Ray, 2026-11-23): the Pricing Roles list alone
// decides who gets in. The review switch (VITE_PRICING_LIVE /
// VITE_PRICING_PREVIEW_USERS) that kept it to one person was removed.

// =============================================================================
// Manufacturing Change Notices — Operations (BusinessIT#38). Three lists on
// the PMO site, created by scripts/create-mcn-lists.ps1.
//
// **No defaults.** The lists don't exist until the script runs, and an unset
// id shows a "not set up yet" notice rather than an error. Nothing is lost by
// that: nobody could raise an MCN in ARC before this, so there is no one to
// lock out.
// =============================================================================

export const SP_MCNS_LIST_ID: string | undefined = import.meta.env.VITE_SP_MCNS_LIST_ID || undefined;
export const SP_MCN_ROLES_LIST_ID: string | undefined = import.meta.env.VITE_SP_MCN_ROLES_LIST_ID || undefined;
export const SP_MCN_DISTRIBUTION_GROUPS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_MCN_DISTRIBUTION_GROUPS_LIST_ID || undefined;

/** Are all three MCN lists there? Mock mode always is. */
export const MCNS_CONFIGURED =
  USE_MOCK || (!!SP_MCNS_LIST_ID && !!SP_MCN_ROLES_LIST_ID && !!SP_MCN_DISTRIBUTION_GROUPS_LIST_ID);

/**
 * MCNs are IN PILOT until this is "true": only the Manufacturing Team, the
 * approvers, MCN admins and ARC admins can open the section; everyone else
 * sees "MCNs — Coming soon". Going live is this repo variable and a redeploy
 * — the Sales Pricing switch. Mock mode is always live.
 */
export const MCN_LIVE = USE_MOCK || import.meta.env.VITE_MCN_LIVE === "true";

// =============================================================================
// Plant Map — Operations. Plant layouts drawn to scale over a building's wall
// drawing. Three lists and a document library on the PMO site, created by
// scripts/create-plant-map-lists.ps1.
//
// **No defaults**, the MCN arrangement: an unset id shows "not set up yet",
// and nobody could edit a plant layout before this, so there is no one to lock
// out. `SP_PLANT_LAYOUT_FILES_LIST_ID` is the LIBRARY's list id; its drive is
// looked up from it.
// =============================================================================

export const SP_PLANT_MAP_ROLES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PLANT_MAP_ROLES_LIST_ID || undefined;
export const SP_LAYOUT_COMPONENTS_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_LAYOUT_COMPONENTS_LIST_ID || undefined;
export const SP_PLANT_LAYOUTS_LIST_ID: string | undefined = import.meta.env.VITE_SP_PLANT_LAYOUTS_LIST_ID || undefined;
export const SP_PLANT_LAYOUT_FILES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_PLANT_LAYOUT_FILES_LIST_ID || undefined;

/** Are all four there? Mock mode always is. */
export const PLANT_MAP_CONFIGURED =
  USE_MOCK ||
  (!!SP_PLANT_MAP_ROLES_LIST_ID &&
    !!SP_LAYOUT_COMPONENTS_LIST_ID &&
    !!SP_PLANT_LAYOUTS_LIST_ID &&
    !!SP_PLANT_LAYOUT_FILES_LIST_ID);

// =============================================================================
// Human Resources (Tim, 2026-11-17).
//
// The site is SITES.hr (AltronicPC-ARCConnection, created and granted
// 2026-11-20). Its two lists were made by scripts/create-hr-lists.ps1, and
// each has UNIQUE permissions (HR + the SAP and IT people, nobody else) — the
// lists hold personal data, and ARC hiding the department is navigation, not
// security.
//
// The site has a default (it gates nothing on its own); the LIST ids have
// **no defaults**. Unset means the HR department is hidden from everybody in
// real mode — nobody used HR in ARC before, so there is nobody to lock out.
// =============================================================================

export const HR_SITE_ID: string = SITES.hr;
export const SP_HR_ROLES_LIST_ID: string | undefined = import.meta.env.VITE_SP_HR_ROLES_LIST_ID || undefined;
export const SP_NEW_HIRES_LIST_ID: string | undefined = import.meta.env.VITE_SP_NEW_HIRES_LIST_ID || undefined;

/** The site and the roles list exist — HR access can be decided. Mock mode always is. */
export const HR_CONFIGURED = USE_MOCK || (!!HR_SITE_ID && !!SP_HR_ROLES_LIST_ID);

/** The New Hires list exists too. */
export const NEW_HIRES_CONFIGURED = HR_CONFIGURED && (USE_MOCK || !!SP_NEW_HIRES_LIST_ID);

// Quality Fixture Log — Quality Control. The "Quality Control Custom Equipment
// Log (calibration not required)": QFLOG on the PMO site, loaded from the old
// list, plus Quality Fixture Roles, created by
// scripts/setup-quality-fixture-log.ps1.
//
// Both carry documented defaults (created 2026-11-23). QFLOG gates nothing —
// reading it is open to everyone signed in. The roles list admits ONLY the
// people on it, so pointing at it locks nobody out (the Parts Roles
// reasoning): nobody could change the log in ARC before.
// =============================================================================

export const SP_QUALITY_FIXTURES_LIST_ID: string =
  import.meta.env.VITE_SP_QUALITY_FIXTURES_LIST_ID || "4e8c5134-83ee-4600-ab81-286c9161e2f9";
export const SP_QUALITY_FIXTURE_ROLES_LIST_ID: string | undefined =
  import.meta.env.VITE_SP_QUALITY_FIXTURE_ROLES_LIST_ID || "619dfcf7-ab4a-4dfc-9095-766be7ab6983";

export const GRAPH_BASE = "https://graph.microsoft.com/v1.0";

// =============================================================================
// Microsoft Fabric — READ-ONLY reference data
//
// ARC never writes to Fabric. The SQL analytics endpoint speaks TDS on port
// 1433, which a browser cannot do at all, so the only surface reachable from
// here is a Fabric "API for GraphQL" item, which is HTTPS + an Entra token.
// See `api/fabric.ts` for the transport and CLAUDE.md for the wider decision.
// =============================================================================

/**
 * The Fabric API for GraphQL endpoint. The workspace id appears twice — once
 * un-hyphenated in the subdomain, once hyphenated in the path — followed by
 * the GraphQL API item's own id, so this whole URL is copied verbatim out of
 * the Fabric portal rather than assembled from parts.
 *
 * Carries a documented default (env-overridable) like every list id: it is
 * not a secret — it is useless without a delegated Entra token — and an
 * unset value here only means the dev harness starts with an empty box.
 */
export const FABRIC_GRAPHQL_ENDPOINT: string | undefined =
  import.meta.env.VITE_FABRIC_GRAPHQL_ENDPOINT ||
  "https://41ff2528ccc04879a8a8d3e077341e9d.z41.graphql.fabric.microsoft.com" +
    "/v1/workspaces/41ff2528-ccc0-4879-a8a8-d3e077341e9d" +
    "/graphqlapis/51f31934-7ba5-4c93-8a0e-979aac00eddf/graphql";

/**
 * Whether anything in the app may reach for Fabric at all. The same
 * "off until configured" shape as PANEL_QC_LABEL_PRINTER_NAME and
 * EIR_ROLES_ENFORCED — an unset endpoint means a Fabric-backed lookup
 * doesn't render, never that it errors.
 */
export const FABRIC_ENABLED = !!FABRIC_GRAPHQL_ENDPOINT;

/**
 * DEV ONLY: demo data everywhere, but the Calculator's SAP cost lookup asks
 * the LIVE Fabric view (Ray, 2026-10-16: "I want the live connection for the
 * calculator"). Needs all three — the dev server (`import.meta.env.DEV`, false
 * in every build), demo mode, and `VITE_FABRIC_IN_DEMO=true` — so a production
 * bundle can't switch it on. Demo mode never signs in to Microsoft, so the
 * Calculator offers "Sign in to SAP": one popup, for Fabric only
 * (`signInToFabric` in api/fabric.ts). Also needs VITE_AZURE_CLIENT_ID /
 * VITE_AZURE_TENANT_ID for that popup.
 */
export const FABRIC_IN_DEMO =
  USE_MOCK && import.meta.env.DEV && import.meta.env.VITE_FABRIC_IN_DEMO === "true";

/** Throw a clear error if the app tries to call Graph without being configured. */
export function assertGraphConfigured(): void {
  if (USE_MOCK) return;
  if (!SP_SITE_ID || !SP_LIST_ID) {
    throw new Error(
      "Graph mode is on but VITE_SP_SITE_ID or VITE_SP_LIST_ID is missing from the environment.",
    );
  }
  if (!import.meta.env.VITE_AZURE_CLIENT_ID) {
    throw new Error(
      "Graph mode is on but VITE_AZURE_CLIENT_ID is missing — the app registration's client ID must be set.",
    );
  }
}

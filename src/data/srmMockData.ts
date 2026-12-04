import type { Supplier, SupplierContact, SupplierIssue } from "@/types/task";
import type { SapSupplierPerformanceRow } from "@/lib/supplierPerformance";
import type { SapQmNotificationRow } from "@/lib/supplierQmNotifications";
import type { SupplierColdCall } from "@/types/supplierColdCall";

// =============================================================================
// Sample SRM data for mock mode — Suppliers List is the anchor; Contacts and
// Issues each reference a supplier by id, mirroring the real lists' lookup
// shape (scripts/suppliers-list-schema.json and siblings, captured live
// 2026-08-26).
// =============================================================================

const now = new Date();
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

export const MOCK_SUPPLIERS: Supplier[] = [
  {
    id: 25,
    title: "103832-Arrow Electronics",
    companyName: "Arrow Electronics",
    businessPartnerNumber: "103832",
    address: "6675 Parkland Blvd.  Solon, OH 44139",
    website: "https://www.arrow.com/",
    supplierScore: "5",
    coreCompetencies: ["Capacitors"],
    category: "Integrated Circuits (IC)",
    status: "Active",
    primarySupplyFocus: "Electronics",
    panelsOnly: true,
    notes: "",
    assignedBuyer: { displayName: "Glenn Terry", email: "glenn.terry@altronic-llc.com", lookupId: 21 },
    supplierIdentifier: "",
    watchers: [{ displayName: "Glenn Terry", email: "glenn.terry@altronic-llc.com", lookupId: 21 }],
    pointOfContactId: 1,
    allDeliveries: 616,
    supplierPerformanceRate: 97,
    logisticalPerformance: 93,
    qualityPerformance: 100,
    // Demonstrates the Logo round-trip in mock mode — MOCK_LOGO_ATTACHMENT
    // below seeds a matching reserved-attachment entry for this supplier.
    logo: { fileName: "Reserved_ImageAttachment_demo_arrow.png", originalImageName: "arrow-logo.png" },
    comments: [],
    hasAttachments: false,
    createdAt: daysAgo(370),
    modifiedAt: daysAgo(5),
  },
  {
    id: 29,
    title: "104054-TTI, Inc.",
    companyName: "TTI, Inc.",
    businessPartnerNumber: "104054",
    address: "6480 Rockside Woods Blvd., Suite Independence, OH 44131",
    website: "www.tti.com/",
    supplierScore: "20",
    coreCompetencies: ["Connectors", "Terminal", "Capacitors"],
    category: "Electronic",
    status: "Active",
    primarySupplyFocus: "Fasteners",
    panelsOnly: false,
    notes: "",
    assignedBuyer: null,
    supplierIdentifier: "",
    watchers: [],
    pointOfContactId: null,
    allDeliveries: 980,
    supplierPerformanceRate: 96,
    logisticalPerformance: 98,
    qualityPerformance: 95,
    logo: null,
    comments: [],
    hasAttachments: false,
    createdAt: daysAgo(360),
    modifiedAt: daysAgo(20),
  },
  {
    id: 30,
    title: "103836-Avnet Inc",
    companyName: "Avnet Inc",
    businessPartnerNumber: "103836",
    address: "30575 Bainbridge Road, Suite 28 Solon, OH 44139",
    website: "https://www.avnet.com/americas/",
    supplierScore: "10",
    coreCompetencies: [],
    category: null,
    status: "Phase Out",
    primarySupplyFocus: "",
    panelsOnly: false,
    notes: "",
    assignedBuyer: null,
    supplierIdentifier: "",
    watchers: [],
    pointOfContactId: null,
    allDeliveries: 165,
    supplierPerformanceRate: 93,
    logisticalPerformance: 97,
    qualityPerformance: 90,
    logo: null,
    comments: [],
    hasAttachments: false,
    createdAt: daysAgo(350),
    modifiedAt: daysAgo(60),
  },
];

/**
 * The demo's stand-in for SAP's supplier performance table
 * (`tbl_arc_supplier_performance` in Fabric), in the warehouse's own column
 * names. INVENTED figures — never copied from SAP; the repo is public.
 *
 * The first two mock suppliers have a row, so their pages show SAP's
 * figures; the third deliberately has none, so the demo also shows the
 * fallback to the scores typed into ARC. The last row matches no supplier.
 */
export const MOCK_SAP_SUPPLIER_PERFORMANCE: SapSupplierPerformanceRow[] = [
  {
    BP_NUMBER: "103832",
    VENDOR_NAME: "Arrow Electronics",
    SUPPLIER_GROUP: "Production",
    PERIOD_YEAR: 2026,
    SUPPLIER_PCT: 91,
    QUALITY_PCT: 96,
    LOGISTICAL_PCT: 88,
    ALL_DELIVERIES: 702,
    CLASSIFICATION: "A",
  },
  {
    BP_NUMBER: "104054",
    VENDOR_NAME: "TTI, Inc.",
    SUPPLIER_GROUP: "Production",
    PERIOD_YEAR: 2026,
    SUPPLIER_PCT: 84,
    QUALITY_PCT: 90,
    LOGISTICAL_PCT: 80,
    ALL_DELIVERIES: 1120,
    CLASSIFICATION: "B",
  },
  {
    BP_NUMBER: "900001",
    VENDOR_NAME: "Example Packaging Co",
    SUPPLIER_GROUP: "Packaging",
    PERIOD_YEAR: 2026,
    SUPPLIER_PCT: 62,
    QUALITY_PCT: 70,
    LOGISTICAL_PCT: null,
    ALL_DELIVERIES: 4,
    CLASSIFICATION: "C",
  },
];

export const MOCK_SUPPLIER_CONTACTS: SupplierContact[] = [
  {
    id: 1,
    name: "",
    firstName: "",
    lastName: "",
    supplierId: 25,
    email: "josh.neal@carlton-bates.com",
    phone: "",
    status: "Active",
    category: "Customer Service",
    contactNotes: "",
    comments: [],
    watchers: [],
    hasAttachments: false,
    createdAt: daysAgo(300),
    modifiedAt: daysAgo(300),
  },
  {
    id: 2,
    name: "",
    firstName: "",
    lastName: "",
    supplierId: 29,
    email: "sales@aihfasteners.com",
    phone: "",
    status: "Active",
    category: null,
    contactNotes: "",
    comments: [],
    watchers: [],
    hasAttachments: false,
    createdAt: daysAgo(280),
    modifiedAt: daysAgo(280),
  },
];

export const MOCK_SUPPLIER_ISSUES: SupplierIssue[] = [
  {
    id: 1,
    title: "Test",
    supplierId: 29,
    description: "Test item",
    status: "Choice 1",
    resolution: "",
    severity: "Choice 1",
    comments: [],
    watchers: [
      { displayName: "Chandana Ramisetty", email: "Chandana.Ramisetty@altronic-llc.com", lookupId: 64 },
    ],
    hasAttachments: false,
    createdAt: daysAgo(400),
    modifiedAt: daysAgo(370),
  },
];

/**
 * Cold Call Log — companies we don't buy from yet. EVERY name, address and
 * number here is INVENTED (rule 8): .example domains, 555-01xx numbers.
 */
export const MOCK_SUPPLIER_COLD_CALLS: SupplierColdCall[] = [
  {
    id: 1,
    company: "Brightline Castings",
    website: "brightline-castings.example",
    commodity: "Aluminium die castings",
    contactName: "Dana Whitlock",
    contactEmail: "dana.whitlock@brightline-castings.example",
    contactPhone: "(555) 010-2231",
    notes: "Met at the spring trade show. Small runs (500+) welcome; 6-8 week lead time on new tooling.",
    createdBy: { displayName: "Demo User", email: "demo.user@altronic-llc.com" },
    createdAt: daysAgo(40),
    modifiedAt: daysAgo(12),
  },
  {
    id: 2,
    company: "Northgate Wire & Cable",
    website: "https://www.northgate-wire.example/harness",
    commodity: "Custom wire harnesses",
    contactName: "Priya Okafor",
    contactEmail: "",
    contactPhone: "(555) 010-4417",
    notes: "Called us. UL-listed shop, quoted samples free. Worth a look if harness capacity gets tight.",
    createdBy: { displayName: "Demo User", email: "demo.user@altronic-llc.com" },
    createdAt: daysAgo(18),
    modifiedAt: daysAgo(18),
  },
  {
    id: 3,
    company: "Kestrel Circuit Works",
    website: "",
    commodity: "PCB assembly",
    contactName: "",
    contactEmail: "sales@kestrel-circuits.example",
    contactPhone: "",
    notes: "",
    createdBy: null,
    createdAt: daysAgo(3),
    modifiedAt: daysAgo(3),
  },
];

/**
 * SAP quality notifications for the demo (Altronic-LLC/BusinessIT#84) —
 * INVENTED, shaped like `tbl_arc_vendor_qm_notifications` (every live row is
 * an HV vendor complaint). Arrow Electronics (103832) has one overdue, one
 * open and one completed; TTI (104054) one completed.
 */
export const MOCK_SAP_QM_NOTIFICATIONS: SapQmNotificationRow[] = [
  {
    NOTIFICATION: "200009101", NOTIF_TYPE_TEXT: "HOE_Vendor Complaint", SHORT_TEXT: "Wrong date code on reel",
    PRIORITY: "3", CREATED_ON: "2026-03-10T00:00:00Z", CREATED_BY: "QA_DEMO", REQUIRED_END: "2026-04-09T00:00:00Z",
    COMPLETED_ON: null, STATUS: "Outstanding", IS_OPEN: 1, DAYS_OPEN: 266, IS_OVERDUE: 1,
    VENDOR: "103832", VENDOR_NAME: "Arrow Electronics", PLANT: "4222", MATERIAL: "1004022100", BATCH: "",
    PO: "4500900101", PO_ITEM: "10", COMPLAINT_QTY: 500, RETURN_QTY: 500, QTY_UOM: "ST",
    LOADED_AT: "2026-12-01T05:30:00Z",
  },
  {
    NOTIFICATION: "200009144", NOTIF_TYPE_TEXT: "HOE_Vendor Complaint", SHORT_TEXT: "Capacitor out of tolerance",
    PRIORITY: "2", CREATED_ON: "2026-11-12T00:00:00Z", CREATED_BY: "QA_DEMO", REQUIRED_END: "2026-12-12T00:00:00Z",
    COMPLETED_ON: null, STATUS: "In process", IS_OPEN: 1, DAYS_OPEN: 19, IS_OVERDUE: 0,
    VENDOR: "103832", VENDOR_NAME: "Arrow Electronics", PLANT: "4222", MATERIAL: "1004022100", BATCH: "B0042",
    PO: "4500900188", PO_ITEM: "20", COMPLAINT_QTY: 40, RETURN_QTY: 0, QTY_UOM: "ST",
    LOADED_AT: "2026-12-01T05:30:00Z",
  },
  {
    NOTIFICATION: "200008870", NOTIF_TYPE_TEXT: "HOE_Vendor Complaint", SHORT_TEXT: "",
    PRIORITY: "", CREATED_ON: "2025-06-02T00:00:00Z", CREATED_BY: "QA_DEMO", REQUIRED_END: "2025-07-02T00:00:00Z",
    COMPLETED_ON: "2025-06-20T00:00:00Z", STATUS: "Completed", IS_OPEN: 0, DAYS_OPEN: 18, IS_OVERDUE: 0,
    VENDOR: "103832", VENDOR_NAME: "Arrow Electronics", PLANT: "4222", MATERIAL: "1001903300", BATCH: "",
    PO: "4500880012", PO_ITEM: "10", COMPLAINT_QTY: 12, RETURN_QTY: 12, QTY_UOM: "ST",
    LOADED_AT: "2026-12-01T05:30:00Z",
  },
  {
    NOTIFICATION: "200008912", NOTIF_TYPE_TEXT: "HOE_Vendor Complaint", SHORT_TEXT: "Damaged packaging",
    PRIORITY: "3", CREATED_ON: "2025-09-15T00:00:00Z", CREATED_BY: "QA_DEMO", REQUIRED_END: "2025-10-15T00:00:00Z",
    COMPLETED_ON: "2025-10-01T00:00:00Z", STATUS: "Completed", IS_OPEN: 0, DAYS_OPEN: 16, IS_OVERDUE: 0,
    VENDOR: "104054", VENDOR_NAME: "TTI, Inc.", PLANT: "4222", MATERIAL: "1002210400", BATCH: "",
    PO: "4500890050", PO_ITEM: "30", COMPLAINT_QTY: 200, RETURN_QTY: 0, QTY_UOM: "ST",
    LOADED_AT: "2026-12-01T05:30:00Z",
  },
];

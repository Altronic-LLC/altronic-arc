import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, ExternalLink, Eye, Globe, MapPin, Pencil, Plus, User, Users } from "lucide-react";
import { websiteHref, websiteLabel } from "@/lib/supplierColdCalls";
import {
  collectSupplierPeople,
  coreCompetencyOptions,
  useAddSupplierComment,
  useEditSupplierComment,
  useSetSupplierWatchers,
  useSupplier,
  useSupplierCategoryChoices,
  useSupplierCoreCompetencyChoices,
  useSuppliers,
  useUpdateSupplierAssignedBuyer,
  useUpdateSupplierDetails,
  useUpdateSupplierPointOfContact,
} from "@/hooks/useSuppliers";
import {
  collectSupplierContactPeople,
  useSupplierContactsFor,
} from "@/hooks/useSupplierContacts";
import { collectSupplierIssuePeople, useSupplierIssuesFor } from "@/hooks/useSupplierIssues";
import { useDirectoryPeople } from "@/hooks/useDirectory";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import type { Comment } from "@/types/task";
import { supplierCategoryAvailable } from "@/api/suppliers";
import {
  SUPPLIER_CATEGORIES,
  SUPPLIER_CORE_COMPETENCIES,
  SUPPLIER_PRIMARY_SUPPLY_FOCUSES,
  SUPPLIER_STATUSES,
} from "@/types/task";
import { mergePeople, personKey } from "@/lib/people";
import { supplierContactLabel } from "@/lib/supplierContactMapper";
import { supplierDisplayName } from "@/lib/supplierMapper";
import { FieldEditModal, type EditableFieldSpec } from "@/components/FieldEditModal";
import { PersonMultiField } from "@/components/PersonMultiField";
import { ChoiceSelect, MultiSelect, SingleSelect } from "@/components/SearchableSelect";
import { CommentComposer } from "@/components/CommentComposer";
import { CommentThread } from "@/components/CommentThread";
import { AttachmentsSection } from "@/components/AttachmentsSection";
import { useCommentFileUpload } from "@/hooks/useAttachments";
import { DetailTopBar } from "@/components/DetailTopBar";
import { LoadingTasks } from "@/components/LoadingTasks";
import { SupplierContactCard } from "@/components/SupplierContactCard";
import { SupplierContactFormModal } from "@/components/SupplierContactFormModal";
import { SupplierIssueCard } from "@/components/SupplierIssueCard";
import { SupplierIssueFormModal } from "@/components/SupplierIssueFormModal";
import { SupplierLogoEditor } from "@/components/SupplierLogoEditor";
import { SupplierClassChip, SupplierClassKey } from "@/components/SupplierClassChip";
import { SupplierMrbCard } from "@/components/SupplierMrbCard";
import { SupplierQmCard } from "@/components/SupplierQmCard";
import { SupplierDocumentsCard } from "@/components/SupplierDocumentsCard";
import { useSupplierPerformanceIndex } from "@/hooks/useSupplierPerformance";
import { supplierPerformanceFor } from "@/lib/supplierPerformance";
import { commentAudience } from "@/lib/people";

// =============================================================================
// One supplier — the SRM tool's "supplier 360" page. Details/Notes are a card
// each with its own Edit button; Assigned Buyer, Point of Contact and
// Watchers write immediately on pick, the same as a task's Assigned field.
// Contacts and Issues render as expandable cards scoped to this supplier —
// the same inline-card pattern Build Request Items use — because both need
// their own comment thread, watchers and attachments, which a quick-edit
// modal has no room for.
// =============================================================================

export function SupplierDetailView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const supplierId = id ? parseInt(id, 10) : null;
  // A screenshot pasted or dropped into a comment goes to the SAME
  // list-item attachment store as the Attachments card, so it survives a
  // refresh. Without this prop the composer discards it silently.
  const uploadCommentFile = useCommentFileUpload("supplier", supplierId);
  const { data: supplier, isLoading } = useSupplier(supplierId);
  const { data: suppliers = [] } = useSuppliers();
  const { data: liveCompetencies = SUPPLIER_CORE_COMPETENCIES } = useSupplierCoreCompetencyChoices();
  const { data: liveCategories = SUPPLIER_CATEGORIES } = useSupplierCategoryChoices();
  const currentUser = useCurrentUser();
  const directory = useDirectoryPeople();

  const updateDetails = useUpdateSupplierDetails();
  const updateAssignedBuyer = useUpdateSupplierAssignedBuyer();
  const updatePointOfContact = useUpdateSupplierPointOfContact();
  const setWatchers = useSetSupplierWatchers();
  const addComment = useAddSupplierComment();
  const editComment = useEditSupplierComment();

  const sapPerformance = useSupplierPerformanceIndex();
  const { data: contacts = [] } = useSupplierContactsFor(supplierId);
  const { data: issues = [] } = useSupplierIssuesFor(supplierId);

  // "Header" is the company's identity (name, BP number, address,
  // website) — its own Edit on the header. "Details" is the side panel's
  // Edit, and edits what the side panel shows (Teresa Yurcich-Shannon,
  // 2026-12-01: the side panel's Edit used to open the header fields).
  const [editingCard, setEditingCard] = useState<
    "Header" | "Details" | "Notes" | "Performance" | null
  >(null);
  const [showAddContact, setShowAddContact] = useState(false);
  const [showAddIssue, setShowAddIssue] = useState(false);

  const focusContactId = searchParams.get("contact") ? parseInt(searchParams.get("contact")!, 10) : null;
  const focusIssueId = searchParams.get("issue") ? parseInt(searchParams.get("issue")!, 10) : null;

  const allPeople = useMemo(
    () =>
      mergePeople(
        collectSupplierPeople(suppliers),
        collectSupplierContactPeople(contacts),
        collectSupplierIssuePeople(issues),
        directory,
      ),
    [suppliers, contacts, issues, directory],
  );

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-6 sm:px-6">
        <LoadingTasks noun="the supplier" />
      </div>
    );
  }

  if (!supplier) {
    return (
      <div className="mx-auto max-w-[1200px] px-4 py-10 text-center sm:px-6">
        <p className="text-sm text-fg-muted">That supplier doesn't exist.</p>
        <button
          onClick={() => navigate("/supply-chain/suppliers")}
          className="mt-3 text-sm text-accent underline-offset-2 hover:underline"
        >
          Back to Suppliers
        </button>
      </div>
    );
  }

  function handleAddComment(bodyHtml: string) {
    if (!supplier) return;
    // Returned, so a comment that fails to post goes back in the composer.
    return addComment.mutateAsync({
      id: supplier.id,
      comment: { authorName: currentUser.displayName, authorEmail: currentUser.email ?? "", bodyHtml },
    }).then(() => undefined);
  }

  async function handleEditComment(comment: Comment, newBodyHtml: string) {
    if (!supplier) return;
    await editComment.mutateAsync({
      id: supplier.id,
      target: { timestamp: comment.timestamp, authorEmail: comment.authorEmail },
      bodyHtml: newBodyHtml,
      previousBodyHtml: comment.bodyHtml,
    });
  }

  function handleWatcherToggle(p: (typeof allPeople)[number]) {
    if (!supplier) return;
    const key = personKey(p);
    const next = supplier.watchers.some((w) => personKey(w) === key)
      ? supplier.watchers.filter((w) => personKey(w) !== key)
      : [...supplier.watchers, p];
    setWatchers.mutate({ id: supplier.id, people: next });
  }

  const pointOfContact = supplier.pointOfContactId
    ? contacts.find((c) => c.id === supplier.pointOfContactId)
    : undefined;
  // The contact picker isn't scoped to just this supplier's contacts by the
  // API, but a point of contact should be — offer only this supplier's own.
  const supplierContacts = contacts.filter((c) => c.supplierId === supplier.id);
  // The primary point of contact leads the Contacts list (BusinessIT#83);
  // the rest keep their order.
  const orderedContacts = [...supplierContacts].sort(
    (a, b) =>
      Number(b.id === supplier.pointOfContactId) - Number(a.id === supplier.pointOfContactId),
  );
  const performance = supplierPerformanceFor(supplier, sapPerformance.index);

  return (
    <div className="mx-auto flex max-w-[1300px] flex-col gap-4 px-4 py-4 sm:px-6 sm:py-6">
      <DetailTopBar
          category="Suppliers"
          listTo="/supply-chain/suppliers"
          keepOpenLabel={supplierDisplayName(supplier)}
        />

      <div className="flex flex-wrap items-start gap-3">
        <SupplierLogoEditor supplier={supplier} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-xl font-semibold text-fg sm:text-2xl">
            {supplierDisplayName(supplier)}
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg-muted">
            <span>
              {supplier.businessPartnerNumber ? `BP #${supplier.businessPartnerNumber}` : "No BP number"}
            </span>
            <SupplierWebsite website={supplier.website} onAdd={() => setEditingCard("Header")} />
            {supplier.address && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{supplier.address}</span>
              </span>
            )}
          </div>
        </div>
        <EditButton label="Supplier" onClick={() => setEditingCard("Header")} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
                Notes
              </h2>
              <EditButton label="Notes" onClick={() => setEditingCard("Notes")} />
            </div>
            {supplier.notes ? (
              <p className="whitespace-pre-wrap text-sm text-fg">{supplier.notes}</p>
            ) : (
              <p className="text-sm text-fg-muted">Not set</p>
            )}
          </section>

          <ListSection
            icon={<Users className="h-4 w-4" />}
            title="Contacts"
            count={supplierContacts.length}
            onAdd={() => setShowAddContact(true)}
          >
            {supplierContacts.length === 0 ? (
              <EmptyRow>No contacts yet.</EmptyRow>
            ) : (
              <div className="flex flex-col gap-2 p-2">
                {orderedContacts.map((c) => (
                  <SupplierContactCard
                    key={c.id}
                    contact={c}
                    mentionCandidates={allPeople}
                    defaultExpanded={focusContactId === c.id}
                    isPrimary={supplier.pointOfContactId === c.id}
                    // Writes the SAME lookup as the side panel's picker, so
                    // the toggle and the picker can never disagree.
                    onPrimaryChange={(primary) =>
                      updatePointOfContact.mutate({
                        id: supplier.id,
                        contactId: primary ? c.id : null,
                      })
                    }
                    primaryPending={updatePointOfContact.isPending}
                    currentPrimaryLabel={pointOfContact ? supplierContactLabel(pointOfContact) : null}
                  />
                ))}
              </div>
            )}
          </ListSection>

          <ListSection
            icon={<AlertTriangle className="h-4 w-4" />}
            title="Issues"
            count={issues.length}
            onAdd={() => setShowAddIssue(true)}
          >
            {issues.length === 0 ? (
              <EmptyRow>No issues logged.</EmptyRow>
            ) : (
              <div className="flex flex-col gap-2 p-2">
                {issues.map((i) => (
                  <SupplierIssueCard
                    key={i.id}
                    issue={i}
                    mentionCandidates={allPeople}
                    defaultExpanded={focusIssueId === i.id}
                  />
                ))}
              </div>
            )}
          </ListSection>

          {/* SAP's quality notifications against this supplier, by BP
              number, from Fabric (BusinessIT#84). */}
          <SupplierQmCard supplier={supplier} />

          {/* MRB entries naming this supplier — Where Caused: Vendor first,
              the other categories below for reference (BusinessIT#84). */}
          <SupplierMrbCard supplier={supplier} suppliers={suppliers} />

          {/* NDA, W-9, … in the Supplier Documents library (Teresa
              Yurcich-Shannon, 2026-12-01). The list-item attachments stay
              below: files attached before the library, and comment files. */}
          <SupplierDocumentsCard supplier={supplier} />
          <AttachmentsSection parent="supplier" itemId={supplier.id} title="Other attachments" />

          <section className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <h2 className="mb-1 font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
              Comments
            </h2>
            <CommentComposer notifies={commentAudience(supplier.watchers, supplier.assignedBuyer)}
              draftKey={`supplier:${supplierId}`} onSubmit={handleAddComment} mentionablePeople={allPeople} uploadFile={uploadCommentFile} />
            <div className="mt-5">
              <CommentThread notifies={commentAudience(supplier.watchers, supplier.assignedBuyer)}
                uploadFile={uploadCommentFile}
                comments={supplier.comments}
                currentUserEmail={currentUser.email}
                currentUserName={currentUser.displayName}
                mentionablePeople={allPeople}
                onEdit={handleEditComment}
                onReply={handleAddComment}
                draftKey={`supplier:${supplierId}`}
              />
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between gap-2 border-b border-border pb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
              Details
            </span>
            <EditButton label="Details" onClick={() => setEditingCard("Details")} />
          </div>

          <SidebarField label="Status">
            <ChoiceSelect
              value={supplier.status ?? ""}
              onChange={(v) =>
                updateDetails.mutate({
                  current: supplier,
                  changed: { status: (v || null) as (typeof SUPPLIER_STATUSES)[number] | null },
                })
              }
              options={SUPPLIER_STATUSES}
              emptyLabel="Not set"
            />
          </SidebarField>

          {/* Category: one per supplier, saved on pick. Until the column
              exists (the one-time set-supplier-categories.ps1 load), say so rather than
              offer a picker whose save would be refused. */}
          <SidebarField label="Category">
            {supplierCategoryAvailable() ? (
              <ChoiceSelect
                value={supplier.category ?? ""}
                onChange={(v) =>
                  updateDetails.mutate({ current: supplier, changed: { category: v || null } })
                }
                options={coreCompetencyOptions(liveCategories, supplier.category ? [supplier.category] : [])}
                emptyLabel="Not set"
                searchPlaceholder="Search categories…"
              />
            ) : (
              <p className="text-xs text-fg-muted">Not set up in SharePoint yet.</p>
            )}
          </SidebarField>

          {/* The CoreCompetency column, shown as Sub-Category. Several per
              supplier, and NOT narrowed by the Category: the same
              Sub-Category belongs under many Categories. */}
          <SidebarField label="Sub-Category">
            <MultiSelect
              allLabel="Not set"
              searchPlaceholder="Search sub-categories…"
              options={coreCompetencyOptions(liveCompetencies, supplier.coreCompetencies).map((c) => ({
                value: c,
                label: c,
              }))}
              selected={supplier.coreCompetencies}
              onChange={(next) =>
                updateDetails.mutate({ current: supplier, changed: { coreCompetencies: next } })
              }
            />
          </SidebarField>

          <SidebarField label="Primary Supply Focus">
            <SidebarValue value={supplier.primarySupplyFocus} />
          </SidebarField>

          <SidebarField label="Panels Only">
            <p className="text-sm text-fg">{supplier.panelsOnly ? "Yes" : "No"}</p>
          </SidebarField>

          <SidebarField label="Supplier Score">
            <SidebarValue value={supplier.supplierScore} />
          </SidebarField>

          <SidebarField label="Supplier Identifier">
            <SidebarValue value={supplier.supplierIdentifier} />
          </SidebarField>

          <SidebarField label="Assigned Buyer" icon={<User className="h-3.5 w-3.5" />}>
            <SingleSelect
              allLabel="No buyer assigned"
              searchPlaceholder="Search people…"
              options={allPeople.map((p) => ({ value: personKey(p), label: p.displayName }))}
              selected={supplier.assignedBuyer ? personKey(supplier.assignedBuyer) : null}
              onChange={(key) => {
                const person = key ? allPeople.find((p) => personKey(p) === key) ?? null : null;
                updateAssignedBuyer.mutate({ id: supplier.id, person });
              }}
            />
          </SidebarField>

          <SidebarField label="Point of Contact" icon={<User className="h-3.5 w-3.5" />}>
            <SingleSelect
              allLabel="Not set"
              searchPlaceholder="Search contacts…"
              options={supplierContacts.map((c) => ({ value: String(c.id), label: supplierContactLabel(c) }))}
              selected={supplier.pointOfContactId ? String(supplier.pointOfContactId) : null}
              onChange={(v) =>
                updatePointOfContact.mutate({ id: supplier.id, contactId: v ? parseInt(v, 10) : null })
              }
            />
            {pointOfContact === undefined && supplier.pointOfContactId && (
              <p className="mt-1 text-[11px] text-fg-muted">Contact #{supplier.pointOfContactId}</p>
            )}
          </SidebarField>

          <SidebarField label="Watchers" icon={<Eye className="h-3.5 w-3.5" />}>
            <PersonMultiField
              value={supplier.watchers}
              allPeople={allPeople}
              onToggle={handleWatcherToggle}
              emptyLabel="Nobody is watching this supplier"
            />
          </SidebarField>

          {/* SAP's figures when SAP scores this supplier (Tim, 2026-10-22),
              read-only; otherwise the scores typed into ARC, with Edit
              scores. Always rendered, even with every score null — hiding it
              left a supplier with no scores nowhere to enter the first one
              (Ray, 2026-09-09). Nothing is shown as THE answer while SAP is
              still being asked, or ARC's older figures would flash first. */}
          <SidebarField label="Performance">
            {sapPerformance.loading ? (
              <p className="text-sm text-fg-muted">Checking SAP…</p>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-1 text-sm text-fg">
                  {performance.classification && (
                    <span>
                      Class: <SupplierClassChip classification={performance.classification} />
                    </span>
                  )}
                  <ScoreLine label="Supplier" value={performance.supplierPct} suffix="%" />
                  <ScoreLine label="Quality" value={performance.qualityPct} suffix="%" />
                  <ScoreLine label="Logistical" value={performance.logisticalPct} suffix="%" />
                  <ScoreLine label="All deliveries" value={performance.allDeliveries} />
                </div>
                {performance.classification && <SupplierClassKey />}
                {performance.source === "sap" ? (
                  <p className="mt-1.5 text-[11px] text-fg-muted">
                    From SAP{performance.periodYear !== null ? ` · ${performance.periodYear}` : ""}
                  </p>
                ) : (
                  <>
                    <p className="mt-1.5 text-[11px] text-fg-muted">
                      {sapPerformance.failure ?? "SAP has no figures for this supplier — these were entered in ARC."}
                    </p>
                    <button
                      type="button"
                      onClick={() => setEditingCard("Performance")}
                      className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-surface-2"
                    >
                      <Pencil className="h-3 w-3" />
                      Edit scores
                    </button>
                  </>
                )}
              </>
            )}
          </SidebarField>

          <div className="border-t border-border pt-3 text-[11px] text-fg-muted">
            Added {supplier.createdAt.toLocaleDateString()} · last edited{" "}
            {supplier.modifiedAt.toLocaleDateString()}
          </div>
        </aside>
      </div>

      {editingCard === "Header" && (
        <FieldEditModal
          title="Edit Supplier"
          fields={headerFields()}
          values={{
            companyName: supplier.companyName,
            businessPartnerNumber: supplier.businessPartnerNumber,
            address: supplier.address,
            website: supplier.website,
          }}
          onClose={() => setEditingCard(null)}
          onSave={(changed) => updateDetails.mutate({ current: supplier, changed })}
        />
      )}

      {editingCard === "Details" && (
        <FieldEditModal
          title="Edit Details"
          fields={detailsFields()}
          values={{
            supplierScore: supplier.supplierScore,
            supplierIdentifier: supplier.supplierIdentifier,
            primarySupplyFocus: supplier.primarySupplyFocus,
            // A real boolean column: "Yes" / "" is the YesNoField convention
            // for one, since blank IS false rather than "unanswered".
            panelsOnly: supplier.panelsOnly ? "Yes" : "",
          }}
          onClose={() => setEditingCard(null)}
          onSave={(changed) => {
            const { panelsOnly, ...rest } = changed;
            updateDetails.mutate({
              current: supplier,
              changed: {
                ...rest,
                // Only when the pill actually moved — the modal hands back
                // just the changed keys, and folding a boolean in
                // unconditionally would write it on every unrelated save.
                ...(panelsOnly !== undefined
                  ? { panelsOnly: panelsOnly.trim().toLowerCase() === "yes" }
                  : {}),
              },
            });
          }}
        />
      )}

      {editingCard === "Performance" && (
        <FieldEditModal
          title="Edit Performance"
          fields={performanceFields()}
          values={{
            supplierPerformanceRate: numberToInput(supplier.supplierPerformanceRate),
            qualityPerformance: numberToInput(supplier.qualityPerformance),
            logisticalPerformance: numberToInput(supplier.logisticalPerformance),
            allDeliveries: numberToInput(supplier.allDeliveries),
          }}
          onClose={() => setEditingCard(null)}
          onSave={(changed) =>
            updateDetails.mutate({
              current: supplier,
              // Every one of these is a NUMBER column, so each changed key is
              // converted back — and a cleared box becomes `null`, never 0.
              changed: Object.fromEntries(
                Object.entries(changed).map(([k, v]) => [k, inputToNumber(v)]),
              ),
            })
          }
        />
      )}

      {editingCard === "Notes" && (
        <FieldEditModal
          title="Edit Notes"
          fields={[{ key: "notes", label: "Notes", kind: "multiline" }]}
          values={{ notes: supplier.notes }}
          onClose={() => setEditingCard(null)}
          onSave={(changed) => updateDetails.mutate({ current: supplier, changed })}
        />
      )}

      {showAddContact && (
        <SupplierContactFormModal supplierId={supplier.id} onClose={() => setShowAddContact(false)} />
      )}
      {showAddIssue && (
        <SupplierIssueFormModal supplierId={supplier.id} onClose={() => setShowAddIssue(false)} />
      )}
    </div>
  );
}

/**
 * The supplier's website under its name: a link that opens in a new tab;
 * plain text when the column holds something that isn't a web address (four
 * live rows read "PERMANENTLY CLOSED", which is worth seeing); and an Add
 * website button, opening the Details editor, when it's blank.
 */
function SupplierWebsite({ website, onAdd }: { website: string; onAdd: () => void }) {
  const value = website.trim();
  if (!value) {
    return (
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1 text-accent underline-offset-2 hover:underline"
      >
        <Plus className="h-3.5 w-3.5" />
        Add website
      </button>
    );
  }
  const href = websiteHref(value);
  if (!href) {
    return (
      <span className="inline-flex items-center gap-1" title="Not a web address">
        <Globe className="h-3.5 w-3.5" />
        {value}
      </span>
    );
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={href}
      className="inline-flex min-w-0 items-center gap-1 text-accent underline-offset-2 hover:underline"
    >
      <Globe className="h-3.5 w-3.5 shrink-0" />
      <span className="truncate">{websiteLabel(href)}</span>
      <ExternalLink className="h-3 w-3 shrink-0" />
    </a>
  );
}

/** The header's Edit — who the supplier is. */
function headerFields(): EditableFieldSpec[] {
  return [
    { key: "companyName", label: "Company Name", kind: "text" },
    { key: "businessPartnerNumber", label: "Business Partner Number", kind: "text" },
    { key: "address", label: "Address", kind: "text" },
    { key: "website", label: "Website", kind: "text" },
  ];
}

/**
 * The side panel's Edit — the side-panel fields that aren't edited on the
 * spot. Status, Category, Sub-Category, Assigned Buyer, Point of Contact and
 * Watchers already save as they're picked.
 */
function detailsFields(): EditableFieldSpec[] {
  return [
    {
      key: "primarySupplyFocus",
      label: "Primary Supply Focus",
      // `suggest`, NOT `choice`: the SharePoint column is still unconfigured
      // (its only choice is the literal placeholder "Choice"), so a picker
      // would offer one meaningless option and nothing else. This accepts a
      // typed value and offers whatever the column currently holds, the same
      // treatment the CAD drawing log's text-columns-that-behave-like-choices
      // get. Swap it to `choice` + SUPPLIER_PRIMARY_SUPPLY_FOCUSES the day
      // Supply Chain configures real values.
      kind: "suggest",
      suggestions: [...SUPPLIER_PRIMARY_SUPPLY_FOCUSES],
    },
    { key: "panelsOnly", label: "Panels Only", kind: "boolean" },
    { key: "supplierScore", label: "Supplier Score", kind: "text" },
    { key: "supplierIdentifier", label: "Supplier Identifier", kind: "text" },
  ];
}

/** The four NUMBER columns on the Suppliers list. */
function performanceFields(): EditableFieldSpec[] {
  return [
    { key: "supplierPerformanceRate", label: "Supplier Performance Rate (%)", kind: "number" },
    { key: "qualityPerformance", label: "Quality Performance (%)", kind: "number" },
    // Reads "Logistical Performance"; the COLUMN behind it is the misspelled
    // `QualityPeformance`. The mapper owns that translation — see
    // supplierDetailsPatch.
    { key: "logisticalPerformance", label: "Logistical Performance (%)", kind: "number" },
    { key: "allDeliveries", label: "All Deliveries", kind: "number" },
  ];
}

/**
 * One performance figure. A `null` reads "Not recorded" rather than being
 * hidden or shown as 0 — the same "a value that IS set must never look
 * empty, and an unset one must never look like a zero" rule the CMMS asset
 * register applies to machine hours.
 */
function ScoreLine({
  label,
  value,
  suffix = "",
}: {
  label: string;
  value: number | null;
  suffix?: string;
}) {
  return (
    <span>
      {label}:{" "}
      {value === null ? (
        <span className="text-fg-muted">Not recorded</span>
      ) : (
        `${value}${suffix}`
      )}
    </span>
  );
}

/** `null` (never recorded) shows as an empty box, not "0". */
function numberToInput(value: number | null): string {
  return value === null ? "" : String(value);
}

/**
 * Back to a number — or `null` for a cleared box.
 *
 * Deliberately NOT `Number(v) || null`: that maps a genuine 0 to null. A
 * recorded zero and a never-recorded blank are different facts.
 */
function inputToNumber(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Edit ${label}`}
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-surface-2"
    >
      <Pencil className="h-3 w-3" />
      Edit
    </button>
  );
}

function ListSection({
  icon,
  title,
  count,
  onAdd,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  count: number;
  onAdd: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
          {icon}
          {title} ({count})
        </h2>
        <button
          onClick={onAdd}
          className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-surface-2"
        >
          <Plus className="h-3 w-3" />
          Add
        </button>
      </div>
      {children}
    </section>
  );
}

function EmptyRow({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-6 text-center text-sm text-fg-muted">{children}</div>;
}

/** A side-panel value, or "Not set" — never an empty gap. */
function SidebarValue({ value }: { value: string }) {
  return value.trim() ? (
    <p className="text-sm text-fg">{value}</p>
  ) : (
    <p className="text-sm text-fg-muted">Not set</p>
  );
}

function SidebarField({
  label,
  icon,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
        {icon}
        {label}
      </div>
      {children}
    </div>
  );
}

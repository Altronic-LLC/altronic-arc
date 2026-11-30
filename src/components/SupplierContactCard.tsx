import { useEffect, useRef, useState } from "react";
import { ChevronDown, Eye, Star, Trash2 } from "lucide-react";
import {
  SUPPLIER_CONTACT_CATEGORIES,
  SUPPLIER_CONTACT_STATUSES,
  type Comment,
  type Person,
  type SupplierContact,
} from "@/types/task";
import {
  useAddSupplierContactComment,
  useDeleteSupplierContact,
  useEditSupplierContactComment,
  useSetSupplierContactWatchers,
  useSupplierContactCategoryChoices,
  useUpdateSupplierContactFields,
} from "@/hooks/useSupplierContacts";
import { withCurrentChoice } from "@/api/columnChoices";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { supplierContactLabel } from "@/lib/supplierContactMapper";
import { PersonMultiField } from "./PersonMultiField";
import { ChoiceSelect } from "./SearchableSelect";
import { CommentComposer } from "./CommentComposer";
import { CommentThread } from "./CommentThread";
import { AttachmentsSection } from "./AttachmentsSection";
import { cn } from "@/lib/cn";
import { commentAudience } from "@/lib/people";

interface SupplierContactCardProps {
  contact: SupplierContact;
  mentionCandidates: Person[];
  /** Auto-expand (deep link ?contact=<id> from notification emails). */
  defaultExpanded?: boolean;
  /** This contact is its supplier's Point of Contact (the side panel's). */
  isPrimary?: boolean;
  /**
   * Makes this contact the supplier's Point of Contact, or clears it
   * (BusinessIT#83). Omitted = no toggle.
   */
  onPrimaryChange?: (primary: boolean) => void;
  /** The point-of-contact write is in flight — the toggle waits for it. */
  primaryPending?: boolean;
  /** Who turning the toggle on would replace, for the hint under it. */
  currentPrimaryLabel?: string | null;
}

/**
 * One contact on the Supplier detail page. Collapsed: a summary row.
 * Expanded: every field inline-editable, watchers, attachments, and the
 * contact's own comment thread — the same shape as `BuildRequestItemCard`.
 */
export function SupplierContactCard({
  contact,
  mentionCandidates,
  defaultExpanded = false,
  isPrimary = false,
  onPrimaryChange,
  primaryPending = false,
  currentPrimaryLabel = null,
}: SupplierContactCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const currentUser = useCurrentUser();
  const updateFields = useUpdateSupplierContactFields();
  const setWatchers = useSetSupplierContactWatchers();
  const deleteContact = useDeleteSupplierContact();
  const addComment = useAddSupplierContactComment();
  const editComment = useEditSupplierContactComment();
  const { data: liveCategories = SUPPLIER_CONTACT_CATEGORIES } = useSupplierContactCategoryChoices();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (defaultExpanded && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function patch(changed: Parameters<typeof updateFields.mutate>[0]["changed"]) {
    updateFields.mutate({ id: contact.id, changed });
  }

  function handleAddComment(bodyHtml: string) {
    // Returned, so a comment that fails to post goes back in the composer.
    return addComment.mutateAsync({
      id: contact.id,
      comment: { authorName: currentUser.displayName, authorEmail: currentUser.email ?? "", bodyHtml },
    }).then(() => undefined);
  }

  async function handleEditComment(comment: Comment, newBodyHtml: string) {
    await editComment.mutateAsync({
      id: contact.id,
      target: { timestamp: comment.timestamp, authorEmail: comment.authorEmail },
      bodyHtml: newBodyHtml,
      previousBodyHtml: comment.bodyHtml,
    });
  }

  function handleWatcherToggle(p: Person) {
    const key = (p.email ?? p.displayName).toLowerCase();
    const has = contact.watchers.some((w) => (w.email ?? w.displayName).toLowerCase() === key);
    const next = has
      ? contact.watchers.filter((w) => (w.email ?? w.displayName).toLowerCase() !== key)
      : [...contact.watchers, p];
    setWatchers.mutate({ id: contact.id, people: next });
  }

  return (
    <div
      ref={cardRef}
      className={cn(
        "rounded-lg border bg-surface transition-colors",
        expanded ? "border-accent/40" : "border-border hover:border-fg-muted",
      )}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 p-3 text-left sm:flex-nowrap"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-fg">{supplierContactLabel(contact)}</span>
            {isPrimary && (
              <span className="inline-flex items-center gap-1 rounded-sm border border-cooper-green/50 bg-cooper-green/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-fg">
                <Star className="h-3 w-3 fill-cooper-green text-cooper-green" aria-hidden />
                Primary contact
              </span>
            )}
            {contact.category && (
              <span className="inline-flex items-center rounded-sm border border-superior-blue/40 bg-superior-blue/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-fg">
                {contact.category}
              </span>
            )}
            {contact.status && (
              <span className="inline-flex items-center rounded-sm border border-border bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                {contact.status}
              </span>
            )}
          </div>
          <div className="mt-0.5 truncate text-sm text-fg-muted">
            {[contact.email, contact.phone].filter(Boolean).join(" · ") || "—"}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs text-fg-muted">
          {contact.comments.length > 0 && <span>{contact.comments.length} 💬</span>}
          <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
        </div>
      </button>

      {expanded && (
        <div className="border-t border-border p-3 sm:p-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_18rem]">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <InlineText label="First Name" value={contact.firstName} onSave={(v) => patch({ firstName: v })} />
                <InlineText label="Last Name" value={contact.lastName} onSave={(v) => patch({ lastName: v })} />
                <InlineText label="Email" value={contact.email} onSave={(v) => patch({ email: v })} />
                <InlineText label="Phone" value={contact.phone} onSave={(v) => patch({ phone: v })} />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold uppercase tracking-wider text-fg-muted">Category</span>
                  <ChoiceSelect
                    value={contact.category ?? ""}
                    onChange={(v) => patch({ category: v || null })}
                    options={withCurrentChoice(liveCategories, contact.category)}
                    emptyLabel="Not set"
                    ariaLabel="Category"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs">
                  <span className="font-semibold uppercase tracking-wider text-fg-muted">Status</span>
                  <ChoiceSelect
                    value={contact.status ?? ""}
                    onChange={(v) => patch({ status: (v || null) as SupplierContact["status"] })}
                    options={SUPPLIER_CONTACT_STATUSES}
                    emptyLabel="Not set"
                  />
                </label>
              </div>

              <TextAreaField
                label="Contact Notes"
                value={contact.contactNotes}
                onSave={(v) => patch({ contactNotes: v })}
              />

              <AttachmentsSection parent="supplierContact" itemId={contact.id} />

              <div>
                <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-muted">
                  Comments
                </h4>
                <CommentComposer notifies={commentAudience(contact.watchers)} onSubmit={handleAddComment} mentionablePeople={mentionCandidates} />
                <div className="mt-4">
                  <CommentThread notifies={commentAudience(contact.watchers)}
                    comments={contact.comments}
                    currentUserEmail={currentUser.email}
                    currentUserName={currentUser.displayName}
                    mentionablePeople={mentionCandidates}
                    onEdit={handleEditComment}
                    onReply={handleAddComment}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-4">
              {onPrimaryChange && (
                <PrimaryContactToggle
                  on={isPrimary}
                  pending={primaryPending}
                  replaces={currentPrimaryLabel}
                  onChange={onPrimaryChange}
                />
              )}

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-muted">
                  <Eye className="h-3.5 w-3.5" /> Watchers
                </div>
                <PersonMultiField
                  value={contact.watchers}
                  allPeople={mentionCandidates}
                  onToggle={handleWatcherToggle}
                  emptyLabel="Nobody is watching this contact"
                />
              </div>

              <button
                onClick={() => {
                  if (window.confirm(`Remove ${supplierContactLabel(contact)}?`)) {
                    deleteContact.mutate(contact.id);
                  }
                }}
                className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-fg-muted transition-colors hover:border-cooper-red hover:text-cooper-red"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove contact
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * "Primary point of contact" as a switch (BusinessIT#83). It writes the
 * SUPPLIER's Point of Contact lookup — the value the side panel's picker
 * sets — so the two can't disagree, and only one contact can be primary.
 */
function PrimaryContactToggle({
  on,
  pending,
  replaces,
  onChange,
}: {
  on: boolean;
  pending: boolean;
  replaces: string | null;
  onChange: (next: boolean) => void;
}) {
  const hint = on
    ? "Shown as the supplier's Point of Contact in the side panel."
    : replaces
      ? `Turning this on replaces ${replaces} as the supplier's Point of Contact.`
      : "Turning this on makes this the supplier's Point of Contact.";
  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-fg-muted">
        <Star className="h-3.5 w-3.5" /> Point of contact
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={pending}
        onClick={() => onChange(!on)}
        className="inline-flex items-center gap-2 text-sm text-fg disabled:cursor-wait disabled:opacity-60"
      >
        <span
          className={cn(
            "inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors",
            on ? "bg-cooper-green" : "bg-border",
          )}
        >
          <span
            className={cn(
              "h-4 w-4 rounded-full bg-white shadow-xs transition-transform",
              on && "translate-x-4",
            )}
          />
        </span>
        Primary point of contact
      </button>
      <p className="mt-1 text-[11px] text-fg-muted">{hint}</p>
    </div>
  );
}

function InlineText({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-semibold uppercase tracking-wider text-fg-muted">{label}</span>
      <input
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== value) onSave(draft);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setDraft(value);
        }}
        className="select"
      />
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onSave,
}: {
  label: string;
  value: string;
  onSave: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  return (
    <label className="flex flex-col gap-1 text-xs">
      <span className="font-semibold uppercase tracking-wider text-fg-muted">{label}</span>
      <textarea
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== value) onSave(draft);
        }}
        rows={2}
        className="w-full resize-y rounded-md border border-border bg-bg p-2.5 text-base text-fg placeholder:text-fg-muted focus:border-accent focus:outline-hidden focus:ring-2 focus:ring-accent/20 sm:text-sm"
      />
    </label>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2, User, X } from "lucide-react";
import { SUPPLIER_CONTACT_CATEGORIES, SUPPLIER_CONTACT_STATUSES } from "@/types/task";
import {
  useCreateSupplierContact,
  useSupplierContactCategoryChoices,
} from "@/hooks/useSupplierContacts";
import { useSuppliers, useUpdateSupplierPointOfContact } from "@/hooks/useSuppliers";
import { supplierDisplayName } from "@/lib/supplierMapper";
import { ChoiceSelect, SingleSelect } from "./SearchableSelect";
import { YES, YesNoField } from "./YesNoField";
import { useOverlayDismiss } from "./useOverlayDismiss";

// =============================================================================
// Add a Supplier Contact.
//
// The supplier (the list's `BPReference` lookup) is PICKABLE, not fixed. It
// still arrives prefilled from the supplier detail page — which is the only
// place this opens from today — but a contact keyed to the wrong supplier is
// invisible on every page that scopes by it, and re-pointing one meant editing
// the row in SharePoint (Ray, 2026-09-09). Required, because a contact with no
// BPReference belongs to no supplier and shows up nowhere.
//
// Created bare otherwise; notes, comments, watchers and attachments are filled
// in on the contact's own inline card.
//
// "Primary point of contact" (BusinessIT#83) sets the SUPPLIER's Point of
// Contact to the new contact, once it exists — a second write, so a refusal
// there costs only the setting (toasted by the hook), never the contact.
// =============================================================================

export function SupplierContactFormModal({
  supplierId: initialSupplierId,
  onClose,
}: {
  supplierId: number;
  onClose: () => void;
}) {
  const create = useCreateSupplierContact();
  const setPointOfContact = useUpdateSupplierPointOfContact();
  const { data: suppliers = [] } = useSuppliers();
  const [primary, setPrimary] = useState("");
  const busy = create.isPending || setPointOfContact.isPending;
  const [supplierId, setSupplierId] = useState(
    initialSupplierId ? String(initialSupplierId) : "",
  );
  const supplierOptions = useMemo(
    () => suppliers.map((s) => ({ value: String(s.id), label: supplierDisplayName(s) })),
    [suppliers],
  );
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const { data: categoryOptions = SUPPLIER_CONTACT_CATEGORIES } = useSupplierContactCategoryChoices();
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onClose();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const overlayDismiss = useOverlayDismiss(onClose, busy);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const name = [firstName, lastName].filter(Boolean).join(" ").trim();
    if (!name && !email.trim()) {
      setError("Give at least a name or an email — that's how a contact is found later.");
      return;
    }
    // A contact with no supplier is orphaned: every screen that lists contacts
    // scopes them by this lookup, so it would simply never appear again.
    if (!supplierId) {
      setError("Pick a supplier — a contact with no supplier won't show up anywhere.");
      return;
    }
    setError(null);
    const supplierIdNum = parseInt(supplierId, 10);
    let created;
    try {
      created = await create.mutateAsync({
        name,
        firstName,
        lastName,
        supplierId: supplierIdNum,
        email,
        phone,
        status: (status || null) as (typeof SUPPLIER_CONTACT_STATUSES)[number] | null,
        category: category || null,
        contactNotes: "",
        watchers: [],
      });
    } catch {
      setError("Couldn't add the contact — please retry.");
      return;
    }
    if (primary === YES) {
      try {
        await setPointOfContact.mutateAsync({ id: supplierIdNum, contactId: created.id });
      } catch {
        // The contact is real; the hook has already toasted why the point
        // of contact didn't change. Closing is right either way.
      }
    }
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center"
      {...overlayDismiss}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Add contact"
        onClick={(e) => e.stopPropagation()}
        className="my-4 w-full max-w-md rounded-lg border border-border bg-surface p-5 shadow-xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-display text-base font-semibold text-fg">
            <User className="h-4 w-4 text-accent" />
            Add contact
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close"
            className="rounded-md p-1 text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <FieldLabel label="Supplier">
            <SingleSelect
              selected={supplierId || null}
              onChange={(next) => setSupplierId(next ?? "")}
              options={supplierOptions}
              allLabel="Pick a supplier…"
              searchPlaceholder="Search suppliers…"
              disabled={busy}
              ariaLabel="Supplier"
            />
          </FieldLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldLabel label="First Name">
              <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="input" disabled={busy} />
            </FieldLabel>
            <FieldLabel label="Last Name">
              <input value={lastName} onChange={(e) => setLastName(e.target.value)} className="input" disabled={busy} />
            </FieldLabel>
          </div>
          <FieldLabel label="Category">
            <ChoiceSelect
              value={category}
              onChange={setCategory}
              options={categoryOptions}
              emptyLabel="Not set"
              disabled={busy}
              ariaLabel="Category"
            />
          </FieldLabel>
          <FieldLabel label="Email">
            <input ref={emailRef} value={email} onChange={(e) => setEmail(e.target.value)} className="input" disabled={busy} />
          </FieldLabel>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <FieldLabel label="Phone">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" disabled={busy} />
            </FieldLabel>
            <FieldLabel label="Status">
              <ChoiceSelect
                value={status}
                onChange={setStatus}
                options={SUPPLIER_CONTACT_STATUSES}
                emptyLabel="Not set"
                disabled={busy}
              />
            </FieldLabel>
          </div>
          {/* A div, not a <label>: the pills carry their own labels. */}
          <div>
            <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
              Primary point of contact
            </span>
            <YesNoField
              label="Primary point of contact"
              name="supplier-contact-primary"
              value={primary}
              onChange={setPrimary}
              disabled={busy}
            />
            <p className="mt-1 text-[11px] text-fg-muted">
              Yes makes this the supplier's Point of Contact in the side panel, replacing any set now.
            </p>
          </div>

          {error && <p className="text-sm text-cooper-red">{error}</p>}

          <div className="mt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="rounded-md border border-border bg-surface px-4 py-1.5 text-sm font-medium text-fg transition-colors hover:bg-surface-2 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-1.5 text-sm font-medium text-white shadow-xs transition-colors hover:bg-accent/90 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Add
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FieldLabel({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
        {label}
      </span>
      {children}
    </label>
  );
}

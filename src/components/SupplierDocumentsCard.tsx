import { useRef, useState } from "react";
import {
  Download,
  ExternalLink,
  FileText,
  FolderInput,
  FolderOpen,
  Loader2,
  Lock,
  Pencil,
  Trash2,
  Upload,
} from "lucide-react";
import type { Supplier } from "@/types/task";
import type { DriveEntry } from "@/api/projectFiles";
import { formatBytes } from "@/api/projectFiles";
import { downloadSupplierDocument, SupplierDocumentsNotSetUpError } from "@/api/supplierDocuments";
import { SUPPLIER_DOCUMENTS_CONFIGURED } from "@/api/config";
import {
  useAddSupplierDocuments,
  useDeleteSupplierDocument,
  useMoveSupplierDocument,
  useRenameSupplierDocument,
  useSupplierDocuments,
} from "@/hooks/useSupplierDocuments";
import {
  RESTRICTED_SLOT,
  type SupplierDocumentLabel,
  type SupplierDocumentSlot,
} from "@/lib/supplierDocuments";
import { isAccessDeniedError } from "@/lib/listAccess";
import { cn } from "@/lib/cn";
import { useFileDrop } from "./useFileDrop";
import { pushToast } from "./Toast";

// =============================================================================
// A supplier's documents — NDA, W-9, Liability Certification, Quality
// Certifications, Miscellaneous — kept in the Supplier Documents library on
// the PMO site (Teresa Yurcich-Shannon, 2026-12-01). Each slot is a folder
// inside the supplier's folder; Add, drop, download, rename, move to another
// slot, remove. Who can open the library is its own SharePoint permission,
// so somebody it leaves out is told so here, and nothing else on the page is
// affected. W-9s are in the library's locked top-level W-9 folder (Supply
// Chain and Accounting): for anyone else the W-9 slot says so and offers
// nothing to add.
// =============================================================================

export function SupplierDocumentsCard({ supplier }: { supplier: Supplier }) {
  const docs = useSupplierDocuments(supplier);
  const folder = docs.data?.folder ?? null;

  return (
    <section
      aria-label="Documents"
      className="overflow-hidden rounded-xl border border-border bg-surface"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
          <FolderOpen className="h-4 w-4" />
          Documents
        </h2>
        {folder && (
          <a
            href={folder.webUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-accent underline-offset-2 hover:underline"
          >
            Open in SharePoint
            <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>

      <div className="p-4">
        {!SUPPLIER_DOCUMENTS_CONFIGURED || docs.error instanceof SupplierDocumentsNotSetUpError ? (
          <p className="text-sm text-fg-muted">
            The Supplier Documents library isn't set up in ARC yet.
          </p>
        ) : docs.isLoading ? (
          <p className="text-sm text-fg-muted">Loading documents…</p>
        ) : docs.error ? (
          isAccessDeniedError(docs.error) ? (
            <p className="text-sm text-fg-muted">
              You don't have access to the Supplier Documents library. Ask an admin if you need
              to see this supplier's documents.
            </p>
          ) : (
            <div className="text-sm text-fg-muted">
              Couldn't load this supplier's documents.{" "}
              <button
                type="button"
                onClick={() => void docs.refetch()}
                className="text-accent underline-offset-2 hover:underline"
              >
                Try again
              </button>
            </div>
          )
        ) : (
          <div className="flex flex-col gap-3">
            {(docs.data?.slots ?? []).map((slot) => (
              <SlotSection
                key={slot.label}
                supplier={supplier}
                slot={slot}
                moveTargets={(docs.data?.slots ?? [])
                  .filter((s) => s.available && s.label !== slot.label)
                  .map((s) => s.label)}
              />
            ))}
            {(docs.data?.otherFolders.length ?? 0) > 0 && (
              <p className="text-xs text-fg-muted">
                Also in this supplier's folder:{" "}
                {docs.data!.otherFolders.map((f, i) => (
                  <span key={f.id}>
                    {i > 0 && ", "}
                    <a
                      href={f.webUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-accent underline-offset-2 hover:underline"
                    >
                      {f.name}
                    </a>
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function SlotSection({
  supplier,
  slot,
  moveTargets,
}: {
  supplier: Supplier;
  slot: SupplierDocumentSlot;
  moveTargets: SupplierDocumentLabel[];
}) {
  const input = useRef<HTMLInputElement>(null);
  const add = useAddSupplierDocuments(supplier);
  const uploading = add.isPending;
  const restricted = slot.label === RESTRICTED_SLOT;
  const { dragging, dropProps } = useFileDrop(
    (files) => add.mutate({ label: slot.label, files }),
    uploading || !slot.available,
  );

  if (!slot.available) {
    return (
      <section aria-label={slot.label}>
        <h3 className="mb-1 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-fg-muted">
          <Lock className="h-3 w-3" />
          {slot.label}
        </h3>
        <p className="rounded-md border border-dashed border-border px-2.5 py-1.5 text-xs text-fg-muted">
          W-9s are kept in a restricted folder for Supply Chain and Accounting. You don't have
          access to it, or it hasn't been set up yet.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label={slot.label}
      {...dropProps}
      className={cn("rounded-lg", dragging && "ring-2 ring-accent/30")}
    >
      <div className="mb-1 flex items-center justify-between gap-2">
        <h3
          className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-fg-muted"
          title={restricted ? "Only Supply Chain and Accounting can open W-9s" : undefined}
        >
          {restricted && <Lock className="h-3 w-3" />}
          {slot.label} ({slot.files.length})
        </h3>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={uploading}
          aria-label={`Add ${slot.label}`}
          className="inline-flex items-center gap-1 text-xs text-accent hover:underline disabled:opacity-50"
        >
          {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
          {uploading ? "Uploading…" : "Add"}
        </button>
        <input
          ref={input}
          type="file"
          multiple
          className="hidden"
          aria-hidden
          tabIndex={-1}
          data-slot={slot.label}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length) add.mutate({ label: slot.label, files });
          }}
        />
      </div>
      {slot.files.length === 0 ? (
        <p className="rounded-md border border-dashed border-border px-2.5 py-1.5 text-xs text-fg-muted">
          {dragging ? `Drop to add to ${slot.label}` : "None yet."}
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {slot.files.map((file) => (
            <DocumentRow
              key={file.id}
              supplier={supplier}
              slot={slot.label}
              file={file}
              moveTargets={moveTargets}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function DocumentRow({
  supplier,
  slot,
  file,
  moveTargets,
}: {
  supplier: Supplier;
  slot: SupplierDocumentLabel;
  file: DriveEntry;
  moveTargets: SupplierDocumentLabel[];
}) {
  const [downloading, setDownloading] = useState(false);
  const [moving, setMoving] = useState(false);
  const move = useMoveSupplierDocument(supplier);
  const rename = useRenameSupplierDocument(supplier);
  const remove = useDeleteSupplierDocument(supplier);
  const busy = move.isPending || rename.isPending || remove.isPending;

  async function handleDownload() {
    setDownloading(true);
    try {
      const blob = await downloadSupplierDocument(file.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Not revoked at once — some browsers start the save asynchronously.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (err) {
      pushToast({ variant: "error", message: `Couldn't download "${file.name}". ${(err as Error).message}` });
    } finally {
      setDownloading(false);
    }
  }

  function handleRename() {
    const next = window.prompt("Rename this file", file.name);
    if (next === null) return;
    const name = next.trim();
    if (!name || name === file.name) return;
    rename.mutate({ itemId: file.id, name, currentName: file.name });
  }

  function handleRemove() {
    if (window.confirm(`Remove "${file.name}" from this supplier's ${slot}?`)) {
      remove.mutate({ itemId: file.id, name: file.name });
    }
  }

  const iconButton =
    "text-fg-muted hover:text-fg disabled:opacity-50";

  return (
    <li className="rounded-md border border-border bg-surface-2 px-2.5 py-1.5 text-sm">
      <div className="flex items-center gap-2">
        <FileText className="h-4 w-4 shrink-0 text-fg-muted" />
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          title={file.name}
          className="min-w-0 flex-1 truncate text-left text-fg hover:text-accent hover:underline disabled:opacity-70"
        >
          {file.name}
        </button>
        <span className="hidden shrink-0 text-xs text-fg-muted sm:inline">{formatBytes(file.size)}</span>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          aria-label={`Download ${file.name}`}
          title="Download"
          className={iconButton}
        >
          {downloading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={handleRename}
          disabled={busy}
          aria-label={`Rename ${file.name}`}
          title="Rename"
          className={iconButton}
        >
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setMoving((m) => !m)}
          disabled={busy}
          aria-label={`Move ${file.name}`}
          aria-expanded={moving}
          title="Move to another slot"
          className={iconButton}
        >
          <FolderInput className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={handleRemove}
          disabled={busy}
          aria-label={`Remove ${file.name}`}
          title="Remove"
          className="text-fg-muted hover:text-cooper-red disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {moving && (
        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-fg-muted">Move to:</span>
          {moveTargets.map((label) => (
            <button
              key={label}
              type="button"
              disabled={busy}
              onClick={() => {
                // Out of W-9 means out of the locked folder: everyone in PMO can read it then.
                if (
                  slot === RESTRICTED_SLOT &&
                  !window.confirm(
                    `Move "${file.name}" out of W-9? Everyone in PMO will be able to open it in ${label}.`,
                  )
                ) {
                  return;
                }
                setMoving(false);
                move.mutate({ itemId: file.id, name: file.name, label });
              }}
              className="rounded-full border border-border bg-surface px-2 py-0.5 text-fg hover:border-fg-muted disabled:opacity-50"
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </li>
  );
}

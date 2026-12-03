import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addSupplierDocument,
  deleteSupplierDocument,
  moveSupplierDocument,
  readSupplierDocuments,
  renameSupplierDocument,
} from "@/api/supplierDocuments";
import { SUPPLIER_DOCUMENTS_CONFIGURED } from "@/api/config";
import type { Supplier } from "@/types/task";
import type { SupplierDocumentLabel } from "@/lib/supplierDocuments";
import { describeListWriteFailure } from "@/lib/listWriteErrors";
import { pushToast } from "@/components/Toast";
import { NO_EDIT_FAILURE_EMAIL } from "@/api/editFailureReport";

// =============================================================================
// A supplier's documents (lib/supplierDocuments.ts, api/supplierDocuments.ts).
// One query per supplier; every write refreshes it. No role gate: anyone who
// can open the library can change it, and the LIBRARY's SharePoint
// permissions decide who that is.
// =============================================================================

export const supplierDocumentsKey = (supplierId: number) => ["supplierDocuments", supplierId] as const;

const SITE = "Supplier Documents library";

export function useSupplierDocuments(supplier: Supplier | null | undefined) {
  return useQuery({
    queryKey: supplierDocumentsKey(supplier?.id ?? 0),
    queryFn: () => readSupplierDocuments(supplier!),
    enabled: !!supplier && SUPPLIER_DOCUMENTS_CONFIGURED,
    staleTime: 60_000,
  });
}

function useRefresh(supplierId: number) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: supplierDocumentsKey(supplierId) });
}

/**
 * Upload several files into one slot, ONE AT A TIME — the slot folder is made
 * by the first, and two at once would both try to make it. One failure
 * doesn't stop the rest; each is toasted.
 */
export function useAddSupplierDocuments(supplier: Supplier) {
  const refresh = useRefresh(supplier.id);
  return useMutation({
    meta: NO_EDIT_FAILURE_EMAIL,
    mutationFn: async ({ label, files }: { label: SupplierDocumentLabel; files: File[] }) => {
      let added = 0;
      for (const file of files) {
        try {
          await addSupplierDocument(supplier, label, file);
          added++;
        } catch (err) {
          pushToast({
            variant: "error",
            message: `"${file.name}" wasn't added. ${describeListWriteFailure(err, {
              action: `add "${file.name}" to ${label}`,
              site: SITE,
              permission: "adding files",
            })}`,
          });
        }
      }
      return added;
    },
    onSettled: () => refresh(),
  });
}

export function useMoveSupplierDocument(supplier: Supplier) {
  const refresh = useRefresh(supplier.id);
  return useMutation({
    meta: NO_EDIT_FAILURE_EMAIL,
    mutationFn: ({ itemId, label }: { itemId: string; name: string; label: SupplierDocumentLabel }) =>
      moveSupplierDocument(supplier, itemId, label),
    onSuccess: (_moved, { name, label }) => pushToast({ message: `Moved "${name}" to ${label}.` }),
    onError: (err, { name, label }) =>
      pushToast({
        variant: "error",
        message: describeListWriteFailure(err, {
          action: `move "${name}" to ${label}`,
          site: SITE,
          permission: "editing",
        }),
      }),
    onSettled: () => refresh(),
  });
}

export function useRenameSupplierDocument(supplier: Supplier) {
  const refresh = useRefresh(supplier.id);
  return useMutation({
    meta: NO_EDIT_FAILURE_EMAIL,
    mutationFn: ({ itemId, name, currentName }: { itemId: string; name: string; currentName: string }) =>
      renameSupplierDocument(itemId, name, currentName),
    onError: (err, { currentName }) =>
      pushToast({
        variant: "error",
        message: describeListWriteFailure(err, {
          action: `rename "${currentName}"`,
          site: SITE,
          permission: "editing",
        }),
      }),
    onSettled: () => refresh(),
  });
}

export function useDeleteSupplierDocument(supplier: Supplier) {
  const refresh = useRefresh(supplier.id);
  return useMutation({
    meta: NO_EDIT_FAILURE_EMAIL,
    mutationFn: ({ itemId }: { itemId: string; name: string }) => deleteSupplierDocument(itemId),
    onSuccess: (_r, { name }) =>
      pushToast({ message: `Removed "${name}". It's in the site's recycle bin for 93 days.` }),
    onError: (err, { name }) =>
      pushToast({
        variant: "error",
        message: describeListWriteFailure(err, { action: `remove "${name}"`, site: SITE }),
      }),
    onSettled: () => refresh(),
  });
}

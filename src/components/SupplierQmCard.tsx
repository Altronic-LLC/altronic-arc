import { useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import type { Supplier } from "@/types/task";
import { useSupplierQmNotifications } from "@/hooks/useSupplierQmNotifications";
import { useSortableTable } from "@/hooks/useSortableTable";
import { SortableHeader } from "@/components/SortableTableHeader";
import { dayLabel, type SortColumn } from "@/lib/tableSort";
import {
  formatQmDate,
  qmNotificationsFor,
  qmStateRank,
  qmStateWord,
  qmStatusDetail,
  qmStatusLabel,
  summarizeQm,
  type SapQmNotification,
} from "@/lib/supplierQmNotifications";
import { cn } from "@/lib/cn";

// =============================================================================
// SAP quality notifications raised against this supplier
// (Altronic-LLC/BusinessIT#84 — Alex: "are quality notifications linked into
// the SRM tool?"). Read from Fabric (`tbl_arc_vendor_qm_notifications`),
// matched on the supplier's BP number, reloaded nightly. Read-only: a
// notification is worked in SAP.
// =============================================================================

/** Rows shown before "Show all". */
export const SUPPLIER_QM_INITIAL_ROWS = 25;

const DATE_SPAN = 1e13;

function quantity(n: SapQmNotification): string {
  if (n.complaintQty === null) return "";
  const qty = n.complaintQty.toLocaleString();
  return n.unit ? `${qty} ${n.unit}` : qty;
}

const COLUMNS: SortColumn<SapQmNotification>[] = [
  {
    key: "status",
    label: "Status",
    kind: "number",
    // Overdue, open, closed — then newest first inside each.
    value: (n) => (n.isOpen ? (n.isOverdue ? "Overdue" : "Open") : "Closed"),
    sortValue: (n) => qmStateRank(n) * DATE_SPAN - (n.createdOn?.getTime() ?? 0),
  },
  {
    // The created date sits under the number, so this sorts by it.
    key: "notification",
    label: "Notification",
    kind: "date",
    value: (n) => n.notification,
    sortValue: (n) => n.createdOn,
    noFilter: true,
  },
  { key: "shortText", label: "Description", value: (n) => n.shortText, noFilter: true },
  { key: "material", label: "Material", value: (n) => n.material },
  { key: "po", label: "PO", value: (n) => n.po, noFilter: true },
  {
    key: "qty",
    label: "Qty",
    kind: "number",
    value: quantity,
    sortValue: (n) => n.complaintQty,
    noFilter: true,
  },
  {
    key: "requiredEnd",
    label: "Due",
    kind: "date",
    value: (n) => dayLabel(n.requiredEnd),
    sortValue: (n) => n.requiredEnd,
    noFilter: true,
  },
];

export function SupplierQmCard({ supplier }: { supplier: Supplier }) {
  const qm = useSupplierQmNotifications();
  const notifications = useMemo(
    () => (qm.index ? qmNotificationsFor(qm.index, supplier.businessPartnerNumber) : []),
    [qm.index, supplier.businessPartnerNumber],
  );
  const summary = summarizeQm(notifications);

  return (
    <section aria-label="Quality notifications" className="overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border bg-surface-2 px-4 py-2.5">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
          <ShieldAlert className="h-4 w-4" />
          Quality notifications ({notifications.length})
        </h2>
        {notifications.length > 0 && (
          <p className="text-xs text-fg-muted">
            {summary.open} open
            {summary.overdue > 0 && (
              <>
                {" · "}
                <span className="font-semibold text-fg">{summary.overdue} overdue</span>
              </>
            )}
          </p>
        )}
      </div>

      {qm.loading ? (
        <p className="px-4 py-4 text-sm text-fg-muted">Checking SAP…</p>
      ) : qm.failure ? (
        <div className="px-4 py-4 text-sm text-fg-muted">
          {qm.failure}{" "}
          <button
            type="button"
            onClick={() => void qm.refetch()}
            className="text-accent underline-offset-2 hover:underline"
          >
            Try again
          </button>
        </div>
      ) : !supplier.businessPartnerNumber.trim() ? (
        <p className="px-4 py-4 text-sm text-fg-muted">
          This supplier has no BP number, so its SAP quality notifications can't be found.
        </p>
      ) : notifications.length === 0 ? (
        <p className="px-4 py-4 text-sm text-fg-muted">SAP has no quality notifications for this supplier.</p>
      ) : (
        <QmTable notifications={notifications} />
      )}

      {!qm.loading && !qm.failure && (
        <p className="border-t border-border px-4 py-2 text-[11px] text-fg-muted">
          From SAP{qm.loadedOn ? ` · loaded ${formatQmDate(qm.loadedOn)}` : ""} · refreshed nightly. Work a
          notification in SAP.
        </p>
      )}
    </section>
  );
}

function QmTable({ notifications }: { notifications: SapQmNotification[] }) {
  const [showAll, setShowAll] = useState(false);
  const table = useSortableTable({
    rows: notifications,
    columns: COLUMNS,
    stableKey: (n) => Number(n.notification) || 0,
    initialKey: "status",
    initialDirection: "asc",
  });
  const shown = showAll ? table.rows : table.rows.slice(0, SUPPLIER_QM_INITIAL_ROWS);

  return (
    <>
      {/* Cards on a phone, the table from `sm`. jsdom renders both. */}
      <div className="divide-y divide-border sm:hidden" data-testid="supplier-qm-cards">
        {shown.map((n) => (
          <div key={n.notification} className="flex flex-col gap-1 px-4 py-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-fg">{n.notification}</span>
              <QmStatusChip n={n} />
            </div>
            {n.shortText && <p className="text-fg">{n.shortText}</p>}
            <p className="text-xs text-fg-muted">
              Created {formatQmDate(n.createdOn)}
              {n.material && ` · ${n.material}`}
              {n.po && ` · PO ${n.po}`}
              {quantity(n) && ` · ${quantity(n)}`}
            </p>
          </div>
        ))}
      </div>
      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-2 text-[11px] uppercase tracking-wider text-fg-muted">
            <tr>
              {COLUMNS.map((c) => (
                <SortableHeader
                  key={c.key}
                  label={c.label}
                  className={cn(
                    "px-3",
                    c.key === "shortText" && "w-full",
                    c.key === "po" && "hidden 2xl:table-cell",
                  )}
                  {...table.headerProps(c.key)}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((n) => (
              <tr key={n.notification} className="border-t border-border">
                <td className="whitespace-nowrap px-3 py-2">
                  <QmStatusChip n={n} short />
                  <div className="mt-0.5 text-[11px] text-fg-muted">{qmStatusDetail(n)}</div>
                </td>
                <td className="whitespace-nowrap px-3 py-2">
                  <div className="font-medium text-fg">{n.notification}</div>
                  <div className="text-[11px] text-fg-muted">Created {formatQmDate(n.createdOn)}</div>
                </td>
                <td className="max-w-0 truncate px-3 py-2 text-fg" title={n.shortText}>
                  {n.shortText || <span className="text-fg-muted">—</span>}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-fg-muted">{n.material}</td>
                <td className="hidden whitespace-nowrap px-3 py-2 text-fg-muted 2xl:table-cell">{n.po}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-fg-muted">{quantity(n)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-fg-muted">{formatQmDate(n.requiredEnd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length < table.rows.length && (
        <div className="border-t border-border px-3 py-2 text-center">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-xs text-accent underline-offset-2 hover:underline"
          >
            Showing {shown.length} of {table.rows.length} — show all
          </button>
        </div>
      )}
    </>
  );
}

/**
 * The state as words, a tint behind it only — colour is never the only
 * carrier. Overdue is red, open amber, closed neutral.
 */
function QmStatusChip({ n, short = false }: { n: SapQmNotification; short?: boolean }) {
  const tone = !n.isOpen
    ? "border-border text-fg-muted"
    : n.isOverdue
      ? "border-cooper-red/40 bg-cooper-red/10 text-fg"
      : "border-ajax-yellow/50 bg-ajax-yellow/15 text-fg";
  return (
    <span
      className={cn("inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium", tone)}
      title={qmStatusLabel(n)}
    >
      {short ? qmStateWord(n) : qmStatusLabel(n)}
    </span>
  );
}

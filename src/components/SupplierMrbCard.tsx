import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ClipboardX, Info } from "lucide-react";
import type { MrbEntry, Supplier } from "@/types/task";
import { useMrbEntries } from "@/hooks/useMrb";
import { useSortableTable } from "@/hooks/useSortableTable";
import { SortableHeader } from "@/components/SortableTableHeader";
import { ListAccessNotice } from "@/components/ListAccessNotice";
import { MrbArchiveChip, MrbDispositionChip } from "@/components/mrbAtoms";
import {
  formatMoney,
  formatQuantity,
  isArchivedMrbEntry,
} from "@/lib/mrbMapper";
import { MRB_FIELD_BY_KEY } from "@/lib/mrbFields";
import { isAccessDeniedError } from "@/lib/listAccess";
import { formatSpDate } from "@/lib/spDates";
import { dayLabel, type SortColumn } from "@/lib/tableSort";
import {
  mrbForSupplier,
  summarizeMrb,
  supplierMatcher,
  whereCausedRank,
  type SupplierMrbSummary,
} from "@/lib/supplierMrb";
import { cn } from "@/lib/cn";

// =============================================================================
// MRB entries on a supplier's page (Altronic-LLC/BusinessIT#84).
//
// Two tables: entries whose Where Caused is **Vendor** first — the ones that
// are about this supplier's quality — then every other category below, for
// reference (handling damage, operator error and the rest still name the
// vendor whose part it was). The matching rules are in lib/supplierMrb.ts:
// MRB Data has no link to the Suppliers List, so an entry is matched by the
// BP number its vendor name starts with, or by the name.
//
// Reading only — an entry is opened in the MRB register to change it.
// =============================================================================

/** Rows each table shows before "Show all" — a supplier can have 200+. */
export const SUPPLIER_MRB_INITIAL_ROWS = 25;

/** A sort value that keeps a later date first inside one category. */
const DATE_SPAN = 1e13;

function baseColumns(): SortColumn<MrbEntry>[] {
  return [
    {
      key: "mrbDate",
      label: "MRB Date",
      kind: "date",
      value: (e) => dayLabel(e.mrbDate),
      sortValue: (e) => e.mrbDate,
    },
    { key: "sapNumber", label: "SAP Number", value: (e) => e.sapNumber },
    {
      key: "oldPartNumber",
      label: MRB_FIELD_BY_KEY.oldPartNumber.label,
      value: (e) => e.oldPartNumber,
    },
    {
      key: "description",
      label: "Description",
      value: (e) => e.description || e.reason,
      noFilter: true,
    },
    {
      key: "quantity",
      label: "Qty",
      kind: "number",
      value: (e) => formatQuantity(e.quantity),
      sortValue: (e) => e.quantity,
    },
    {
      key: "pricePerIssue",
      label: "Cost",
      kind: "number",
      value: (e) => formatMoney(e.pricePerIssue),
      sortValue: (e) => e.pricePerIssue,
      noFilter: true,
    },
    { key: "disposition", label: "Disposition", value: (e) => e.disposition || "Not decided" },
  ];
}

const VENDOR_COLUMNS = baseColumns();

/**
 * The reference table adds Where Caused, and opens sorted by it: the
 * declared categories in order (Handling, Operator Error, Documentation),
 * then the legacy Unclassified rows, then blank — newest first inside each.
 */
const OTHER_COLUMNS: SortColumn<MrbEntry>[] = [
  {
    key: "whereCaused",
    label: "Where Caused",
    kind: "number",
    value: (e) => e.whereCaused.trim() || "Not classified",
    sortValue: (e) =>
      whereCausedRank(e.whereCaused) * DATE_SPAN + (DATE_SPAN - (e.mrbDate?.getTime() ?? 0)),
  },
  ...baseColumns(),
];

export function SupplierMrbCard({
  supplier,
  suppliers,
}: {
  supplier: Supplier;
  /** Every supplier — needed so a name shared by two matches neither. */
  suppliers: Supplier[];
}) {
  const { data: entries = [], isLoading, error, refetch } = useMrbEntries();
  const match = useMemo(
    () => supplierMatcher(suppliers.length > 0 ? suppliers : [supplier]),
    [suppliers, supplier],
  );
  const found = useMemo(
    () => mrbForSupplier(entries, supplier.id, match),
    [entries, supplier.id, match],
  );
  const total = found.vendorCaused.length + found.other.length;

  return (
    <section
      className="overflow-hidden rounded-xl border border-border bg-surface"
      aria-label="MRB entries"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-2 px-4 py-2.5">
        <h2 className="flex items-center gap-1.5 font-display text-sm font-semibold uppercase tracking-wider text-fg-muted">
          <ClipboardX className="h-4 w-4" />
          MRB{isLoading || error ? "" : ` (${total})`}
        </h2>
        <Link
          to="/supply-chain/mrb"
          className="text-xs font-medium text-accent underline-offset-2 hover:underline"
        >
          Open MRB register
        </Link>
      </div>

      {isLoading ? (
        <p className="px-4 py-6 text-center text-sm text-fg-muted">Loading MRB entries…</p>
      ) : error && isAccessDeniedError(error) ? (
        <div className="p-4">
          <ListAccessNotice list="MRB Data" site="Altronic_PMO" onRetry={() => void refetch()} />
        </div>
      ) : error ? (
        <div className="px-4 py-6 text-center text-sm text-fg-muted">
          <p className="font-medium text-fg">Couldn't load the MRB register.</p>
          <p className="mt-1">{error instanceof Error ? error.message : "Unknown error"}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 rounded-md border border-border px-3 py-1.5 text-sm font-medium text-fg hover:bg-surface-2"
          >
            Try again
          </button>
        </div>
      ) : total === 0 ? (
        <div className="px-4 py-6 text-center text-sm text-fg-muted">
          <p>No MRB entries name this supplier.</p>
          <MatchNote names={[]} />
        </div>
      ) : (
        <div className="flex flex-col gap-4 p-3 sm:p-4">
          <MrbSection
            title="Caused by the vendor"
            hint="Where Caused is Vendor — this supplier's quality."
            entries={found.vendorCaused}
            columns={VENDOR_COLUMNS}
            initialKey="mrbDate"
            initialDirection="desc"
            emptyText="No MRB entry for this supplier is marked Where Caused: Vendor."
          />
          <MrbSection
            title="Other categories — for reference"
            hint="Handling, operator error and the rest, on this supplier's parts."
            entries={found.other}
            columns={OTHER_COLUMNS}
            initialKey="whereCaused"
            initialDirection="asc"
            showWhereCaused
            emptyText="None in any other category."
          />
          <MatchNote names={found.vendorNames} />
        </div>
      )}
    </section>
  );
}

function MrbSection({
  title,
  hint,
  entries,
  columns,
  initialKey,
  initialDirection,
  showWhereCaused = false,
  emptyText,
}: {
  title: string;
  hint: string;
  entries: MrbEntry[];
  columns: SortColumn<MrbEntry>[];
  initialKey: string;
  initialDirection: "asc" | "desc";
  showWhereCaused?: boolean;
  emptyText: string;
}) {
  const navigate = useNavigate();
  const [showAll, setShowAll] = useState(false);
  const table = useSortableTable({
    rows: entries,
    columns,
    stableKey: (e) => e.id,
    initialKey,
    initialDirection,
  });
  const shown = showAll ? table.rows : table.rows.slice(0, SUPPLIER_MRB_INITIAL_ROWS);
  const summary = summarizeMrb(entries);
  const open = (e: MrbEntry) => navigate(`/supply-chain/mrb/${e.id}`);

  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border bg-surface-2 px-3 py-2">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-fg">
            {title} ({entries.length})
          </h3>
          <p className="text-xs text-fg-muted">{hint}</p>
        </div>
        <SummaryLine summary={summary} />
      </div>

      {entries.length === 0 ? (
        <p className="px-3 py-4 text-sm text-fg-muted">{emptyText}</p>
      ) : (
        <>
          {/* Cards on a phone, the table from `sm` — the MRB register's
              shape. jsdom renders both, so tests scope to one. */}
          <div className="divide-y divide-border sm:hidden" data-testid="supplier-mrb-cards">
            {shown.map((e) => (
              <EntryCard key={e.id} entry={e} showWhereCaused={showWhereCaused} onOpen={() => open(e)} />
            ))}
          </div>
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-surface-2 text-[11px] uppercase tracking-wider text-fg-muted">
                <tr>
                  {columns.map((c) => (
                    <SortableHeader
                      key={c.key}
                      label={c.label}
                      className={cn("px-3", c.key === "description" && "w-full")}
                      {...table.headerProps(c.key)}
                    />
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((e) => (
                  <Row key={e.id} entry={e} showWhereCaused={showWhereCaused} onOpen={() => open(e)} />
                ))}
              </tbody>
            </table>
          </div>
          {shown.length < table.rows.length && (
            <div className="border-t border-border px-3 py-2 text-center">
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="text-xs font-medium text-accent underline-offset-2 hover:underline"
              >
                Showing {shown.length} of {table.rows.length} — show all
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function SummaryLine({ summary }: { summary: SupplierMrbSummary }) {
  if (summary.entries === 0) return null;
  const parts = [`${summary.live} live`];
  if (summary.needsDisposition > 0) parts.push(`${summary.needsDisposition} need a disposition`);
  if (summary.cost > 0) parts.push(`${formatMoney(summary.cost)} total`);
  return <span className="text-xs text-fg-muted">{parts.join(" · ")}</span>;
}

/** Says how entries were found, and which spellings matched. */
function MatchNote({ names }: { names: string[] }) {
  return (
    <p className="flex items-start gap-1.5 text-left text-xs text-fg-muted">
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        MRB entries have no link to this list, so they're matched on the vendor name: the BP
        number it starts with, or the company name. An entry whose vendor is spelt differently
        won't appear here.
        {names.length > 0 && (
          <>
            {" "}
            Matched as: {names.slice(0, 8).map((n) => `“${n}”`).join(", ")}
            {names.length > 8 ? ` and ${names.length - 8} more` : ""}.
          </>
        )}
      </span>
    </p>
  );
}

function Row({
  entry,
  showWhereCaused,
  onOpen,
}: {
  entry: MrbEntry;
  showWhereCaused: boolean;
  onOpen: () => void;
}) {
  const archived = isArchivedMrbEntry(entry);
  const cell = "whitespace-nowrap px-3 py-2 text-fg-muted";
  const text = entry.description || entry.reason;
  return (
    <tr onClick={onOpen} className="cursor-pointer border-t border-border transition-colors hover:bg-surface-2">
      {showWhereCaused && <td className={cell}>{entry.whereCaused.trim() || "Not classified"}</td>}
      <td className={cn(cell, "tabular-nums")}>{formatSpDate(entry.mrbDate)}</td>
      <td className={cn(cell, "font-medium text-fg")}>
        <span className="inline-flex items-center gap-1.5">
          <Link
            to={`/supply-chain/mrb/${entry.id}`}
            onClick={(e) => e.stopPropagation()}
            className="hover:text-accent hover:underline"
          >
            {entry.sapNumber || `#${entry.id}`}
          </Link>
          {archived && <MrbArchiveChip />}
        </span>
      </td>
      <td className={cell}>{entry.oldPartNumber || "—"}</td>
      <td className={cn(cell, "max-w-0 truncate")} title={text}>
        {text || "—"}
      </td>
      <td className={cn(cell, "tabular-nums")}>{formatQuantity(entry.quantity)}</td>
      <td className={cn(cell, "tabular-nums")}>{formatMoney(entry.pricePerIssue)}</td>
      <td className="px-3 py-2">
        <MrbDispositionChip disposition={entry.disposition} archived={archived} />
      </td>
    </tr>
  );
}

function EntryCard({
  entry,
  showWhereCaused,
  onOpen,
}: {
  entry: MrbEntry;
  showWhereCaused: boolean;
  onOpen: () => void;
}) {
  const archived = isArchivedMrbEntry(entry);
  const text = entry.description || entry.reason;
  const rows: Array<[string, string]> = [
    ...(showWhereCaused
      ? [["Where Caused", entry.whereCaused.trim() || "Not classified"] as [string, string]]
      : []),
    ["MRB Date", formatSpDate(entry.mrbDate)],
    ["Qty", formatQuantity(entry.quantity)],
    ["Cost", formatMoney(entry.pricePerIssue)],
  ];
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full flex-col gap-1.5 px-3 py-2.5 text-left transition-colors hover:bg-surface-2"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-medium text-fg">
          {entry.sapNumber || `#${entry.id}`}
        </span>
        {archived && <MrbArchiveChip />}
        <MrbDispositionChip disposition={entry.disposition} archived={archived} />
      </div>
      {text && <p className="line-clamp-2 text-sm text-fg-muted">{text}</p>}
      <dl className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="truncate text-fg-muted">{label}</dt>
            <dd className="truncate text-right text-fg">{value}</dd>
          </div>
        ))}
      </dl>
    </button>
  );
}

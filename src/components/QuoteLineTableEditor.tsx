import { Plus, Table2, Trash2, X } from "lucide-react";
import { MAX_LINE_TABLE_COLUMNS, MAX_LINE_TABLE_ROWS, type QuoteLineTable } from "@/types/quote";
import { parsePastedCells } from "@/lib/quoteMapper";

// =============================================================================
// A line's notes table (Ray, 2026-12-03) — for itemizing something like an
// NRE charge under the line's note. Optional: "Add a table" starts one with
// Item | Amount; the columns are renamed, added (up to 4) or removed, and rows
// added (up to 20). Pasting cells copied from Excel into any cell fills the
// grid from there, adding rows as needed. Every cell is free text, and the
// table never changes the line's price or the quote total. It prints under the
// line on the customer PDF.
//
// The draft table is the parent's state; blank rows are dropped on save
// (normalizeLineTable).
// =============================================================================

export const STARTER_LINE_TABLE: QuoteLineTable = { columns: ["Item", "Amount"], rows: [["", ""]] };

export function QuoteLineTableEditor({
  table,
  onChange,
  disabled,
}: {
  table: QuoteLineTable | null;
  onChange: (table: QuoteLineTable | null) => void;
  disabled?: boolean;
}) {
  if (!table) {
    return (
      <button
        type="button"
        onClick={() => onChange({ columns: [...STARTER_LINE_TABLE.columns], rows: [["", ""]] })}
        disabled={disabled}
        className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1 text-xs font-medium text-fg transition-colors hover:bg-surface-2 disabled:opacity-50"
      >
        <Table2 className="h-3.5 w-3.5" />
        Add a table
      </button>
    );
  }

  const width = table.columns.length;

  function setColumn(i: number, value: string) {
    onChange({ ...table!, columns: table!.columns.map((c, n) => (n === i ? value : c)) });
  }
  function setCell(r: number, c: number, value: string) {
    onChange({ ...table!, rows: table!.rows.map((row, n) => (n === r ? row.map((v, m) => (m === c ? value : v)) : row)) });
  }
  function addRow() {
    if (table!.rows.length >= MAX_LINE_TABLE_ROWS) return;
    onChange({ ...table!, rows: [...table!.rows, Array(width).fill("")] });
  }
  function removeRow(r: number) {
    const rows = table!.rows.filter((_, n) => n !== r);
    onChange({ ...table!, rows: rows.length ? rows : [Array(width).fill("")] });
  }
  function addColumn() {
    if (width >= MAX_LINE_TABLE_COLUMNS) return;
    onChange({ columns: [...table!.columns, ""], rows: table!.rows.map((r) => [...r, ""]) });
  }
  function removeColumn(c: number) {
    if (width <= 1) return;
    onChange({
      columns: table!.columns.filter((_, n) => n !== c),
      rows: table!.rows.map((r) => r.filter((_, n) => n !== c)),
    });
  }
  /** Cells copied from a spreadsheet fill the grid from the cell pasted into. */
  function pasteInto(r: number, c: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const textValue = e.clipboardData.getData("text/plain");
    if (!/[\t\n]/.test(textValue)) return; // one value: let the input take it
    e.preventDefault();
    const pasted = parsePastedCells(textValue);
    const rows = table!.rows.map((row) => [...row]);
    pasted.forEach((cells, i) => {
      const target = r + i;
      if (target >= MAX_LINE_TABLE_ROWS) return;
      while (rows.length <= target) rows.push(Array(width).fill(""));
      cells.forEach((value, j) => {
        if (c + j < width) rows[target][c + j] = value;
      });
    });
    onChange({ ...table!, rows });
  }

  return (
    <div className="rounded-md border border-border p-2" data-testid="line-table-editor">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr>
              {table.columns.map((col, c) => (
                <th key={c} className="p-1 align-bottom">
                  <div className="flex items-center gap-1">
                    <input
                      value={col}
                      onChange={(e) => setColumn(c, e.target.value)}
                      aria-label={`Column ${c + 1} heading`}
                      placeholder="Heading"
                      className="input w-full! font-semibold"
                      disabled={disabled}
                    />
                    {width > 1 && (
                      <button
                        type="button"
                        onClick={() => removeColumn(c)}
                        aria-label={`Remove column ${c + 1}`}
                        title="Remove this column"
                        disabled={disabled}
                        className="rounded-sm p-0.5 text-fg-muted hover:text-cooper-red disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {row.map((value, c) => (
                  <td key={c} className="p-1">
                    <input
                      value={value}
                      onChange={(e) => setCell(r, c, e.target.value)}
                      onPaste={(e) => pasteInto(r, c, e)}
                      aria-label={`Row ${r + 1}, ${table.columns[c] || `column ${c + 1}`}`}
                      className="input w-full!"
                      disabled={disabled}
                    />
                  </td>
                ))}
                <td className="p-1 text-center">
                  <button
                    type="button"
                    onClick={() => removeRow(r)}
                    aria-label={`Remove row ${r + 1}`}
                    title="Remove this row"
                    disabled={disabled}
                    className="rounded-sm p-1 text-fg-muted hover:text-cooper-red disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          onClick={addRow}
          disabled={disabled || table.rows.length >= MAX_LINE_TABLE_ROWS}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 font-medium text-fg hover:bg-surface-2 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Row
        </button>
        <button
          type="button"
          onClick={addColumn}
          disabled={disabled || width >= MAX_LINE_TABLE_COLUMNS}
          className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 font-medium text-fg hover:bg-surface-2 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" /> Column
        </button>
        <button
          type="button"
          onClick={() => onChange(null)}
          disabled={disabled}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-fg-muted hover:text-cooper-red disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" /> Remove table
        </button>
      </div>
      <p className="mt-1 text-[11px] text-fg-muted">
        Up to {MAX_LINE_TABLE_COLUMNS} columns and {MAX_LINE_TABLE_ROWS} rows. Paste cells copied from Excel into
        any cell. Blank rows are dropped. It doesn't change the line's price or the quote total.
      </p>
    </div>
  );
}

/** A line's notes table, read-only — the line card. */
export function QuoteLineTableView({ table }: { table: QuoteLineTable }) {
  return (
    <div className="mt-1 overflow-x-auto" data-testid="line-table">
      <table className="text-xs">
        <thead>
          <tr className="border-b border-border">
            {table.columns.map((c, i) => (
              <th key={i} className="px-2 py-1 text-left font-semibold text-fg-muted">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r} className="border-b border-border last:border-0">
              {row.map((v, i) => (
                <td key={i} className="px-2 py-1 text-fg">
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

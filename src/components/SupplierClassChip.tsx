import { cn } from "@/lib/cn";
import { SUPPLIER_CLASS_KEY } from "@/lib/supplierPerformance";

/**
 * SAP's A / B / C supplier classification. The letter carries the meaning,
 * so it's always printed; the dot only reinforces it (green A, yellow B,
 * red C). Colour stays off the text — yellow on white is unreadable.
 * Anything SAP adds later renders as itself with a neutral dot.
 */
const DOT: Record<string, string> = {
  A: "bg-cooper-green",
  B: "bg-ajax-yellow",
  C: "bg-cooper-red",
};

export function SupplierClassChip({
  classification,
  inKey = false,
}: {
  classification: string;
  /** In the key itself — no tooltip, the meaning is printed beside it. */
  inKey?: boolean;
}) {
  const meaning = SUPPLIER_CLASS_KEY.find((k) => k.classification === classification)?.meaning;
  const title = inKey
    ? undefined
    : meaning
      ? `SAP class ${classification}: ${meaning.toLowerCase()}`
      : `SAP classification ${classification}`;
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs font-semibold text-fg"
      title={title}
    >
      <span aria-hidden className={cn("h-2 w-2 rounded-full", DOT[classification] ?? "bg-fg-muted")} />
      {classification}
    </span>
  );
}

/**
 * The key to the classes, folded away under the figures so it's there when
 * somebody asks and out of the way when they don't. A `<details>` rather
 * than a tooltip: a phone has no hover.
 */
export function SupplierClassKey() {
  return (
    <details className="mt-1.5 text-[11px] text-fg-muted">
      <summary className="cursor-pointer select-none hover:text-fg">What does Class mean?</summary>
      <ul className="mt-1.5 flex flex-col gap-1">
        {SUPPLIER_CLASS_KEY.map((k) => (
          <li key={k.classification} className="flex items-center gap-2">
            <SupplierClassChip classification={k.classification} inKey />
            <span>{k.meaning}</span>
          </li>
        ))}
      </ul>
      <p className="mt-1.5">SAP sets the class from the supplier score each year.</p>
    </details>
  );
}

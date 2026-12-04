import type { Comment } from "@/types/task";
import type { Quote, QuoteAssembly } from "@/types/quote";
import { serializeComments } from "@/lib/communicationParser";
import { formatQuoteNumber, nextRevFor, parseQuoteNumber } from "@/lib/quoteNumber";
import { quoteLinePartNumber } from "@/lib/quotePricing";
import { copyAttachments } from "./attachments";
import { createQuoteWithNumbering, getQuote } from "./quotes";
import { createQuoteAssembly, listQuoteAssemblies } from "./quoteAssemblies";

// =============================================================================
// New rev — copy a quote forward as the next `R#` (design section 8).
//
// The old rev is never touched: a rev is what was SENT, so the new one gets
// its own header and its own lines, as new rows.
//
// ORDER, and why it is best-effort after step 1:
//
//   1. The header — same base, rev = highest rev of that base + 1, status
//      Draft, comments carried, and every header field copied (customer
//      reference, alternates, task and project links). If THIS fails the
//      whole call throws: there is nothing to point anything else at. A
//      unique-value refusal on Title (two people making R2 at once) re-reads
//      and renumbers once, like a create.
//   2. Each line, pointing at the new header.
//   3. The header's attachments (`copyAttachments`).
//
// From step 2 on, a failure is COLLECTED into `warnings`, naming what didn't
// come across, and the call still resolves — the new rev is real by then, and
// making it look failed is how somebody creates R3 to "retry". Never throws
// after the header exists.
//
// A quote whose alternates table couldn't be read starts the new rev with an
// EMPTY table and a warning — copying a value ARC can't parse would only move
// the problem.
//
// CARRIED COMMENTS keep their ORIGINAL author and timestamp, are stored
// OLDEST-first (the parser hands them back newest-first), and are tagged
// "carried over from R{n}" — the EIR promotion rule.
// =============================================================================

/** The Communication value for a new rev: `comments` oldest-first, each tagged with the rev it came from. */
export function carriedQuoteCommunication(comments: readonly Comment[], fromRev: number): string {
  if (comments.length === 0) return "";
  const tag = `<p><em>— carried over from R${fromRev}</em></p>`;
  return serializeComments(
    [...comments]
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map((c) => ({
        timestamp: c.timestamp,
        authorName: c.authorName,
        authorEmail: c.authorEmail,
        // Don't stack a second tag on a comment already carried from an earlier rev.
        bodyHtml: /— carried over from R\d+/.test(c.bodyHtml) ? c.bodyHtml : `${c.bodyHtml}${tag}`,
      })),
  );
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

function assemblyLabel(a: QuoteAssembly): string {
  return quoteLinePartNumber(a) || `line ${a.lineNo}`;
}

export async function createQuoteRevision(quoteId: number): Promise<{ quote: Quote; warnings: string[] }> {
  const source = await getQuote(quoteId);
  if (!source) throw new Error(`Quote ${quoteId} not found`);
  const warnings: string[] = [];

  // 1. The header. Throws on failure — nothing exists yet.
  const created = await createQuoteWithNumbering(
    (titles) => {
      const revs = titles
        .map(parseQuoteNumber)
        .filter((p): p is NonNullable<typeof p> => !!p && p.rev !== null)
        .map((p) => ({ quoteBase: p.base, rev: p.rev as number }));
      const rev = nextRevFor(source.quoteBase, [...revs, { quoteBase: source.quoteBase, rev: source.rev }]);
      return { quoteBase: source.quoteBase, rev, quoteNumber: formatQuoteNumber(source.quoteBase, rev) };
    },
    {
      customerId: source.customerId,
      // A new rev hasn't been sent; it starts with no status (Draft is gone).
      status: "",
      validityDays: source.validityDays,
      contactName: source.contactName,
      contactEmail: source.contactEmail,
      budgetary: source.budgetary,
      budgetaryText: source.budgetaryText,
      quoteNotes: source.quoteNotes,
      customerReference: source.customerReference,
      customerDataRev: source.customerDataRev,
      leadTime: source.leadTime,
      assignedTo: source.assignedTo,
      customerType: source.customerType,
      projectContext: source.projectContext,
      // Every rev shares the quote's one project folder.
      projectFolder: source.projectFolder,
      alternates: source.alternates,
      engineeringTaskId: source.engineeringTaskId,
      operationsTaskId: source.operationsTaskId,
      engineeringProjectRef: source.engineeringProjectRef,
      operationsProjectRef: source.operationsProjectRef,
      watchers: source.watchers,
      communication: carriedQuoteCommunication(source.comments, source.rev),
    },
  );
  const newRev = `R${created.rev}`;

  if (source.alternatesCorrupt) {
    warnings.push(`${source.quoteNumber}'s alternates table couldn't be read, so ${newRev} starts with an empty one.`);
  }

  // 2. Lines.
  let sourceAssemblies: QuoteAssembly[] = [];
  try {
    sourceAssemblies = (await listQuoteAssemblies()).filter((a) => a.quoteId === source.id);
  } catch (err) {
    warnings.push(`Couldn't read the lines to copy to ${newRev}: ${errText(err)}`);
  }
  for (const a of sourceAssemblies) {
    if (a.lineTableCorrupt) {
      warnings.push(
        `Line ${a.lineNo}'s notes table on ${source.quoteNumber} couldn't be read, so it starts empty on ${newRev}.`,
      );
    }
    try {
      await createQuoteAssembly({
        quoteId: created.id,
        lineNo: a.lineNo,
        quotedQty: a.quotedQty,
        materialCost: a.materialCost,
        laborCost: a.laborCost,
        materialOverheadPct: a.materialOverheadPct,
        altronicPartNumber: a.altronicPartNumber,
        sapPartNumber: a.sapPartNumber,
        customerPartNumber: a.customerPartNumber,
        description: a.description,
        priceBreaks: a.priceBreaks,
        targetGM: a.targetGM,
        manualPrice: a.manualPrice,
        targetPrice: a.targetPrice,
        targetPriceEur: a.targetPriceEur,
        eurUsdRate: a.eurUsdRate,
        estimatedEau: a.estimatedEau,
        moq: a.moq,
        lineNotes: a.lineNotes,
        // A table ARC couldn't read starts empty on the new rev (warned below).
        lineTable: a.lineTable,
        customerPrice: a.customerPrice,
      });
    } catch (err) {
      warnings.push(`Line ${assemblyLabel(a)} wasn't copied to ${newRev}: ${errText(err)}`);
    }
  }

  // 3. Attachments — the header's data package.
  const copyFiles = async (what: string, run: () => ReturnType<typeof copyAttachments>) => {
    try {
      const { failed } = await run();
      if (failed.length > 0) warnings.push(`${what}: ${failed.join(", ")} didn't copy to ${newRev}.`);
    } catch (err) {
      warnings.push(`${what}: attachments couldn't be copied to ${newRev} (${errText(err)}).`);
    }
  };
  await copyFiles("Quote attachments", () => copyAttachments("quote", source.id, "quote", created.id));

  // The header as it now stands (attachments). A failed re-read is not
  // a failed rev — hand back what the create returned.
  let quote = created;
  try {
    quote = (await getQuote(created.id)) ?? created;
  } catch {
    // keep `created`
  }
  return { quote, warnings };
}

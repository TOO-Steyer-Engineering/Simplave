import type { SupabaseClient } from "@supabase/supabase-js";

import { incrementNumber, matchSequenceCounter } from "./continue-number";
import type { SequenceFormatContext } from "./format-placeholders";

/** Wo die Nummern einer Belegart stehen (Prüfung „schon vergeben“ beim Weiterzählen). */
const NUMBER_COLUMNS: Record<string, { table: string; column: string }> = {
  offer: { table: "offers", column: "offer_number" },
  order: { table: "orders", column: "order_number" },
  invoice: { table: "invoices", column: "invoice_number" },
  credit_note: { table: "credit_notes", column: "credit_note_number" },
  delivery_note: { table: "delivery_notes", column: "delivery_note_number" },
  dunning: { table: "dunning_notices", column: "dunning_number" },
};

type SequenceRow = {
  id: string;
  format_prefix: string | null;
  format_infix: string | null;
  next_value: number;
  continue_from: string | null;
  counter_scope: string | null;
};

async function loadSequence(supabase: SupabaseClient, type: string, siteId: string | null): Promise<SequenceRow | null> {
  let query = supabase
    .schema("core")
    .from("number_sequences")
    .select("id, format_prefix, format_infix, next_value, continue_from, counter_scope")
    .eq("type", type)
    .eq("is_active", true);
  query = siteId ? query.eq("site_id", siteId) : query.is("site_id", null);
  const { data } = await query.limit(1).maybeSingle();
  return (data as SequenceRow | null) ?? null;
}

/**
 * Von Hand vergebene Nummer übernehmen, damit die nächste daran anschließt (Umstieg aus einem
 * anderen System): passt sie zum Format des Nummernkreises, springt der Zähler auf n+1;
 * sonst merkt sich der Kreis die Nummer und zählt deren letzte Zifferngruppe weiter.
 */
export async function adoptManualNumber(
  supabase: SupabaseClient,
  type: string,
  number: string,
  siteId: string | null = null,
  context?: SequenceFormatContext,
): Promise<void> {
  const value = number.trim();
  if (!value) return;
  try {
    const seq = await loadSequence(supabase, type, siteId);
    if (!seq) return;
    if (seq.counter_scope === "customer") {
      // Zähler je Kunde: passt die Nummer zum Format dieses Kunden, geht es dort mit n+1 weiter.
      const counter = context?.customer_id ? matchSequenceCounter(value, seq, new Date(), context) : null;
      if (counter !== null && context?.customer_id) {
        await supabase.rpc("set_customer_sequence_counter", {
          p_type: type,
          p_customer_id: context.customer_id,
          p_next_value: counter + 1,
        });
      }
      return;
    }
    const counter = matchSequenceCounter(value, seq, new Date(), context);
    if (counter !== null) {
      await supabase
        .schema("core")
        .from("number_sequences")
        .update({ next_value: Math.max(seq.next_value, counter + 1), continue_from: null })
        .eq("id", seq.id);
      return;
    }
    if (incrementNumber(value) === null) return;
    await supabase.schema("core").from("number_sequences").update({ continue_from: value }).eq("id", seq.id);
  } catch {
    // Weiterzählen ist Komfort; die Nummer selbst ist gespeichert.
  }
}

/** Nächste Nummer nach einer fremden Handnummer, oder null (dann normaler Nummernkreis). */
export async function takeContinuedNumber(
  supabase: SupabaseClient,
  type: string,
  siteId: string | null = null,
  _context?: SequenceFormatContext,
): Promise<string | null> {
  try {
    const seq = await loadSequence(supabase, type, siteId);
    // Fremde Handnummern gelten nur für den gemeinsamen Zähler, nicht für Zähler je Kunde.
    if (!seq?.continue_from || seq.counter_scope === "customer") return null;
    const target = NUMBER_COLUMNS[type];
    let candidate = incrementNumber(seq.continue_from);
    for (let i = 0; candidate && i < 50; i++) {
      if (target) {
        const { data } = await supabase
          .schema("finance")
          .from(target.table)
          .select("id")
          .eq(target.column, candidate)
          .limit(1);
        if (data?.length) {
          candidate = incrementNumber(candidate);
          continue;
        }
      }
      const { data: updated } = await supabase
        .schema("core")
        .from("number_sequences")
        .update({ continue_from: candidate })
        .eq("id", seq.id)
        .eq("continue_from", seq.continue_from)
        .select("id");
      // Parallel vergeben: dann normal weiter, kein doppelter Wert.
      return updated?.length ? candidate : null;
    }
    return null;
  } catch {
    return null;
  }
}

/** Kunde und Kundennummer eines Belegs (für Zähler je Kunde beim Ändern der Nummer). */
export async function customerSequenceContext(
  supabase: SupabaseClient,
  table: "offers" | "orders" | "invoices",
  documentId: string,
): Promise<SequenceFormatContext | undefined> {
  const { data } = await supabase
    .schema("finance")
    .from(table)
    .select("customer_id, customers(customer_number)")
    .eq("id", documentId)
    .maybeSingle();
  const row = data as { customer_id?: string | null; customers?: { customer_number?: string | null } | null } | null;
  if (!row?.customer_id) return undefined;
  return { customer_id: row.customer_id, customer_number: row.customers?.customer_number ?? null };
}

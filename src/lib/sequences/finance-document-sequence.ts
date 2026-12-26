import type { SupabaseClient } from "@supabase/supabase-js";
import type { FinanceSequenceType } from "./constants";
import type { SequenceFormatContext } from "./format-placeholders";
import { adoptManualNumber, takeContinuedNumber } from "./manual-number";
import { nextSequenceNumberOrFallback } from "./try-next-sequence";

/**
 * Deterministic fallback when no active core.number_sequences row exists (same idea as offers).
 */
export function deterministicFinanceNumberFallback(prefix: string, idSeed: string): string {
  const y = new Date().getFullYear();
  const tail = idSeed.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `${prefix}-${y}-${tail}`;
}

/**
 * Manual entry wins; otherwise `try_next_core_sequence_number` via {@link nextSequenceNumberOrFallback}.
 * `idForFallback` should be unique per assignment attempt (e.g. random UUID before insert).
 */
export async function resolveFinanceDocumentNumber(
  supabase: SupabaseClient,
  opts: {
    sequenceType: FinanceSequenceType;
    explicitFromUser: string | null | undefined;
    idForFallback: string;
    fallbackPrefix: string;
    siteId?: string | null;
    context?: SequenceFormatContext;
    /** Kunde des Belegs: füllt {customer_number} und wählt bei „Zähler je Kunde“ den Zähler. */
    customerId?: string | null;
  }
): Promise<string> {
  const context = await withCustomerContext(supabase, opts.context, opts.customerId ?? null);
  const trimmed = opts.explicitFromUser?.trim() ?? "";
  if (trimmed.length > 0) {
    // Handnummer: der Nummernkreis zählt ab hier weiter.
    await adoptManualNumber(supabase, opts.sequenceType, trimmed, opts.siteId ?? null, context);
    return trimmed;
  }
  const continued = await takeContinuedNumber(supabase, opts.sequenceType, opts.siteId ?? null, context);
  if (continued) return continued;
  return nextSequenceNumberOrFallback(
    supabase,
    opts.sequenceType,
    () => deterministicFinanceNumberFallback(opts.fallbackPrefix, opts.idForFallback),
    opts.siteId ?? null,
    context
  );
}

/** Kundennummer zum Kunden des Belegs ergänzen (für {customer_number} und Zähler je Kunde). */
async function withCustomerContext(
  supabase: SupabaseClient,
  context: SequenceFormatContext | undefined,
  customerId: string | null,
): Promise<SequenceFormatContext | undefined> {
  if (!customerId) return context;
  if (context?.customer_number && context.customer_id) return context;
  const { data } = await supabase
    .schema("finance")
    .from("customers")
    .select("customer_number")
    .eq("id", customerId)
    .maybeSingle();
  return {
    ...context,
    customer_id: customerId,
    customer_number: context?.customer_number ?? ((data as { customer_number?: string | null } | null)?.customer_number ?? null),
  };
}

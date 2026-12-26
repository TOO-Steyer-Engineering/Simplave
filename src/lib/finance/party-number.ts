import type { SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";

export type PartySequenceType = "customer" | "vendor" | "contact";

const FALLBACK_PREFIX: Record<PartySequenceType, string> = {
  customer: "C",
  vendor: "V",
  contact: "K",
};

function deterministicPartyNumberFallback(type: PartySequenceType, idSeed: string): string {
  const prefix = FALLBACK_PREFIX[type];
  const tail = idSeed.replace(/-/g, "").slice(0, 8).toUpperCase();
  return `${prefix}-${tail}`;
}

async function tryNextPartySequenceNumber(
  supabase: SupabaseClient,
  type: PartySequenceType,
  tenantId?: string | null,
): Promise<string | null> {
  if (tenantId) {
    const { data, error } = await supabase.rpc("try_next_core_sequence_number_for_tenant", {
      p_tenant_id: tenantId,
      p_type: type,
      p_site_id: null,
    });
    if (error) throw new Error(error.message);
    return (data as string | null) ?? null;
  }
  return tryNextCoreSequenceNumber(supabase, type);
}

/**
 * Manual entry wins; otherwise next value from core.number_sequences (type customer|vendor).
 */
export async function resolvePartyNumber(
  supabase: SupabaseClient,
  opts: {
    type: PartySequenceType;
    explicitFromUser?: string | null;
    idForFallback?: string;
    tenantId?: string | null;
  },
): Promise<string> {
  const trimmed = opts.explicitFromUser?.trim() ?? "";
  if (trimmed.length > 0) return trimmed;

  const idSeed = opts.idForFallback ?? randomUUID();

  try {
    const next = await tryNextPartySequenceNumber(supabase, opts.type, opts.tenantId);
    if (next) return next;
  } catch {
    /* fall through */
  }

  return deterministicPartyNumberFallback(opts.type, idSeed);
}

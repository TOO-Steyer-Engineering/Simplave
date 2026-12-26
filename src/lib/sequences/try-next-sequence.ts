import type { SupabaseClient } from "@supabase/supabase-js";
import type { SequenceFormatContext } from "./format-placeholders";

/**
 * Returns the next formatted number from core.number_sequences when an active row exists; otherwise null.
 * Does not throw when no sequence is configured (consumed number only when non-null).
 */
export async function tryNextCoreSequenceNumber(
  supabase: SupabaseClient,
  type: string,
  siteId?: string | null,
  context?: SequenceFormatContext
): Promise<string | null> {
  const { data, error } = await supabase.rpc("try_next_core_sequence_number", {
    p_type: type,
    p_site_id: siteId ?? null,
    p_context: contextToRpcJson(context),
  });
  if (error) throw new Error(error.message);
  return (data as string | null) ?? null;
}

/**
 * Uses core sequence when configured; otherwise `fallback()` (deterministic, conflict-safe enough for rare paths).
 */
export async function nextSequenceNumberOrFallback(
  supabase: SupabaseClient,
  type: string,
  fallback: () => string,
  siteId?: string | null,
  context?: SequenceFormatContext
): Promise<string> {
  try {
    const n = await tryNextCoreSequenceNumber(supabase, type, siteId, context);
    if (n) return n;
  } catch {
    /* fall through */
  }
  return fallback();
}

function contextToRpcJson(context?: SequenceFormatContext): Record<string, string> {
  if (!context) return {};
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(context)) {
    if (value != null && String(value).trim() !== "") {
      out[key] = String(value).trim();
    }
  }
  return out;
}

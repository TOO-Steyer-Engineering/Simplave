import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Idempotent: legt fehlende Standard-Nummernkreise für den aktiven Mandanten an
 * (core.seed_default_number_sequences_for_tenant via public RPC).
 */
export async function ensureDefaultNumberSequences(
  supabase: SupabaseClient,
): Promise<void> {
  const { data: tenantId, error: tenantErr } = await supabase.rpc("current_tenant_id");
  if (tenantErr || !tenantId) return;

  const { error } = await supabase.rpc("seed_default_number_sequences_for_tenant", {
    p_tenant: tenantId as string,
  });
  if (error) {
    console.error("[ensureDefaultNumberSequences]", error.message);
  }
}

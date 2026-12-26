import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { hasPlusAdmin } from "@/lib/plus/adminGate";

/**
 * First-Run-Onboarding: erscheint EXAKT dann, wenn
 *  1. der eingeloggte Nutzer Tenant-Admin ist,
 *  2. das Abschluss-Flag noch nicht gesetzt wurde und
 *  3. der Tenant jungfraeulich ist (kein primaerer Rechtstraeger,
 *     keine aktive Bankverbindung, keine HQ-Location).
 * Sobald irgendein Kriterium nicht mehr zutrifft, erscheint er nie wieder.
 */

export type OnboardingState = {
  completed_at: string | null;
  has_primary_legal_entity: boolean;
  has_bank_account: boolean;
  has_hq_location: boolean;
};

export async function loadOnboardingState(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<OnboardingState | null> {
  const { data, error } = await supabase.rpc("onboarding_state", { p_tenant_id: tenantId });
  if (!error && data) return data as OnboardingState;

  // Fallback: fehlt die RPC (z. B. Migration noch nicht angewendet), ueber
  // Direktabfragen bestimmen — so verschwindet das Onboarding nie stillschweigend.
  return loadOnboardingStateFallback(supabase, tenantId);
}

async function loadOnboardingStateFallback(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<OnboardingState | null> {
  try {
    const [legalEntity, bank, hq] = await Promise.all([
      supabase
        .from("hr_core_legal_entities")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("is_primary", true),
      supabase
        .from("company_bank_accounts")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("is_active", true),
      supabase
        .from("locations")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("type", "hq"),
    ]);

    // Abschluss-Flag defensiv lesen (Spalte existiert evtl. noch nicht).
    let completedAt: string | null = null;
    const settings = await supabase
      .from("tenant_settings")
      .select("onboarding_completed_at")
      .eq("tenant_id", tenantId)
      .maybeSingle();
    if (!settings.error) {
      completedAt = (settings.data as { onboarding_completed_at?: string | null } | null)
        ?.onboarding_completed_at ?? null;
    }

    return {
      completed_at: completedAt,
      has_primary_legal_entity: (legalEntity.count ?? 0) > 0,
      has_bank_account: (bank.count ?? 0) > 0,
      has_hq_location: (hq.count ?? 0) > 0,
    };
  } catch {
    return null;
  }
}

export function isTenantVirgin(state: OnboardingState): boolean {
  return (
    !state.has_primary_legal_entity &&
    !state.has_bank_account &&
    !state.has_hq_location
  );
}

export async function isOnboardingRequired(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<boolean> {
  if (!(await hasPlusAdmin().catch(() => false))) return false;
  const state = await loadOnboardingState(supabase, tenantId);
  if (!state) return false;
  if (state.completed_at) return false;
  return isTenantVirgin(state);
}

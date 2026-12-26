import { loadEffectiveRegionalSettings } from "@/lib/regional";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Tenant-Standardwährung für neue Belege — nie hart EUR. */
export async function tenantDefaultCurrencyCode(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<string> {
  const rs = await loadEffectiveRegionalSettings(supabase, tenantId);
  const code = rs.defaultCurrencyCode?.trim().toUpperCase() ?? "";
  return /^[A-Z]{3}$/.test(code) ? code : "EUR";
}

export function parseMajorAmountToMinor(raw: string | null | undefined): number | null {
  const s = (raw ?? "").trim().replace(/\s/g, "").replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

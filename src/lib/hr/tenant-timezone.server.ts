import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const DEFAULT_TENANT_TIME_ZONE = "Europe/Berlin";

/**
 * Zeitzone der Firma wie beim Stempeln (RPC hr_tenant_timezone, Standard Europe/Berlin).
 * Der Server läuft in UTC: Uhrzeiten, die serverseitig formatiert werden (PDF, Verlauf,
 * Claude), brauchen diese Zone, sonst stehen sie eine bzw. zwei Stunden zu früh da.
 */
export async function loadTenantTimeZone(supabase: SupabaseClient, tenantId: string): Promise<string> {
  const { data } = await supabase.rpc("hr_tenant_timezone", { p_tenant_id: tenantId });
  const tz = typeof data === "string" ? data.trim() : "";
  if (!tz) return DEFAULT_TENANT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TENANT_TIME_ZONE;
  }
}

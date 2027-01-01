import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const DEFAULT_TENANT_TIME_ZONE = "Europe/Berlin";

/**
 * Zeitzone der Firma wie beim Stempeln (RPC hr_tenant_timezone, Standard Europe/Berlin).
 * Der Server läuft in UTC: Uhrzeiten, die serverseitig formatiert werden (PDF, Verlauf,
 * Claude), brauchen diese Zone, sonst stehen sie eine bzw. zwei Stunden zu früh da.
 */
/** Gültige IANA-Zeitzone oder null. */
export function validTimeZone(value: string | null | undefined): string | null {
  const tz = typeof value === "string" ? value.trim() : "";
  if (!tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

/**
 * Zeitzone für Uhrzeiten der Zeiterfassung: die des Browsers, in dem eingetragen und angezeigt
 * wird; nur ohne sie die Zeitzone der Firma.
 */
export async function resolveTimeTrackingTimeZone(
  supabase: SupabaseClient,
  tenantId: string,
  requested: string | null | undefined,
): Promise<string> {
  return validTimeZone(requested) ?? (await loadTenantTimeZone(supabase, tenantId));
}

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

/**
 * FDLA: Explizite Validierung von public.locations für Finance-Rechnungen (tenant-sicher).
 * Keine Heuristik — nur DB-gestützte Prüfung.
 */

import { createClient } from "@/lib/database/server";

export type ValidateTenantLocationIdResult =
  | { ok: true }
  | { ok: false; code: "LOCATION_NOT_FOUND" | "LOCATION_TENANT_MISMATCH" };

export async function validateTenantLocationId(
  tenantId: string,
  locationId: string
): Promise<ValidateTenantLocationIdResult> {
  const id = locationId.trim();
  if (!id) return { ok: false, code: "LOCATION_NOT_FOUND" };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("locations")
    .select("id, tenant_id")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return { ok: false, code: "LOCATION_NOT_FOUND" };
  }
  if ((data.tenant_id as string) !== tenantId) {
    return { ok: false, code: "LOCATION_TENANT_MISMATCH" };
  }
  return { ok: true };
}

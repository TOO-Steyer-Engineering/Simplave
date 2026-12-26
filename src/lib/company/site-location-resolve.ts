/**
 * SLM-02: Kanonische Auflösung offer.site_id → core.sites.location_id → public.locations.
 * Keine Heuristik, keine Fallbacks auf andere Quellen.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type SiteLocationResolution =
  | { status: "no_site_id" }
  | { status: "site_not_found"; siteId: string }
  | { status: "tenant_mismatch"; siteId: string }
  | { status: "site_without_location"; siteId: string }
  | { status: "resolved"; siteId: string; locationId: string };

type SiteRow = {
  id: string;
  tenant_id: string;
  location_id: string | null;
};

/**
 * Liest core.sites für die gegebene siteId und prüft Tenant-Konsistenz.
 * Gibt nur dann `resolved` zurück, wenn location_id gesetzt und nicht leer ist.
 */
export async function resolveLocationIdFromSiteForTenant(
  supabase: SupabaseClient,
  input: { tenantId: string; siteId: string | null | undefined }
): Promise<SiteLocationResolution> {
  const raw = input.siteId?.trim() ?? "";
  if (!raw) {
    return { status: "no_site_id" };
  }

  const { data, error } = await supabase
    .schema("core")
    .from("sites")
    .select("id, tenant_id, location_id")
    .eq("id", raw)
    .maybeSingle();

  if (error || !data) {
    return { status: "site_not_found", siteId: raw };
  }

  const row = data as SiteRow;
  if (row.tenant_id !== input.tenantId) {
    return { status: "tenant_mismatch", siteId: raw };
  }

  const loc = row.location_id?.trim() ?? "";
  if (!loc) {
    return { status: "site_without_location", siteId: raw };
  }

  return { status: "resolved", siteId: raw, locationId: loc };
}

/** Nur für buildCompanySnapshotForConsumer / getEffectiveCompanyContext: explizit oder weglassen. */
export function locationIdForSnapshotInput(
  resolution: SiteLocationResolution
): string | undefined {
  return resolution.status === "resolved" ? resolution.locationId : undefined;
}

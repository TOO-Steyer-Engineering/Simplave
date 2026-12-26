/**
 * HQF-01/HQF-03: Single Source of Truth für `public.locations` mit `type = 'hq'`.
 * Schreibpfad ausschließlich: `saveCompanyProfile` (Unternehmensprofil). `/company/locations` ist read-only für HQ.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

export type HqLocationPersistInput = {
  tenantId: string;
  /** Vorhandene HQ-Zeile; fehlt → INSERT */
  existingHqId?: string | null;
  /**
   * `locations.name` für HQ – fachlich an Anzeigename/Firmenname aus Profil gekoppelt,
   * nicht frei wählbar auf der Standortseite (DCL-03).
   */
  hqDisplayName: string;
  country: string;
  postal_code: string | null;
  city: string | null;
  street: string | null;
  house_no: string | null;
  code: string | null;
  legal_entity_id: string | null;
};

/** Für HQ-Zeile: Name aus tenant_settings / tenants, nicht aus beliebigem Formularfeld. */
export function resolveHqDisplayName(
  legalName: string | null | undefined,
  tenantName: string | null | undefined,
  fallback: string
): string {
  const a = legalName?.trim();
  if (a) return a;
  const b = tenantName?.trim();
  if (b) return b;
  const c = fallback.trim();
  if (c) return c;
  return "Hauptsitz";
}

export async function persistHqLocationRow(
  supabase: SupabaseClient,
  input: HqLocationPersistInput
): Promise<{ ok: true } | { ok: false; message: string }> {
  const hqName = input.hqDisplayName.trim() || "Hauptsitz";
  const payload = {
    tenant_id: input.tenantId,
    name: hqName,
    type: "hq" as const,
    code: input.code,
    country: input.country || "DE",
    postal_code: input.postal_code,
    city: input.city,
    street: input.street,
    house_no: input.house_no,
    legal_entity_id: input.legal_entity_id,
  };

  if (input.existingHqId) {
    const { error } = await supabase
      .from("locations")
      .update(payload)
      .eq("id", input.existingHqId)
      .eq("tenant_id", input.tenantId);

    if (error) return { ok: false, message: error.message };
    return { ok: true };
  }

  const { error } = await supabase.from("locations").insert(payload);
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

/** Liest canonical Namen für HQ-Zeile (Profil / Tenant). */
export async function fetchHqDisplayNameSources(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ legalName: string | null; tenantName: string | null }> {
  const [{ data: ts }, { data: tn }] = await Promise.all([
    supabase.from("tenant_settings").select("legal_name").eq("tenant_id", tenantId).maybeSingle(),
    supabase.from("tenants").select("name").eq("id", tenantId).maybeSingle(),
  ]);
  return {
    legalName: (ts?.legal_name as string) ?? null,
    tenantName: (tn?.name as string) ?? null,
  };
}

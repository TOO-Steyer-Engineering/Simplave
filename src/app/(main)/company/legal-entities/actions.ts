"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { persistHqLocationRow } from "@/lib/company/hq-location-sync";
import { hqFieldsFromLegalEntityAddress } from "@/lib/company/primary-legal-entity-identity";
import { getCurrentTenantId } from "@/lib/server/request-context";
import { Routes } from "@/lib/routes";

function revalidateIdentityPaths() {
  revalidatePath(Routes.company.profile);
  revalidatePath(Routes.settings.company.profile);
  revalidatePath(Routes.company.locations);
  revalidatePath(Routes.settings.company.locations);
  revalidatePath(Routes.company.legalEntities);
  revalidatePath(Routes.settings.company.legalEntities);
}

export async function promoteLegalEntityToPrimary(
  entityId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const tenantId = await getCurrentTenantId();
  if (!tenantId) return { ok: false, error: "TENANT_NOT_SET" };

  const supabase = await createClient();
  const { data: entity, error: loadError } = await supabase
    .from("hr_core_legal_entities")
    .select(
      "id, name, country, is_primary, address_street, address_zip, address_city, address_country",
    )
    .eq("id", entityId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (loadError) return { ok: false, error: loadError.message };
  if (!entity) return { ok: false, error: "NOT_FOUND" };
  if (entity.is_primary) return { ok: true };

  const name = ((entity.name as string) ?? "").trim();
  if (!name) return { ok: false, error: "NAME_REQUIRED" };

  await supabase.from("hr_core_legal_entities").update({ is_primary: false }).eq("tenant_id", tenantId);
  const { error: promoteError } = await supabase
    .from("hr_core_legal_entities")
    .update({ is_primary: true, is_active: true, updated_at: new Date().toISOString() })
    .eq("id", entityId)
    .eq("tenant_id", tenantId);
  if (promoteError) return { ok: false, error: promoteError.message };

  const { error: tenantError } = await supabase.from("tenants").update({ name }).eq("id", tenantId);
  if (tenantError) return { ok: false, error: tenantError.message };

  const hq = hqFieldsFromLegalEntityAddress({
    country: entity.country as string | null,
    address_country: entity.address_country as string | null,
    address_zip: entity.address_zip as string | null,
    address_city: entity.address_city as string | null,
    address_street: entity.address_street as string | null,
  });

  const { error: tsError } = await supabase.from("tenant_settings").upsert(
    {
      tenant_id: tenantId,
      legal_name: name,
      country_code: hq.country,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "tenant_id" },
  );
  if (tsError) return { ok: false, error: tsError.message };

  const { data: hqLoc } = await supabase
    .from("locations")
    .select("id, code")
    .eq("tenant_id", tenantId)
    .eq("type", "hq")
    .maybeSingle();

  const hqPersist = await persistHqLocationRow(supabase, {
    tenantId,
    existingHqId: (hqLoc as { id: string } | null)?.id ?? null,
    hqDisplayName: name,
    country: hq.country,
    postal_code: hq.postal_code || null,
    city: hq.city || null,
    street: hq.street || null,
    house_no: hq.house_no || null,
    code: ((hqLoc as { code: string | null } | null)?.code ?? "").trim() || null,
    legal_entity_id: entityId,
  });
  if (!hqPersist.ok) return { ok: false, error: hqPersist.message };

  revalidateIdentityPaths();
  return { ok: true };
}

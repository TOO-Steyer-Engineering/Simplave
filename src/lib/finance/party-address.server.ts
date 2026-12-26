"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PartyAddressInput, PartyEntityType } from "@/lib/finance/party-address";

/**
 * Replaces all typed addresses for a party. The submitted list is the source of
 * truth — empty entries are omitted and any previous rows not in the list are removed.
 */
export async function upsertPartyAddresses(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: PartyEntityType,
  entityId: string,
  addresses: PartyAddressInput[],
) {
  const { error: deleteError } = await supabase
    .schema("core")
    .from("addresses")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId);

  if (deleteError) throw new Error(deleteError.message);
  if (addresses.length === 0) return;

  const rows = addresses.map((address) => ({
    tenant_id: tenantId,
    entity_type: entityType,
    entity_id: entityId,
    type: address.type ?? "main",
    street: address.street,
    street2: address.street2 ?? null,
    postal_code: address.postal_code,
    city: address.city,
    region: address.region ?? null,
    country_code: address.country_code,
    attention: address.attention ?? null,
    company_name: address.company_name ?? null,
  }));

  const { error: insertError } = await supabase.schema("core").from("addresses").insert(rows);
  if (insertError) throw new Error(insertError.message);
}

/** Upserts or removes only the main address; other rows are left unchanged. */
export async function upsertPartyMainAddress(
  supabase: SupabaseClient,
  tenantId: string,
  entityType: PartyEntityType,
  entityId: string,
  address: PartyAddressInput | null,
) {
  if (!address) {
    await supabase
      .schema("core")
      .from("addresses")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("entity_type", entityType)
      .eq("entity_id", entityId)
      .eq("type", "main");
    return;
  }

  const { data: existing } = await supabase
    .schema("core")
    .from("addresses")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .eq("type", "main")
    .maybeSingle();

  const row = {
    tenant_id: tenantId,
    entity_type: entityType,
    entity_id: entityId,
    type: "main" as const,
    street: address.street,
    street2: address.street2 ?? null,
    postal_code: address.postal_code,
    city: address.city,
    region: address.region ?? null,
    country_code: address.country_code,
    attention: address.attention ?? null,
    company_name: address.company_name ?? null,
  };

  if (existing?.id) {
    const { error } = await supabase.schema("core").from("addresses").update(row).eq("id", existing.id);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.schema("core").from("addresses").insert(row);
    if (error) throw new Error(error.message);
  }
}

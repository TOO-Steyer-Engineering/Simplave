import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { PartyTaxIdSlotIndex } from "./party-tax-id-catalog";
import type { PartyTaxIdOverrideWithCountry } from "./party-tax-id-profile";
import {
  parseFinancePlusCustomFieldValue,
  serializeFinancePlusCustomFieldValue,
} from "./party-custom-field-value";

export type PartyCustomFieldModule = "customers" | "vendors";
export type PartyCustomFieldEntityType = "customer" | "vendor";

export type PartySchemaCustomFieldDef = {
  id: string;
  field_key: string;
  field_type: string;
  label: string;
  is_required: boolean;
};

export type PartyTaxIdOverrideRow = PartyTaxIdOverrideWithCountry;

export async function loadTenantTaxIdOverrides(
  supabase: SupabaseClient,
): Promise<PartyTaxIdOverrideRow[]> {
  const { data, error } = await supabase
    .schema("finance")
    .from("tenant_tax_id_profile_overrides")
    .select("country_code, slot, label_override, required_override, enabled");

  if (error || !data) return [];

  const out: PartyTaxIdOverrideRow[] = [];
  for (const row of data) {
    const slot = Number(row.slot);
    if (slot !== 1 && slot !== 2 && slot !== 3 && slot !== 4) continue;
    const countryCode =
      typeof row.country_code === "string" ? row.country_code.trim().toUpperCase() : "";
    if (!countryCode) continue;
    out.push({
      countryCode,
      slot: slot as PartyTaxIdSlotIndex,
      labelOverride: (row.label_override as string | null) ?? null,
      requiredOverride: (row.required_override as boolean | null) ?? null,
      enabled: row.enabled !== false,
    });
  }
  return out;
}

export async function loadPartySchemaCustomFields(
  supabase: SupabaseClient,
  module: PartyCustomFieldModule,
  entityType: PartyCustomFieldEntityType,
  entityId: string,
): Promise<{ defs: PartySchemaCustomFieldDef[]; values: Record<string, string> }> {
  const { data: fieldRows, error: fieldsError } = await supabase
    .schema("finance_plus")
    .from("custom_fields")
    .select("id, field_key, field_type, label, is_required, is_active")
    .eq("module", module)
    .eq("is_active", true)
    .order("label", { ascending: true });

  if (fieldsError || !fieldRows?.length) {
    return { defs: [], values: {} };
  }

  const defs: PartySchemaCustomFieldDef[] = fieldRows.map((row) => ({
    id: row.id as string,
    field_key: row.field_key as string,
    field_type: row.field_type as string,
    label: row.label as string,
    is_required: Boolean(row.is_required),
  }));

  const fieldIds = defs.map((d) => d.id);
  const idToKey = new Map(defs.map((d) => [d.id, d.field_key]));

  const { data: valueRows } = await supabase
    .schema("finance_plus")
    .from("custom_field_values")
    .select("custom_field_id, value")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .in("custom_field_id", fieldIds);

  const values: Record<string, string> = {};
  for (const def of defs) {
    values[def.field_key] = "";
  }
  for (const row of valueRows ?? []) {
    const key = idToKey.get(row.custom_field_id as string);
    if (!key) continue;
    values[key] = parseFinancePlusCustomFieldValue(row.value);
  }

  return { defs, values };
}

export async function upsertPartyCustomFieldValues(
  supabase: SupabaseClient,
  tenantId: string,
  module: PartyCustomFieldModule,
  entityType: PartyCustomFieldEntityType,
  entityId: string,
  valuesByKey: Record<string, string>,
): Promise<void> {
  const keys = Object.keys(valuesByKey);
  if (keys.length === 0) return;

  const { data: fieldRows, error: fieldsError } = await supabase
    .schema("finance_plus")
    .from("custom_fields")
    .select("id, field_key")
    .eq("module", module)
    .in("field_key", keys);

  if (fieldsError) throw new Error(fieldsError.message);
  if (!fieldRows?.length) return;

  const now = new Date().toISOString();
  const rows = fieldRows.map((field) => ({
    tenant_id: tenantId,
    custom_field_id: field.id as string,
    entity_type: entityType,
    entity_id: entityId,
    value: serializeFinancePlusCustomFieldValue(
      valuesByKey[field.field_key as string] ?? "",
    ),
    updated_at: now,
  }));

  const { error } = await supabase
    .schema("finance_plus")
    .from("custom_field_values")
    .upsert(rows, { onConflict: "custom_field_id,entity_id" });

  if (error) throw new Error(error.message);
}

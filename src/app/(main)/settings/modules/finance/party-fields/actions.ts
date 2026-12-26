"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
} from "@/lib/permissions/requirePermission";
import type { PartyTaxIdSlotIndex } from "@/lib/finance/party-tax-id-catalog";
import type { PartyTaxIdSlotOverride } from "@/lib/finance/party-tax-id-profile";
import { Routes } from "@/lib/routes";

const MANAGE_KEYS = ["settings.manage", "custom_fields.manage"] as const;

async function requirePartyFieldsManage(): Promise<
  | { ok: true; supabase: Awaited<ReturnType<typeof createClient>>; tenantId: string }
  | { ok: false; error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };
  if (!(await hasAnyPermission(supabase, [...MANAGE_KEYS]))) {
    return { ok: false, error: "FORBIDDEN" };
  }
  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  if (!tenantId || typeof tenantId !== "string") {
    return { ok: false, error: "NO_TENANT" };
  }
  return { ok: true, supabase, tenantId };
}

function normalizeCountryCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function toSlotIndex(slot: number): PartyTaxIdSlotIndex | null {
  if (slot === 1 || slot === 2 || slot === 3 || slot === 4) return slot;
  return null;
}

export async function listTaxIdOverrides(
  countryCode: string,
): Promise<{ ok: true; overrides: PartyTaxIdSlotOverride[] } | { ok: false; error: string }> {
  const gate = await requirePartyFieldsManage();
  if (!gate.ok) return gate;

  const code = normalizeCountryCode(countryCode);
  if (!code) return { ok: false, error: "COUNTRY_REQUIRED" };

  const { data, error } = await gate.supabase
    .schema("finance")
    .from("tenant_tax_id_profile_overrides")
    .select("slot, label_override, required_override, enabled")
    .eq("country_code", code)
    .order("slot", { ascending: true });

  if (error) return { ok: false, error: error.message };

  const overrides: PartyTaxIdSlotOverride[] = [];
  for (const row of data ?? []) {
    const slot = toSlotIndex(Number(row.slot));
    if (!slot) continue;
    overrides.push({
      slot,
      labelOverride: row.label_override ?? null,
      requiredOverride: row.required_override ?? null,
      enabled: row.enabled !== false,
    });
  }

  return { ok: true, overrides };
}

export async function upsertTaxIdOverride(input: {
  countryCode: string;
  slot: PartyTaxIdSlotIndex;
  labelOverride?: string | null;
  requiredOverride?: boolean | null;
  enabled?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await requirePartyFieldsManage();
  if (!gate.ok) return gate;

  const code = normalizeCountryCode(input.countryCode);
  if (!code) return { ok: false, error: "COUNTRY_REQUIRED" };
  const slot = toSlotIndex(input.slot);
  if (!slot) return { ok: false, error: "INVALID_SLOT" };

  const label =
    typeof input.labelOverride === "string" ? input.labelOverride.trim() || null : input.labelOverride ?? null;

  const { error } = await gate.supabase
    .schema("finance")
    .from("tenant_tax_id_profile_overrides")
    .upsert(
      {
        tenant_id: gate.tenantId,
        country_code: code,
        slot,
        label_override: label,
        required_override: input.requiredOverride ?? null,
        enabled: input.enabled !== false,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "tenant_id,country_code,slot" },
    );

  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.settings.modules.finance.partyFields);
  return { ok: true };
}

export async function resetTaxIdOverridesForCountry(
  countryCode: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const gate = await requirePartyFieldsManage();
  if (!gate.ok) return gate;

  const code = normalizeCountryCode(countryCode);
  if (!code) return { ok: false, error: "COUNTRY_REQUIRED" };

  const { error } = await gate.supabase
    .schema("finance")
    .from("tenant_tax_id_profile_overrides")
    .delete()
    .eq("country_code", code);

  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.settings.modules.finance.partyFields);
  return { ok: true };
}

export type PartyCustomFieldModule = "customers" | "vendors";
export type PartyCustomFieldType = "text" | "number" | "date" | "boolean" | "select";

export type PartyCustomFieldDef = {
  id: string;
  module: PartyCustomFieldModule;
  field_key: string;
  field_type: PartyCustomFieldType;
  label: string;
  is_required: boolean;
  is_active: boolean;
};

const PARTY_CUSTOM_MODULES = ["customers", "vendors"] as const;
const PARTY_CUSTOM_TYPES = ["text", "number", "date", "boolean", "select"] as const;

function isPartyCustomModule(value: string): value is PartyCustomFieldModule {
  return (PARTY_CUSTOM_MODULES as readonly string[]).includes(value);
}

function isPartyCustomType(value: string): value is PartyCustomFieldType {
  return (PARTY_CUSTOM_TYPES as readonly string[]).includes(value);
}

function normalizeFieldKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function mapPartyCustomFieldRow(row: {
  id: string;
  module: string;
  field_key: string;
  field_type: string;
  label: string;
  is_required: boolean | null;
  is_active: boolean | null;
}): PartyCustomFieldDef | null {
  if (!isPartyCustomModule(row.module) || !isPartyCustomType(row.field_type)) return null;
  return {
    id: row.id,
    module: row.module,
    field_key: row.field_key,
    field_type: row.field_type,
    label: row.label,
    is_required: Boolean(row.is_required),
    is_active: row.is_active !== false,
  };
}

export async function createPartyCustomFieldDef(input: {
  module: PartyCustomFieldModule;
  field_key: string;
  label: string;
  field_type: PartyCustomFieldType;
  is_required?: boolean;
  is_active?: boolean;
}): Promise<{ ok: true; field: PartyCustomFieldDef } | { ok: false; error: string }> {
  const gate = await requirePartyFieldsManage();
  if (!gate.ok) return gate;

  if (!isPartyCustomModule(input.module)) return { ok: false, error: "INVALID_MODULE" };
  if (!isPartyCustomType(input.field_type)) return { ok: false, error: "INVALID_FIELD_TYPE" };

  const fieldKey = normalizeFieldKey(input.field_key);
  if (!fieldKey) return { ok: false, error: "FIELD_KEY_REQUIRED" };

  const label = input.label.trim();
  if (!label) return { ok: false, error: "LABEL_REQUIRED" };

  const {
    data: { user },
  } = await gate.supabase.auth.getUser();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };

  const { data, error } = await gate.supabase
    .schema("finance_plus")
    .from("custom_fields")
    .insert({
      tenant_id: gate.tenantId,
      module: input.module,
      field_key: fieldKey,
      field_type: input.field_type,
      label,
      is_required: Boolean(input.is_required),
      is_active: input.is_active !== false,
      created_by: user.id,
    })
    .select("id, module, field_key, field_type, label, is_required, is_active")
    .single();

  if (error) return { ok: false, error: error.message };
  const field = mapPartyCustomFieldRow(data);
  if (!field) return { ok: false, error: "INVALID_ROW" };

  revalidatePath(Routes.settings.modules.finance.partyFields);
  return { ok: true, field };
}

export async function updatePartyCustomFieldDef(input: {
  id: string;
  label: string;
  field_type: PartyCustomFieldType;
  is_required?: boolean;
}): Promise<{ ok: true; field: PartyCustomFieldDef } | { ok: false; error: string }> {
  const gate = await requirePartyFieldsManage();
  if (!gate.ok) return gate;

  const id = input.id.trim();
  if (!id) return { ok: false, error: "ID_REQUIRED" };
  if (!isPartyCustomType(input.field_type)) return { ok: false, error: "INVALID_FIELD_TYPE" };

  const label = input.label.trim();
  if (!label) return { ok: false, error: "LABEL_REQUIRED" };

  const { data, error } = await gate.supabase
    .schema("finance_plus")
    .from("custom_fields")
    .update({
      label,
      field_type: input.field_type,
      is_required: Boolean(input.is_required),
    })
    .eq("id", id)
    .in("module", [...PARTY_CUSTOM_MODULES])
    .select("id, module, field_key, field_type, label, is_required, is_active")
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "NOT_FOUND" };
  const field = mapPartyCustomFieldRow(data);
  if (!field) return { ok: false, error: "INVALID_ROW" };

  revalidatePath(Routes.settings.modules.finance.partyFields);
  return { ok: true, field };
}

export async function setPartyCustomFieldActive(input: {
  id: string;
  is_active: boolean;
}): Promise<{ ok: true; field: PartyCustomFieldDef } | { ok: false; error: string }> {
  const gate = await requirePartyFieldsManage();
  if (!gate.ok) return gate;

  const id = input.id.trim();
  if (!id) return { ok: false, error: "ID_REQUIRED" };

  const { data, error } = await gate.supabase
    .schema("finance_plus")
    .from("custom_fields")
    .update({ is_active: Boolean(input.is_active) })
    .eq("id", id)
    .in("module", [...PARTY_CUSTOM_MODULES])
    .select("id, module, field_key, field_type, label, is_required, is_active")
    .maybeSingle();

  if (error) return { ok: false, error: error.message };
  if (!data) return { ok: false, error: "NOT_FOUND" };
  const field = mapPartyCustomFieldRow(data);
  if (!field) return { ok: false, error: "INVALID_ROW" };

  revalidatePath(Routes.settings.modules.finance.partyFields);
  return { ok: true, field };
}

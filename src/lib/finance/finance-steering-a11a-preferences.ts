import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  FinanceSteeringExternalEmailFrequency,
  FinanceSteeringExternalPushFrequency,
} from "./finance-steering-a11a-channel-contract";

export type FinanceSteeringExternalDeliveryPreferencesRow = {
  tenant_id: string;
  user_id: string;
  email_enabled: boolean;
  email_frequency: FinanceSteeringExternalEmailFrequency;
  push_enabled: boolean;
  push_frequency: FinanceSteeringExternalPushFrequency;
  from_email_account_id: string | null;
  updated_at: string;
};

export const FINANCE_STEERING_EXTERNAL_DEFAULT_PREFS: Omit<
  FinanceSteeringExternalDeliveryPreferencesRow,
  "tenant_id" | "user_id" | "updated_at"
> = {
  email_enabled: false,
  email_frequency: "off",
  push_enabled: false,
  push_frequency: "off",
  from_email_account_id: null,
};

function parseFrequency(raw: string | null | undefined): FinanceSteeringExternalEmailFrequency {
  if (
    raw === "off" ||
    raw === "immediate" ||
    raw === "digest_daily" ||
    raw === "digest_weekly"
  ) {
    return raw;
  }
  return "off";
}

function parsePushFrequency(raw: string | null | undefined): FinanceSteeringExternalPushFrequency {
  if (raw === "off" || raw === "immediate") return raw;
  return "off";
}

export function normalizeFinanceSteeringExternalPreferencesRow(
  row: FinanceSteeringExternalDeliveryPreferencesRow | null,
  tenantId: string,
  userId: string
): FinanceSteeringExternalDeliveryPreferencesRow {
  if (!row) {
    return {
      tenant_id: tenantId,
      user_id: userId,
      ...FINANCE_STEERING_EXTERNAL_DEFAULT_PREFS,
      updated_at: new Date(0).toISOString(),
    };
  }
  return {
    ...row,
    email_frequency: parseFrequency(row.email_frequency),
    push_frequency: parsePushFrequency(row.push_frequency),
    from_email_account_id: row.from_email_account_id?.trim() || null,
  };
}

export async function financeSteeringFetchExternalDeliveryPreferences(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<FinanceSteeringExternalDeliveryPreferencesRow> {
  const { data } = await supabase
    .from("finance_steering_external_delivery_preferences")
    .select("tenant_id, user_id, email_enabled, email_frequency, push_enabled, push_frequency, from_email_account_id, updated_at")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  const r = data as FinanceSteeringExternalDeliveryPreferencesRow | null;
  return normalizeFinanceSteeringExternalPreferencesRow(r, tenantId, userId);
}

export async function financeSteeringFetchExternalDeliveryPreferencesBatch(
  supabase: SupabaseClient,
  tenantId: string,
  userIds: readonly string[]
): Promise<Map<string, FinanceSteeringExternalDeliveryPreferencesRow>> {
  const map = new Map<string, FinanceSteeringExternalDeliveryPreferencesRow>();
  if (userIds.length === 0) return map;
  const unique = [...new Set(userIds)];
  for (const id of unique) {
    map.set(id, normalizeFinanceSteeringExternalPreferencesRow(null, tenantId, id));
  }
  const { data } = await supabase
    .from("finance_steering_external_delivery_preferences")
    .select("tenant_id, user_id, email_enabled, email_frequency, push_enabled, push_frequency, from_email_account_id, updated_at")
    .eq("tenant_id", tenantId)
    .in("user_id", unique);
  for (const row of data ?? []) {
    const r = row as FinanceSteeringExternalDeliveryPreferencesRow;
    map.set(r.user_id, normalizeFinanceSteeringExternalPreferencesRow(r, tenantId, r.user_id));
  }
  return map;
}

export async function financeSteeringTenantExternalEmailAllowed(
  supabase: SupabaseClient,
  tenantId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("tenant_settings")
    .select("finance_steering_external_email_allowed")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const row = data as { finance_steering_external_email_allowed?: boolean | null } | null;
  if (row?.finance_steering_external_email_allowed === false) return false;
  return true;
}

export async function financeSteeringTenantExternalPushAllowed(
  supabase: SupabaseClient,
  tenantId: string
): Promise<boolean> {
  const { data } = await supabase
    .from("tenant_settings")
    .select("finance_steering_external_push_allowed")
    .eq("tenant_id", tenantId)
    .maybeSingle();
  const row = data as { finance_steering_external_push_allowed?: boolean | null } | null;
  if (row?.finance_steering_external_push_allowed === false) return false;
  return true;
}

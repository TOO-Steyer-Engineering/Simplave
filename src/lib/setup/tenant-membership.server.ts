import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/database/server";

export type TenantMembership = {
  tenantId: string;
  tenantName: string;
  roleNames: string[];
  isActive: boolean;
  isDefault: boolean;
  isAdmin: boolean;
};

const ADMIN_ROLE_NAMES = new Set(["admin", "it/admin"]);

function normalizeMembership(row: {
  tenant_id?: string | null;
  tenant_name?: string | null;
  role_names?: string[] | null;
  is_active?: boolean | null;
  is_default?: boolean | null;
}): TenantMembership | null {
  if (!row.tenant_id) return null;
  const roleNames = Array.isArray(row.role_names) ? row.role_names : [];
  const isAdmin = roleNames.some((name) =>
    ADMIN_ROLE_NAMES.has(name.toLowerCase()),
  );
  return {
    tenantId: row.tenant_id,
    tenantName: row.tenant_name ?? "",
    roleNames,
    isActive: Boolean(row.is_active),
    isDefault: Boolean(row.is_default),
    isAdmin,
  };
}

/**
 * Liefert die Liste aller Firmen, in denen der eingeloggte User Mitglied ist.
 * Reihenfolge: aktiv zuerst, dann alphabetisch.
 */
export async function listMyTenants(
  supabase?: SupabaseClient,
): Promise<TenantMembership[]> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("list_my_tenants");
  if (error || !data) return [];
  return (data as Array<Parameters<typeof normalizeMembership>[0]>)
    .map(normalizeMembership)
    .filter((m): m is TenantMembership => m !== null);
}

export type ActiveTenantSummary = {
  active: TenantMembership | null;
  memberships: TenantMembership[];
};

export async function getActiveTenantSummary(
  supabase?: SupabaseClient,
): Promise<ActiveTenantSummary> {
  const memberships = await listMyTenants(supabase);
  const active = memberships.find((m) => m.isActive) ?? null;
  return { active, memberships };
}

/**
 * Wechselt den aktiven Tenant des Users (Persistenz in profiles.active_tenant_id).
 * Wirft, wenn der User nicht Mitglied des Ziels ist.
 */
export async function switchActiveTenant(
  tenantId: string,
  supabase?: SupabaseClient,
): Promise<string> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("switch_active_tenant", {
    p_tenant_id: tenantId,
  });
  if (error) throw new Error(error.message);
  return (data as string) ?? tenantId;
}

export type CreateAdditionalTenantResult = {
  tenantId: string;
  tenantQuota: number;
  tenantsInUse: number;
};

/**
 * Legt eine weitere Firma fuer den eingeloggten User an (admin-only).
 * Setzt direkt den aktiven Tenant auf die neue Firma.
 */
export async function createAdditionalTenant(
  args: { companyName: string; companyEmail?: string | null },
  supabase?: SupabaseClient,
): Promise<CreateAdditionalTenantResult> {
  const client = supabase ?? (await createClient());
  const { data, error } = await client.rpc("create_additional_tenant", {
    p_company_name: args.companyName,
    p_company_email: args.companyEmail ?? null,
  });
  if (error) throw new Error(error.message);
  const result = data as {
    tenant_id?: string | null;
    tenant_quota?: number | null;
    tenants_in_use?: number | null;
  };
  if (!result?.tenant_id) {
    throw new Error("Tenant creation returned no id");
  }
  return {
    tenantId: result.tenant_id,
    tenantQuota: result.tenant_quota ?? 0,
    tenantsInUse: result.tenants_in_use ?? 0,
  };
}

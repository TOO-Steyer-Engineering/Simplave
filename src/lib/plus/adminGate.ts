/**
 * RBAC-Gate für Plus-Admin-Seiten (permission plus.manage oder Rollen admin/gf/it_admin).
 * Spec: p4_rbac_role_normalization_plus_admin_support_roles_ops_hardening
 * owner entfernt; has_plus_admin ist permission-basiert (plus.manage).
 */

import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";

/** Canonical Plus-Admin-Rollen (Fallback wenn plus.manage nicht geprüft wird) */
const PLUS_ADMIN_ROLES = ["admin", "gf", "it_admin"] as const;

export type PlusAdminRole = (typeof PLUS_ADMIN_ROLES)[number];

/** Prüft ob der aktuelle User Plus-Admin ist (permission plus.manage oder Rolle admin/gf/it_admin) */
export async function hasPlusAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("has_plus_admin");
  return data === true;
}

export async function getPlusAdminRoles(): Promise<string[]> {
  const supabase = await createClient();
  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser();
  if (userErr || !user) return [];

  const { data: ur } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", user.id);
  const roleIds = (ur ?? []).map((r) => r?.role_id).filter(Boolean);
  if (roleIds.length === 0) return [];

  const { data: roles } = await supabase
    .from("roles")
    .select("name")
    .in("id", roleIds);
  return (roles ?? []).map((r) => r?.name).filter(Boolean) as string[];
}

export async function requirePlusAdmin(redirectTo: string = "/settings/overview") {
  const canAccess = await hasPlusAdmin();
  if (!canAccess) redirect(redirectTo);
}

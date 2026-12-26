/**
 * PLCA1 P7A / P8P9 — PCAR1-Schreibrechte: DB-RPC primär (robust), expliziter Client-Fallback nur wenn RPC fehlt.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { hasPermission, PERMISSION_KEYS } from "@/lib/permissions/requirePermission";
import { shouldBypassTenantPermissionChecksInDev } from "@/lib/server/dev-access-bypass";

async function fallbackWhenRpcUnavailable(supabase: SupabaseClient): Promise<boolean> {
  if (await hasPermission(supabase, PERMISSION_KEYS.PROJECTS_MANAGE)) return true;
  const a = await supabase.rpc("has_tenant_role", { role_codes: ["admin", "IT/Admin"] });
  if (!a.error && a.data === true) return true;
  const b = await supabase.rpc("has_tenant_role", { role_codes: ["admin", "office"] });
  return !b.error && b.data === true;
}

function isRpcMissingError(error: { message?: string; code?: string; details?: string }): boolean {
  const m = `${error.message ?? ""} ${error.details ?? ""}`.toLowerCase();
  const c = String(error.code ?? "");
  return (
    c === "PGRST202"
    || m.includes("does not exist")
    || m.includes("could not find the function")
    || m.includes("schema cache")
  );
}

export async function canEditPcar1AssignmentRateMappings(supabase: SupabaseClient): Promise<boolean> {
  const { data: auth } = await supabase.auth.getUser();
  const email = auth?.user?.email ?? null;
  if (shouldBypassTenantPermissionChecksInDev(email)) return true;

  const rpc = await supabase.rpc("pcar1_assignment_rates_can_manage");
  if (!rpc.error) return rpc.data === true;

  if (isRpcMissingError(rpc.error)) {
    return fallbackWhenRpcUnavailable(supabase);
  }

  return false;
}

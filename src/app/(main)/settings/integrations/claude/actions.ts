"use server";

import { revalidatePath } from "next/cache";

import { createClient, createServiceRoleClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";

type Result = { ok: true } | { ok: false; error: "auth" | "forbidden" | "tenant" | "save_failed" };

/** Claude für die aktive Firma ein- oder ausschalten (Einstellungsrecht). */
export async function saveClaudeEnabled(enabled: boolean): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  if (!(await hasPermission(supabase, "settings.manage"))) return { ok: false, error: "forbidden" };
  const tenantId = await resolveEffectiveTenantId();
  if (!tenantId) return { ok: false, error: "tenant" };
  const { data, error } = await supabase
    .from("tenant_settings")
    .update({ mcp_enabled: enabled, updated_at: new Date().toISOString() })
    .eq("tenant_id", tenantId)
    .select("tenant_id");
  if (error) return { ok: false, error: "save_failed" };
  if (!data || data.length === 0) return { ok: false, error: "tenant" };
  const service = await createServiceRoleClient();
  await service.from("audit_log").insert({
    tenant_id: tenantId,
    actor_user_id: user.id,
    action: enabled ? "mcp.enabled" : "mcp.disabled",
    entity_key: "tenant_settings",
    entity_id: tenantId,
    changes: { mcp_enabled: enabled },
  });
  revalidatePath(Routes.settings.integrations.claude);
  return { ok: true };
}

/** Eigene Verbindung trennen: Access- und Refresh-Token werden sofort ungültig. */
export async function revokeClaudeConnection(connectionId: string): Promise<Result> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "auth" };
  const service = await createServiceRoleClient();
  const { data, error } = await service
    .from("mcp_connections")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", connectionId)
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .select("id");
  if (error) return { ok: false, error: "save_failed" };
  if (!data || data.length === 0) return { ok: false, error: "forbidden" };
  revalidatePath(Routes.settings.integrations.claude);
  return { ok: true };
}

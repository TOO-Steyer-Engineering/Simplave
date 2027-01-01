import { headers } from "next/headers";

import { TreePageHeader, TreePageMain, TreePageSection } from "@/components/layout/tree-page";
import { getServerTranslator } from "@/i18n/server";
import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { resolvePublicAppUrlFromEnv } from "@/lib/server/public-app-url";

import { ClaudeSettingsClient, type ClaudeConnectionRow } from "./ClaudeSettingsClient";

export const dynamic = "force-dynamic";

async function publicOrigin(): Promise<string> {
  const fromEnv = resolvePublicAppUrlFromEnv();
  if (fromEnv) return fromEnv;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** Einstellungen → Claude: Anbindung einschalten, Adresse für Claude, eigene Verbindungen. */
export default async function ClaudeSettingsPage() {
  const { t } = await getServerTranslator();
  const supabase = await createClient();
  const tenantId = await resolveEffectiveTenantId();
  const [canManage, settingsRes, connectionsRes] = await Promise.all([
    hasPermission(supabase, "settings.manage"),
    supabase.from("tenant_settings").select("mcp_enabled").eq("tenant_id", tenantId ?? "").maybeSingle(),
    supabase
      .from("mcp_connections")
      .select("id, client_name, created_at, last_used_at, revoked_at, refresh_expires_at")
      .is("revoked_at", null)
      .gt("refresh_expires_at", new Date().toISOString())
      .order("created_at", { ascending: false }),
  ]);
  const enabled = (settingsRes.data as { mcp_enabled?: boolean } | null)?.mcp_enabled === true;
  const connections = (connectionsRes.data ?? []) as ClaudeConnectionRow[];

  return (
    <TreePageMain>
      <TreePageHeader title={t("mcp.settings.title")} />
      <TreePageSection>
        <ClaudeSettingsClient
          canManage={canManage}
          enabled={enabled}
          endpoint={`${await publicOrigin()}/api/mcp`}
          connections={connections}
        />
      </TreePageSection>
    </TreePageMain>
  );
}

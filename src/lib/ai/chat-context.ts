/**
 * Datenkontext fuer den KI-Chat.
 *
 * Liefert eine kompakte, strukturierte Momentaufnahme der wichtigsten
 * Mandantendaten als Klartext fuer das lokale LLM.
 *
 * SICHERHEIT: RLS-Session-Client, server-only.
 */

import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildFullAtlasChatContext } from "@/lib/ai/atlas-orchestrator.server";

export { resolveChatContextSections } from "@/lib/ai/atlas-domains";

async function resolveTenantId(supabase: SupabaseClient): Promise<string | null> {
  try {
    const { data } = await supabase.rpc("current_tenant_id");
    if (typeof data === "string" && data.trim()) return data;
  } catch {
    /* ignore */
  }
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    const { data: profile } = await supabase
      .from("profiles")
      .select("tenant_id, active_tenant_id")
      .eq("id", user.id)
      .maybeSingle();
    const p = profile as { tenant_id?: string | null; active_tenant_id?: string | null } | null;
    return p?.active_tenant_id ?? p?.tenant_id ?? null;
  } catch {
    return null;
  }
}

/**
 * Baut den Datenkontext passend zur Nutzerfrage. Gibt `null` zurueck, wenn kein
 * Mandant aufloesbar ist oder keine relevante Datenkategorie erkannt wurde.
 */
export async function buildTenantChatContext(
  supabase: SupabaseClient,
  userText: string,
): Promise<string | null> {
  const tenantId = await resolveTenantId(supabase);
  if (!tenantId) return null;
  return buildFullAtlasChatContext(supabase, tenantId, userText);
}

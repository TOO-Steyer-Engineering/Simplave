"use server";

import { revalidatePath } from "next/cache";
import { Routes } from "@/lib/routes";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { getAvailableMetrics } from "@/lib/dashboard/metric-catalog";
import { getAvailablePanels } from "@/lib/dashboard/panel-catalog";
import { parseLayout, serializeLayout, LAYOUT_VERSION, type WidgetConfig } from "@/lib/dashboard/dashboard-layout";

export type SaveLayoutResult = { ok: true } | { ok: false; error: string };

/**
 * Persistiert das persönliche Widget-Layout. Validiert gegen erlaubte Metriken,
 * sodass keine nicht-berechtigten Datenquellen gespeichert werden.
 */
export async function saveDashboardLayout(widgets: WidgetConfig[]): Promise<SaveLayoutResult> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user, tenantId } = ctx;
  if (!tenantId) return { ok: false, error: "no-tenant" };

  const allowed = await getAvailableMetrics(supabase);
  const allowedPanels = await getAvailablePanels({ supabase, tenantId, userId: user.id });
  const sanitized = parseLayout({ v: LAYOUT_VERSION, widgets }, allowed, allowedPanels);
  const envelope = serializeLayout(sanitized);

  const { error } = await supabase
    .from("dashboard_user_layouts")
    .upsert(
      {
        tenant_id: tenantId,
        user_id: user.id,
        layout: envelope,
      },
      { onConflict: "tenant_id,user_id" }
    );

  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.dashboard);
  return { ok: true };
}

/** Setzt das Layout zurück (löscht die persönliche Anpassung → Default beim nächsten Laden). */
export async function resetDashboardLayout(): Promise<SaveLayoutResult> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user, tenantId } = ctx;
  if (!tenantId) return { ok: false, error: "no-tenant" };

  const { error } = await supabase
    .from("dashboard_user_layouts")
    .delete()
    .eq("tenant_id", tenantId)
    .eq("user_id", user.id);

  if (error) return { ok: false, error: error.message };

  revalidatePath(Routes.dashboard);
  return { ok: true };
}

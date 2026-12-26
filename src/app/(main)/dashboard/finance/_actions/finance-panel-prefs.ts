"use server";

import {
  parseFinancePanelPrefs,
  setFinancePanelOpen,
  type FinancePanelId,
  type FinancePanelPrefsEnvelope,
} from "@/lib/finance/finance-panel-prefs";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import type { SupabaseClient } from "@supabase/supabase-js";

export type SaveFinancePanelPrefResult = { ok: true } | { ok: false; error: string };

export async function loadFinancePanelPrefsForRequest(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<FinancePanelPrefsEnvelope> {
  const { data, error } = await supabase
    .from("finance_user_panel_prefs")
    .select("panel_prefs")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) return { v: 1, panels: {} };
  return parseFinancePanelPrefs(data?.panel_prefs);
}

export async function saveFinancePanelPref(
  panelId: FinancePanelId,
  open: boolean
): Promise<SaveFinancePanelPrefResult> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, user, tenantId } = ctx;
  if (!tenantId) return { ok: false, error: "no-tenant" };

  const existing = await loadFinancePanelPrefsForRequest(supabase, tenantId, user.id);
  const next = setFinancePanelOpen(existing, panelId, open);

  const { error } = await supabase.from("finance_user_panel_prefs").upsert(
    {
      tenant_id: tenantId,
      user_id: user.id,
      panel_prefs: next,
    },
    { onConflict: "tenant_id,user_id" }
  );

  if (error) return { ok: false, error: error.message };

  return { ok: true };
}

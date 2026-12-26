"use server";

import { createClient } from "@/lib/database/server";
import {
  buildPredictiveSignalSet,
  rankPredictiveAlerts,
} from "@/lib/documents/document-operations-predictive-engine";
import { mapSignalToCardViewModel, mapAlertToRowViewModel } from "@/lib/documents/document-operations-predictive-view-model";
import type { PredictiveSignalInput, PredictiveAlert } from "@/lib/documents/document-operations-predictive-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createPredictivePolicy(input: { code: string; name: string; signalType: string }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_predictive_policies").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    signal_type: input.signalType,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updatePredictivePolicy(input: { id: string; name?: string; status?: string }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.status != null) updates.status = input.status;
  const { error } = await supabase.schema("finance").from("operation_predictive_policies").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archivePredictivePolicy(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_predictive_policies").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function generatePredictiveSignals(input: PredictiveSignalInput): Promise<ReturnType<typeof mapSignalToCardViewModel>[]> {
  const signals = buildPredictiveSignalSet(input);
  return signals.map(mapSignalToCardViewModel);
}

export async function loadPredictiveSignalSummary(input: PredictiveSignalInput): Promise<ReturnType<typeof mapSignalToCardViewModel>[]> {
  return generatePredictiveSignals(input);
}

export async function loadPredictiveAlerts(limit = 20): Promise<ReturnType<typeof mapAlertToRowViewModel>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data } = await supabase.schema("finance").from("operation_predictive_alerts").select("*").eq("tenant_id", tenantId).in("status", ["open", "acknowledged"]).order("created_at", { ascending: false }).limit(limit);
  const alerts = (data ?? []).map((r) => ({
    id: r.id,
    documentId: r.document_id as string | null,
    signalType: r.signal_type,
    riskLevel: r.risk_level as PredictiveAlert["riskLevel"],
    triggerReason: r.trigger_reason,
    recommendedAction: (r.recommended_action as Record<string, unknown>) ?? {},
    status: r.status as PredictiveAlert["status"],
    createdAt: r.created_at,
  }));
  return rankPredictiveAlerts(alerts).map(mapAlertToRowViewModel);
}

export async function acknowledgePredictiveAlert(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_predictive_alerts").update({ status: "acknowledged" }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function resolvePredictiveAlert(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_predictive_alerts").update({ status: "resolved" }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function dismissPredictiveAlert(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_predictive_alerts").update({ status: "dismissed" }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

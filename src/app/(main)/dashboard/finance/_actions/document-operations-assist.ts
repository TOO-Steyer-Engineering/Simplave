"use server";

import { createClient } from "@/lib/database/server";
import {
  resolveApplicableAssistFlows,
  buildAssistActionBundle,
  computeAssistSummary,
  type AssistContext,
} from "@/lib/documents/document-operations-assist-engine";
import { mapSummaryToCardViewModel } from "@/lib/documents/document-operations-assist-view-model";
import type { AssistFlowTemplate } from "@/lib/documents/document-operations-assist-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToTemplate(row: Record<string, unknown>): AssistFlowTemplate {
  const actions = row.recommended_actions as unknown;
  const arr = Array.isArray(actions) ? actions.map(String) : [];
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    code: row.code as string,
    name: row.name as string,
    status: row.status as AssistFlowTemplate["status"],
    triggerContext: (row.trigger_context as Record<string, unknown>) ?? {},
    recommendedActions: arr,
    prefillPayload: (row.prefill_payload as Record<string, unknown>) ?? {},
    bulkAllowed: !!row.bulk_allowed,
    governanceSensitive: !!row.governance_sensitive,
    createdBy: row.created_by as string | null,
    updatedAt: row.updated_at as string,
  };
}

export async function createAssistFlowTemplate(input: {
  code: string;
  name: string;
  recommendedActions?: string[];
  triggerContext?: Record<string, unknown>;
  prefillPayload?: Record<string, unknown>;
  bulkAllowed?: boolean;
  governanceSensitive?: boolean;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_assist_flow_templates").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    recommended_actions: input.recommendedActions ?? [],
    trigger_context: input.triggerContext ?? {},
    prefill_payload: input.prefillPayload ?? {},
    bulk_allowed: input.bulkAllowed ?? false,
    governance_sensitive: input.governanceSensitive ?? false,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateAssistFlowTemplate(input: {
  id: string;
  name?: string;
  status?: string;
  recommendedActions?: string[];
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.status != null) updates.status = input.status;
  if (input.recommendedActions != null) updates.recommended_actions = input.recommendedActions;
  const { error } = await supabase.schema("finance").from("operation_assist_flow_templates").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveAssistFlowTemplate(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_assist_flow_templates").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function loadApplicableAssistFlows(context: AssistContext): Promise<ReturnType<typeof mapSummaryToCardViewModel>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data } = await supabase.schema("finance").from("operation_assist_flow_templates").select("*").eq("tenant_id", tenantId).eq("status", "active");
  const templates = (data ?? []).map(mapDbToTemplate);
  const applicable = resolveApplicableAssistFlows(templates, context);
  return applicable.map((t) => mapSummaryToCardViewModel(computeAssistSummary(t, { hasPendingApproval: context.hasPendingApproval })));
}

export async function applyAssistFlow(templateId: string, documentId: string, launchedFrom: "single" | "workspace" | "queue" | "bulk" = "single"): Promise<{ success: boolean; runId?: string; blockedReason?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data: templateRow } = await supabase.schema("finance").from("operation_assist_flow_templates").select("*").eq("id", templateId).eq("tenant_id", tenantId).single();
  if (!templateRow) return { success: false, error: "TEMPLATE_NOT_FOUND" };
  const template = mapDbToTemplate(templateRow);
  const bundle = buildAssistActionBundle(template);
  if (bundle.blockedReason) return { success: false, blockedReason: bundle.blockedReason };
  const { data: run, error: runError } = await supabase.schema("finance").from("operation_assist_flow_runs").insert({
    tenant_id: tenantId,
    document_id: documentId,
    template_id: templateId,
    run_status: "applied",
    launched_from: launchedFrom,
    applied_summary: { actionCount: bundle.actions.length },
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (runError) return { success: false, error: runError.message };
  for (let i = 0; i < bundle.actions.length; i++) {
    await supabase.schema("finance").from("operation_assist_flow_run_items").insert({
      run_id: run.id,
      item_order: i,
      action_type: bundle.actions[i]!.actionType,
      action_status: "applied",
      prefill_snapshot: bundle.actions[i]!.prefill,
      executed_at: new Date().toISOString(),
    });
  }
  return { success: true, runId: run.id };
}

export async function applyAssistFlowBulk(templateId: string, documentIds: string[]): Promise<{ success: boolean; applied: number; blocked: number; errors: string[] }> {
  let applied = 0;
  let blocked = 0;
  const errors: string[] = [];
  for (const docId of documentIds) {
    const res = await applyAssistFlow(templateId, docId, "bulk");
    if (res.success) applied++;
    else if (res.blockedReason) blocked++;
    else if (res.error) errors.push(res.error);
  }
  return { success: errors.length === 0, applied, blocked, errors };
}

export async function loadAssistFlowRunSummary(runId: string): Promise<{ runStatus: string; actionCount: number; appliedCount: number } | null> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return null;
  const { data: run } = await supabase.schema("finance").from("operation_assist_flow_runs").select("run_status, applied_summary").eq("id", runId).eq("tenant_id", tenantId).single();
  if (!run) return null;
  const { count } = await supabase.schema("finance").from("operation_assist_flow_run_items").select("id", { count: "exact", head: true }).eq("run_id", runId);
  const { count: appliedCount } = await supabase.schema("finance").from("operation_assist_flow_run_items").select("id", { count: "exact", head: true }).eq("run_id", runId).eq("action_status", "applied");
  const summary = run.applied_summary as Record<string, unknown>;
  const actionCount = (summary?.actionCount as number) ?? count ?? 0;
  return { runStatus: run.run_status, actionCount, appliedCount: appliedCount ?? 0 };
}

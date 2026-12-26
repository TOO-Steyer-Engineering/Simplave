"use server";

import { createClient } from "@/lib/database/server";
import { rankControlFindings, summarizeControlSurveillance } from "@/lib/documents/document-operations-controls-engine";
import { mapFindingToRow, mapToSurveillanceCard } from "@/lib/documents/document-operations-controls-view-model";
import type { OperationControlFinding } from "@/lib/documents/document-operations-controls-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function toFinding(r: { id: string; tenant_id: string; run_id: string; finding_type: string; finding_status: string; severity: string; source_reference: unknown; finding_payload: unknown; remediation_hint: unknown }): OperationControlFinding {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    runId: r.run_id,
    findingType: r.finding_type,
    findingStatus: r.finding_status as OperationControlFinding["findingStatus"],
    severity: r.severity as OperationControlFinding["severity"],
    sourceReference: (r.source_reference as Record<string, unknown>) ?? {},
    findingPayload: (r.finding_payload as Record<string, unknown>) ?? {},
    remediationHint: (r.remediation_hint as Record<string, unknown>) ?? {},
    createdAt: "",
    updatedAt: "",
  };
}

export async function loadOperationControlProfiles() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data } = await supabase.schema("finance").from("operation_control_profiles").select("id, code, name, status").eq("tenant_id", tenantId).eq("status", "active");
  return data ?? [];
}

export async function createOperationControlProfile(input: {
  code: string;
  name: string;
  controlScope: string;
  checksConfig?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_control_profiles").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    status: "draft",
    control_scope: input.controlScope,
    checks_config: input.checksConfig ?? {},
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationControlProfile(id: string, input: Partial<{ name: string; status: string; controlScope: string; checksConfig: Record<string, unknown> }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_control_profiles").update({
    ...(input.name != null && { name: input.name }),
    ...(input.status != null && { status: input.status }),
    ...(input.controlScope != null && { control_scope: input.controlScope }),
    ...(input.checksConfig != null && { checks_config: input.checksConfig }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationControlProfile(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationControlProfile(id, { status: "archived" });
}

export async function runOperationControlSurveillance(profileId: string): Promise<{ success: boolean; runId?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_control_runs").insert({
    tenant_id: tenantId,
    profile_id: profileId,
    run_scope: "full",
    summary: {},
    issue_count: 0,
    status: "completed",
    executed_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, runId: data?.id };
}

export async function loadOperationControlSummary(profileId?: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { runs: [], surveillanceCards: [] };

  let q = supabase.schema("finance").from("operation_control_runs").select("*").eq("tenant_id", tenantId).order("executed_at", { ascending: false }).limit(10);
  if (profileId) q = q.eq("profile_id", profileId);
  const { data: runs } = await q;
  const surveillanceCards = (runs ?? []).map((r) => mapToSurveillanceCard(summarizeControlSurveillance({
    id: r.id,
    profileId: r.profile_id,
    issueCount: r.issue_count,
    status: r.status,
    executedAt: r.executed_at,
  })));
  return { runs: runs ?? [], surveillanceCards };
}

export async function loadOperationControlFindings(runId?: string, findingStatus?: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];

  let q = supabase.schema("finance").from("operation_control_findings").select("*").eq("tenant_id", tenantId);
  if (runId) q = q.eq("run_id", runId);
  if (findingStatus) q = q.eq("finding_status", findingStatus);
  const { data } = await q;
  const findings = (data ?? []).map(toFinding);
  const ranked = rankControlFindings(findings);
  return ranked.map(mapFindingToRow);
}

export async function acknowledgeOperationControlFinding(findingId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_control_findings").update({
    finding_status: "acknowledged",
    updated_at: new Date().toISOString(),
  }).eq("id", findingId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function dismissOperationControlFinding(findingId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_control_findings").update({
    finding_status: "dismissed",
    updated_at: new Date().toISOString(),
  }).eq("id", findingId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

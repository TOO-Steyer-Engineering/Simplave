"use server";

import { createClient } from "@/lib/database/server";
import {
  buildScenarioBaseline,
  applyScenarioInterventions,
  compareScenarioOutcomes,
  summarizeScenarioRisks,
} from "@/lib/documents/document-operations-scenarios-engine";
import {
  mapProfileToCardViewModel,
  mapDeltaToComparisonRow,
  mapManagerControlToSummary,
} from "@/lib/documents/document-operations-scenarios-view-model";
import type {
  ScenarioProfile,
  ScenarioRun,
  ManagerControl,
  ScenarioBaselineInput,
  ScenarioInterventionConfig,
} from "@/lib/documents/document-operations-scenarios-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToProfile(row: Record<string, unknown>): ScenarioProfile {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    code: row.code as string,
    name: row.name as string,
    status: row.status as ScenarioProfile["status"],
    scenarioType: row.scenario_type as ScenarioProfile["scenarioType"],
    assumptionConfig: (row.assumption_config as Record<string, unknown>) ?? {},
    thresholdProfile: (row.threshold_profile as Record<string, unknown>) ?? {},
    createdBy: row.created_by as string | null,
    updatedAt: row.updated_at as string,
  };
}

export async function createScenarioProfile(input: {
  code: string;
  name: string;
  scenarioType: string;
  assumptionConfig?: Record<string, unknown>;
  thresholdProfile?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_scenario_profiles").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    status: "draft",
    scenario_type: input.scenarioType,
    assumption_config: input.assumptionConfig ?? {},
    threshold_profile: input.thresholdProfile ?? {},
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateScenarioProfile(input: {
  id: string;
  name?: string;
  status?: string;
  assumptionConfig?: Record<string, unknown>;
  thresholdProfile?: Record<string, unknown>;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.status != null) updates.status = input.status;
  if (input.assumptionConfig != null) updates.assumption_config = input.assumptionConfig;
  if (input.thresholdProfile != null) updates.threshold_profile = input.thresholdProfile;
  const { error } = await supabase.schema("finance").from("operation_scenario_profiles").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveScenarioProfile(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_scenario_profiles").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function generateScenarioRun(input: {
  profileId: string;
  runScope: string;
  baselineInput: ScenarioBaselineInput;
  interventionConfig: ScenarioInterventionConfig;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: profile } = await supabase.schema("finance").from("operation_scenario_profiles").select("*").eq("id", input.profileId).eq("tenant_id", tenantId).single();
  if (!profile) return { success: false, error: "PROFILE_NOT_FOUND" };
  const baseline = buildScenarioBaseline(input.baselineInput);
  const proposed = applyScenarioInterventions(baseline, input.interventionConfig);
  const deltas = compareScenarioOutcomes(baseline, proposed);
  const risks = summarizeScenarioRisks(deltas);
  const resultPayload = { baseline, proposed, deltas, risks };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_scenario_runs").insert({
    tenant_id: tenantId,
    profile_id: input.profileId,
    run_scope: input.runScope,
    baseline_reference: input.baselineInput as unknown as Record<string, unknown>,
    intervention_config: input.interventionConfig as unknown as Record<string, unknown>,
    result_payload: resultPayload as unknown as Record<string, unknown>,
    run_status: "generated",
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadScenarioRunSummary(runId: string): Promise<{
  run: ScenarioRun | null;
  profile: ScenarioProfile | null;
}> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { run: null, profile: null };
  const { data: runRow } = await supabase.schema("finance").from("operation_scenario_runs").select("*").eq("id", runId).eq("tenant_id", tenantId).single();
  if (!runRow) return { run: null, profile: null };
  const run: ScenarioRun = {
    id: runRow.id,
    tenantId: runRow.tenant_id,
    profileId: runRow.profile_id,
    runScope: runRow.run_scope,
    baselineReference: (runRow.baseline_reference as Record<string, unknown>) ?? {},
    interventionConfig: (runRow.intervention_config as Record<string, unknown>) ?? {},
    resultPayload: (runRow.result_payload as Record<string, unknown>) ?? {},
    runStatus: runRow.run_status,
    createdBy: runRow.created_by,
    createdAt: runRow.created_at,
  };
  const { data: profileRow } = await supabase.schema("finance").from("operation_scenario_profiles").select("*").eq("id", run.profileId).eq("tenant_id", tenantId).single();
  const profile = profileRow ? mapDbToProfile(profileRow) : null;
  return { run, profile };
}

export async function loadScenarioComparison(runId: string): Promise<ReturnType<typeof mapDeltaToComparisonRow>[]> {
  const { run } = await loadScenarioRunSummary(runId);
  if (!run?.resultPayload?.deltas) return [];
  const deltas = run.resultPayload.deltas as Array<{ metric: string; baseline: number; proposed: number; delta: number; deltaPercent: number }>;
  return deltas.map((d) => mapDeltaToComparisonRow(d));
}

export async function loadManagerControls(controlScope?: string): Promise<ReturnType<typeof mapManagerControlToSummary>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  let q = supabase.schema("finance").from("operation_manager_controls").select("*").eq("tenant_id", tenantId).eq("status", "active");
  if (controlScope) q = q.eq("control_scope", controlScope);
  const { data: rows } = await q;
  return (rows ?? []).map((r) => mapManagerControlToSummary({
    id: r.id,
    tenantId: r.tenant_id,
    controlScope: r.control_scope,
    controlCode: r.control_code,
    controlValue: (r.control_value as Record<string, unknown>) ?? {},
    status: r.status,
    updatedBy: r.updated_by,
    updatedAt: r.updated_at,
  }));
}

export async function updateManagerControl(input: {
  controlScope: string;
  controlCode: string;
  controlValue: Record<string, unknown>;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { error } = await supabase.schema("finance").from("operation_manager_controls").upsert({
    tenant_id: tenantId,
    control_scope: input.controlScope,
    control_code: input.controlCode,
    control_value: input.controlValue,
    status: "active",
    updated_by: user.user?.id ?? null,
    updated_at: new Date().toISOString(),
  }, { onConflict: "tenant_id,control_scope,control_code" });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

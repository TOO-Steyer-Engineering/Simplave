"use server";

import { createClient } from "@/lib/database/server";
import {
  buildOperationalOptimizationInputs,
  generateOptimizationRecommendations,
  rankOptimizationRecommendations,
  summarizeRecommendationImpact,
} from "@/lib/documents/document-operations-optimization-engine";
import { mapRecommendationToListRow, mapToImpactCard, mapToRationalePanel } from "@/lib/documents/document-operations-optimization-view-model";
import type { OperationOptimizationProfile, OperationOptimizationRecommendation } from "@/lib/documents/document-operations-optimization-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function loadOperationOptimizationProfiles() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data } = await supabase.schema("finance").from("operation_optimization_profiles").select("id, code, name, status").eq("tenant_id", tenantId).eq("status", "active");
  return data ?? [];
}

export async function createOperationOptimizationProfile(input: {
  code: string;
  name: string;
  targetScope: string;
  weightingConfig?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_optimization_profiles").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    status: "draft",
    target_scope: input.targetScope,
    weighting_config: input.weightingConfig ?? {},
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationOptimizationProfile(id: string, input: Partial<{ name: string; status: string; targetScope: string }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_optimization_profiles").update({
    ...(input.name != null && { name: input.name }),
    ...(input.status != null && { status: input.status }),
    ...(input.targetScope != null && { target_scope: input.targetScope }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationOptimizationProfile(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationOptimizationProfile(id, { status: "archived" });
}

export async function runOperationOptimization(profileId: string): Promise<{ success: boolean; runId?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const { data: profileRow } = await supabase.schema("finance").from("operation_optimization_profiles").select("*").eq("id", profileId).eq("tenant_id", tenantId).single();
  if (!profileRow) return { success: false, error: "PROFILE_NOT_FOUND" };

  const profile: OperationOptimizationProfile = {
    id: profileRow.id,
    tenantId: profileRow.tenant_id,
    code: profileRow.code,
    name: profileRow.name,
    status: profileRow.status,
    targetScope: profileRow.target_scope,
    weightingConfig: (profileRow.weighting_config as Record<string, unknown>) ?? {},
    recommendationConfig: (profileRow.recommendation_config as Record<string, unknown>) ?? {},
    createdBy: profileRow.created_by,
    createdAt: profileRow.created_at,
    updatedAt: profileRow.updated_at,
  };

  const inputs = buildOperationalOptimizationInputs({ queuePressure: 0, remediationBacklog: 0, controlFindingCount: 0, riskOpenCount: 0 });
  const recs = generateOptimizationRecommendations(profile, inputs);

  const { data: user } = await supabase.auth.getUser();
  const { data: run, error: runErr } = await supabase.schema("finance").from("operation_optimization_runs").insert({
    tenant_id: tenantId,
    profile_id: profileId,
    run_scope: "full",
    summary: { recommendationCount: recs.length },
    status: "completed",
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (runErr) return { success: false, error: runErr.message };

  for (let i = 0; i < recs.length; i++) {
    const r = recs[i]!;
    await supabase.schema("finance").from("operation_optimization_recommendations").insert({
      tenant_id: tenantId,
      run_id: run.id,
      recommendation_type: r.recommendationType,
      priority_rank: r.priorityRank,
      rationale_payload: r.rationalePayload,
      expected_impact: r.expectedImpact,
      source_links: [],
    });
  }

  return { success: true, runId: run?.id };
}

export async function loadOperationOptimizationSummary(profileId?: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { runs: [], profiles: [] };

  let q = supabase.schema("finance").from("operation_optimization_runs").select("*").eq("tenant_id", tenantId).order("generated_at", { ascending: false }).limit(10);
  if (profileId) q = q.eq("profile_id", profileId);
  const { data: runs } = await q;

  const { data: profiles } = await supabase.schema("finance").from("operation_optimization_profiles").select("id, code, name, status").eq("tenant_id", tenantId);

  return { runs: runs ?? [], profiles: profiles ?? [] };
}

export async function loadOperationOptimizationRecommendations(runId?: string, status?: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];

  let q = supabase.schema("finance").from("operation_optimization_recommendations").select("*").eq("tenant_id", tenantId);
  if (runId) q = q.eq("run_id", runId);
  if (status) q = q.eq("status", status);
  const { data } = await q.order("priority_rank", { ascending: true });

  const recs = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    runId: r.run_id,
    recommendationType: r.recommendation_type,
    priorityRank: r.priority_rank,
    status: r.status,
    rationalePayload: (r.rationale_payload as Record<string, unknown>) ?? {},
    expectedImpact: (r.expected_impact as Record<string, unknown>) ?? {},
    sourceLinks: (r.source_links as unknown[]) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationOptimizationRecommendation[];

  const ranked = rankOptimizationRecommendations(recs);
  return ranked.map(mapRecommendationToListRow);
}

export async function reviewOperationOptimizationRecommendation(recommendationId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_optimization_recommendations").update({
    status: "reviewed",
    updated_at: new Date().toISOString(),
  }).eq("id", recommendationId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function dismissOperationOptimizationRecommendation(recommendationId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_optimization_recommendations").update({
    status: "dismissed",
    updated_at: new Date().toISOString(),
  }).eq("id", recommendationId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

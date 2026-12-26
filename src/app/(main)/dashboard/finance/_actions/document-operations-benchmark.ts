"use server";

import { createClient } from "@/lib/database/server";
import {
  computeOperationalHealthIndices,
  computeOperationalMaturityScore,
  summarizeBenchmarkDomains,
  compareHealthSnapshots,
  indicesFromScorePayload,
} from "@/lib/documents/document-operations-benchmark-engine";
import {
  mapToScorecard,
  mapToTrendWidget,
  mapToMaturityCard,
  mapToExecutiveBenchmarkSummary,
} from "@/lib/documents/document-operations-benchmark-view-model";
import type {
  OperationBenchmarkProfile,
  OperationHealthSnapshot,
  OperationMaturityAssessment,
} from "@/lib/documents/document-operations-benchmark-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createOperationBenchmarkProfile(input: {
  code: string;
  name: string;
  scoringConfig?: Record<string, unknown>;
  domainWeights?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_benchmark_profiles")
    .insert({
      tenant_id: tenantId,
      code: input.code,
      name: input.name,
      status: "draft",
      scoring_config: input.scoringConfig ?? {},
      domain_weights: input.domainWeights ?? {},
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationBenchmarkProfile(
  id: string,
  input: Partial<{ name: string; status: string; scoringConfig: Record<string, unknown>; domainWeights: Record<string, unknown> }>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_benchmark_profiles")
    .update({
      ...(input.name != null && { name: input.name }),
      ...(input.status != null && { status: input.status }),
      ...(input.scoringConfig != null && { scoring_config: input.scoringConfig }),
      ...(input.domainWeights != null && { domain_weights: input.domainWeights }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationBenchmarkProfile(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationBenchmarkProfile(id, { status: "archived" });
}

export async function generateOperationHealthSnapshot(
  profileId: string,
  periodType: string,
  periodStart: string,
  periodEnd: string,
  inputs?: Record<string, unknown>
): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const { data: profileRow } = await supabase
    .schema("finance")
    .from("operation_benchmark_profiles")
    .select("*")
    .eq("id", profileId)
    .eq("tenant_id", tenantId)
    .single();
  if (!profileRow) return { success: false, error: "PROFILE_NOT_FOUND" };

  const profile: OperationBenchmarkProfile = {
    id: profileRow.id,
    tenantId: profileRow.tenant_id,
    code: profileRow.code,
    name: profileRow.name,
    status: profileRow.status,
    scoringConfig: (profileRow.scoring_config as Record<string, unknown>) ?? {},
    domainWeights: (profileRow.domain_weights as Record<string, unknown>) ?? {},
    createdBy: profileRow.created_by,
    updatedAt: profileRow.updated_at,
  };

  const indices = computeOperationalHealthIndices(profile, inputs ?? {});
  const totalScore = computeOperationalMaturityScore(indices);
  const scorePayload: Record<string, number> = {};
  for (const i of indices) {
    scorePayload[i.domain] = i.score;
  }
  scorePayload["_total"] = totalScore;

  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_health_snapshots")
    .insert({
      tenant_id: tenantId,
      profile_id: profileId,
      period_type: periodType,
      period_start: periodStart,
      period_end: periodEnd,
      score_payload: scorePayload,
      generated_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadOperationHealthSnapshots(
  profileId: string,
  limit = 10
): Promise<{ snapshots: OperationHealthSnapshot[]; scorecard: ReturnType<typeof mapToScorecard>; trendWidget: ReturnType<typeof mapToTrendWidget> }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { snapshots: [], scorecard: { totalScore: 0, badge: "attention", domainScores: [] }, trendWidget: { comparisons: [] } };

  const { data: profileRow } = await supabase
    .schema("finance")
    .from("operation_benchmark_profiles")
    .select("*")
    .eq("id", profileId)
    .eq("tenant_id", tenantId)
    .single();
  if (!profileRow) return { snapshots: [], scorecard: { totalScore: 0, badge: "attention", domainScores: [] }, trendWidget: { comparisons: [] } };

  const { data } = await supabase
    .schema("finance")
    .from("operation_health_snapshots")
    .select("*")
    .eq("profile_id", profileId)
    .eq("tenant_id", tenantId)
    .order("generated_at", { ascending: false })
    .limit(limit);

  const snapshots = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    profileId: r.profile_id,
    periodType: r.period_type,
    periodStart: r.period_start,
    periodEnd: r.period_end,
    scorePayload: (r.score_payload as Record<string, unknown>) ?? {},
    generatedAt: r.generated_at,
    generatedBy: r.generated_by,
  })) as OperationHealthSnapshot[];

  const profile: OperationBenchmarkProfile = {
    id: profileRow.id,
    tenantId: profileRow.tenant_id,
    code: profileRow.code,
    name: profileRow.name,
    status: profileRow.status,
    scoringConfig: (profileRow.scoring_config as Record<string, unknown>) ?? {},
    domainWeights: (profileRow.domain_weights as Record<string, unknown>) ?? {},
    createdBy: profileRow.created_by,
    updatedAt: profileRow.updated_at,
  };

  const latest = snapshots[0];
  const indices = latest
    ? indicesFromScorePayload(latest.scorePayload as Record<string, unknown>, profile)
    : computeOperationalHealthIndices(profile, {});
  const comparison =
    snapshots.length >= 2
      ? compareHealthSnapshots(snapshots[1]!, snapshots[0]!)
      : undefined;
  const scorecard = mapToScorecard(indices, comparison);
  const trendWidget = comparison ? mapToTrendWidget(comparison) : { comparisons: [] };

  return { snapshots, scorecard, trendWidget };
}

export async function loadOperationBenchmarkSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { profiles: [], scorecard: null, trendWidget: null };

  const { data: profilesData } = await supabase
    .schema("finance")
    .from("operation_benchmark_profiles")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("status", "active");

  const profiles = (profilesData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    code: r.code,
    name: r.name,
    status: r.status,
    scoringConfig: (r.scoring_config as Record<string, unknown>) ?? {},
    domainWeights: (r.domain_weights as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    updatedAt: r.updated_at,
  })) as OperationBenchmarkProfile[];

  const firstProfile = profiles[0];
  if (!firstProfile) {
    return { profiles, scorecard: null, trendWidget: null };
  }

  const { scorecard, trendWidget } = await loadOperationHealthSnapshots(firstProfile.id, 5);
  return { profiles, scorecard, trendWidget };
}

export async function createOperationMaturityAssessment(input: {
  assessmentCode: string;
  title: string;
  scope?: Record<string, unknown>;
  summary?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_maturity_assessments")
    .insert({
      tenant_id: tenantId,
      assessment_code: input.assessmentCode,
      title: input.title,
      status: "draft",
      scope: input.scope ?? {},
      summary: input.summary ?? {},
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadOperationMaturityAssessments() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { assessments: [], maturityCards: [] };

  const { data } = await supabase
    .schema("finance")
    .from("operation_maturity_assessments")
    .select("*")
    .eq("tenant_id", tenantId)
    .neq("status", "archived");

  const assessments = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    assessmentCode: r.assessment_code,
    title: r.title,
    status: r.status,
    scope: (r.scope as Record<string, unknown>) ?? {},
    summary: (r.summary as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationMaturityAssessment[];

  const profile: OperationBenchmarkProfile = {
    id: "",
    tenantId,
    code: "",
    name: "",
    status: "active",
    scoringConfig: {},
    domainWeights: {},
    createdBy: null,
    updatedAt: "",
  };
  const indices = computeOperationalHealthIndices(profile, {});
  const domains = summarizeBenchmarkDomains(indices);
  const maturityCards = domains.map((d) => mapToMaturityCard(d));

  return { assessments, maturityCards };
}

"use server";

import { createClient } from "@/lib/database/server";
import {
  evaluateOperationalReadinessGates,
  computeCertificationResult,
  summarizeCertificationRun,
  isCertificationExpired,
  type GateEvaluationInputs,
} from "@/lib/documents/document-operations-certification-engine";
import {
  mapToCertificationCard,
  mapToReadinessBanner,
  mapToAdminCertificationSummary,
  mapGateToRowViewModel,
} from "@/lib/documents/document-operations-certification-view-model";
import type {
  OperationCertificationProfile,
  OperationReadinessGate,
  OperationCertificationRun,
  GateOutcomeDto,
} from "@/lib/documents/document-operations-certification-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createOperationCertificationProfile(input: {
  code: string;
  title: string;
  scope?: Record<string, unknown>;
  gateConfig?: Record<string, unknown>;
  validityDays?: number;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_certification_profiles")
    .insert({
      tenant_id: tenantId,
      code: input.code,
      title: input.title,
      status: "draft",
      scope: input.scope ?? {},
      gate_config: input.gateConfig ?? {},
      validity_days: input.validityDays ?? null,
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationCertificationProfile(
  id: string,
  input: Partial<{ title: string; status: string; scope: Record<string, unknown>; gateConfig: Record<string, unknown>; validityDays: number }>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_certification_profiles")
    .update({
      ...(input.title != null && { title: input.title }),
      ...(input.status != null && { status: input.status }),
      ...(input.scope != null && { scope: input.scope }),
      ...(input.gateConfig != null && { gate_config: input.gateConfig }),
      ...(input.validityDays != null && { validity_days: input.validityDays }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationCertificationProfile(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationCertificationProfile(id, { status: "archived" });
}

export async function runOperationCertification(
  profileId: string,
  inputs?: GateEvaluationInputs
): Promise<{ success: boolean; runId?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };

  const { data: profileRow } = await supabase
    .schema("finance")
    .from("operation_certification_profiles")
    .select("*")
    .eq("id", profileId)
    .eq("tenant_id", tenantId)
    .single();
  if (!profileRow) return { success: false, error: "PROFILE_NOT_FOUND" };

  const { data: gatesData } = await supabase
    .schema("finance")
    .from("operation_readiness_gates")
    .select("*")
    .eq("profile_id", profileId)
    .eq("tenant_id", tenantId);

  const gates = (gatesData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    profileId: r.profile_id,
    gateOrder: r.gate_order,
    gateCode: r.gate_code,
    gateType: r.gate_type,
    requirementConfig: (r.requirement_config as Record<string, unknown>) ?? {},
    severityIfFailed: r.severity_if_failed,
    blocking: r.blocking,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationReadinessGate[];

  const evalInputs = inputs ?? {};
  const gateOutcomes = evaluateOperationalReadinessGates(gates, evalInputs);
  const resultStatus = computeCertificationResult(gateOutcomes);

  const validityDays = profileRow.validity_days as number | null;
  let validUntil: string | null = null;
  if (validityDays != null && validityDays > 0) {
    const d = new Date();
    d.setDate(d.getDate() + validityDays);
    validUntil = d.toISOString();
  }

  const { data: user } = await supabase.auth.getUser();
  const { data: run, error: runErr } = await supabase
    .schema("finance")
    .from("operation_certification_runs")
    .insert({
      tenant_id: tenantId,
      profile_id: profileId,
      run_scope: evalInputs,
      result_status: resultStatus,
      result_payload: { gateOutcomes },
      valid_until: validUntil,
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (runErr) return { success: false, error: runErr.message };

  for (const outcome of gateOutcomes) {
    const gate = gates.find((g) => g.id === outcome.gateId);
    if (!gate) continue;
    await supabase.schema("finance").from("operation_certification_gate_results").insert({
      tenant_id: tenantId,
      run_id: run.id,
      gate_id: outcome.gateId,
      gate_result: outcome.result,
      rationale_payload: { rationale: outcome.rationale },
    });
  }

  return { success: true, runId: run?.id };
}

export async function loadOperationCertificationSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { profiles: [], runs: [], summary: null, readinessBanner: null, gateResults: [], certificationCard: null };

  const { data: profilesData } = await supabase
    .schema("finance")
    .from("operation_certification_profiles")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("status", "active");

  const profiles = (profilesData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    code: r.code,
    title: r.title,
    status: r.status,
    scope: (r.scope as Record<string, unknown>) ?? {},
    gateConfig: (r.gate_config as Record<string, unknown>) ?? {},
    validityDays: r.validity_days,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationCertificationProfile[];

  const profileId = profiles[0]?.id;
  if (!profileId) {
    return { profiles, runs: [], summary: null, readinessBanner: null, gateResults: [], certificationCard: null };
  }

  const { data: runsData } = await supabase
    .schema("finance")
    .from("operation_certification_runs")
    .select("*")
    .eq("profile_id", profileId)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(5);

  const runs = (runsData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    profileId: r.profile_id,
    runScope: (r.run_scope as Record<string, unknown>) ?? {},
    resultStatus: r.result_status,
    resultPayload: (r.result_payload as Record<string, unknown>) ?? {},
    validUntil: r.valid_until,
    createdBy: r.created_by,
    createdAt: r.created_at,
  })) as OperationCertificationRun[];

  const lastRun = runs[0];
  let summary = null;
  let readinessBanner = null;
  let gateResults: ReturnType<typeof mapGateToRowViewModel>[] = [];
  let certificationCard: ReturnType<typeof mapToCertificationCard> | null = null;

  if (lastRun) {
    const payload = lastRun.resultPayload as { gateOutcomes?: GateOutcomeDto[] };
    const gateOutcomes = payload?.gateOutcomes ?? [];
    const runSummary = summarizeCertificationRun(
      { ...lastRun, resultStatus: isCertificationExpired(lastRun) ? "expired" : lastRun.resultStatus },
      gateOutcomes
    );
    certificationCard = mapToCertificationCard(lastRun, runSummary);
    summary = mapToAdminCertificationSummary(runs, certificationCard);
    readinessBanner = mapToReadinessBanner(runSummary);
    gateResults = gateOutcomes.map(mapGateToRowViewModel);
  } else {
    summary = mapToAdminCertificationSummary(runs, null);
  }

  return { profiles, runs, summary, readinessBanner, gateResults, certificationCard };
}

export async function loadOperationCertificationRuns(profileId: string, limit = 10) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { runs: [], certificationCards: [] };

  const { data } = await supabase
    .schema("finance")
    .from("operation_certification_runs")
    .select("*")
    .eq("profile_id", profileId)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(limit);

  const runs = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    profileId: r.profile_id,
    runScope: (r.run_scope as Record<string, unknown>) ?? {},
    resultStatus: r.result_status,
    resultPayload: (r.result_payload as Record<string, unknown>) ?? {},
    validUntil: r.valid_until,
    createdBy: r.created_by,
    createdAt: r.created_at,
  })) as OperationCertificationRun[];

  const certificationCards = runs.map((run) => {
    const payload = run.resultPayload as { gateOutcomes?: GateOutcomeDto[] };
    const gateOutcomes = payload?.gateOutcomes ?? [];
    const runSummary = summarizeCertificationRun(run, gateOutcomes);
    return mapToCertificationCard(run, runSummary);
  });

  return { runs, certificationCards };
}

export async function loadOperationReadinessGates(profileId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { gates: [], gateRows: [] };

  const { data } = await supabase
    .schema("finance")
    .from("operation_readiness_gates")
    .select("*")
    .eq("profile_id", profileId)
    .eq("tenant_id", tenantId)
    .order("gate_order", { ascending: true });

  const gates = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    profileId: r.profile_id,
    gateOrder: r.gate_order,
    gateCode: r.gate_code,
    gateType: r.gate_type,
    requirementConfig: (r.requirement_config as Record<string, unknown>) ?? {},
    severityIfFailed: r.severity_if_failed,
    blocking: r.blocking,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationReadinessGate[];

  const gateRows = gates.map((g) => ({
    gateId: g.id,
    gateCode: g.gateCode,
    gateType: g.gateType,
    requirementConfig: g.requirementConfig,
    blocking: g.blocking,
  }));

  return { gates, gateRows };
}

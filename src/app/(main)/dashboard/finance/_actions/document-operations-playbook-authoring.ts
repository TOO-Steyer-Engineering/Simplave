"use server";

import { createClient } from "@/lib/database/server";
import {
  validatePlaybookDraft,
  validatePlaybookEvidenceRequirements,
  validatePlaybookTransitions,
  summarizePlaybookDraftReadiness,
} from "@/lib/documents/document-operations-playbook-authoring-engine";
import {
  simulatePlaybookDraft,
  summarizeSimulationResult,
  previewPlaybookEligibility,
} from "@/lib/documents/document-operations-playbook-simulation";
import {
  mapDraftToFormViewModel,
  mapFindingsToValidationPanel,
  mapTraceToViewModel,
  mapToReadinessBadge,
} from "@/lib/documents/document-operations-playbook-authoring-view-model";
import type { OperationPlaybookDraft, OperationPlaybookDraftStep, SimulationContext } from "@/lib/documents/document-operations-playbook-authoring-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function toDraft(r: { id: string; tenant_id: string; base_playbook_id: string | null; code: string; name: string; status: string; scope_filters: unknown; simulation_defaults: unknown; validation_summary: unknown; created_by: string | null; created_at: string; updated_at: string }): OperationPlaybookDraft {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    basePlaybookId: r.base_playbook_id,
    code: r.code,
    name: r.name,
    status: r.status as OperationPlaybookDraft["status"],
    scopeFilters: (r.scope_filters as Record<string, unknown>) ?? {},
    simulationDefaults: (r.simulation_defaults as Record<string, unknown>) ?? {},
    validationSummary: (r.validation_summary as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toStep(r: { id: string; tenant_id: string; draft_id: string; step_order: number; action_type: string; requirement_type: string; skippable: boolean; conditional_logic: unknown; evidence_requirements: unknown; transition_payload: unknown; created_at: string; updated_at: string }): OperationPlaybookDraftStep {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    draftId: r.draft_id,
    stepOrder: r.step_order,
    actionType: r.action_type,
    requirementType: r.requirement_type,
    skippable: r.skippable,
    conditionalLogic: (r.conditional_logic as Record<string, unknown>) ?? {},
    evidenceRequirements: (r.evidence_requirements as Record<string, unknown>) ?? {},
    transitionPayload: (r.transition_payload as Record<string, unknown>) ?? {},
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export async function createPlaybookDraft(input: { code: string; name: string; basePlaybookId?: string }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_playbook_drafts").insert({
    tenant_id: tenantId,
    base_playbook_id: input.basePlaybookId ?? null,
    code: input.code,
    name: input.name,
    status: "draft",
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updatePlaybookDraft(id: string, input: Partial<{ name: string; status: string; scopeFilters: Record<string, unknown> }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_playbook_drafts").update({
    ...(input.name != null && { name: input.name }),
    ...(input.status != null && { status: input.status }),
    ...(input.scopeFilters != null && { scope_filters: input.scopeFilters }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archivePlaybookDraft(id: string): Promise<{ success: boolean; error?: string }> {
  return updatePlaybookDraft(id, { status: "archived" });
}

export async function publishPlaybookDraft(id: string): Promise<{ success: boolean; playbookId?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: draft } = await supabase.schema("finance").from("operation_playbook_drafts").select("*").eq("id", id).eq("tenant_id", tenantId).single();
  if (!draft || draft.status !== "validated") return { success: false, error: "DRAFT_NOT_VALIDATED" };
  const { data: user } = await supabase.auth.getUser();
  const { data: pb, error } = await supabase.schema("finance").from("operation_playbooks").insert({
    tenant_id: tenantId,
    code: draft.code,
    title: draft.name,
    playbook_status: "active",
    created_by: user?.user?.id ?? null,
    updated_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_playbook_drafts").update({ status: "published", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  return { success: true, playbookId: pb?.id };
}

export async function savePlaybookDraftStep(draftId: string, input: { stepOrder: number; actionType: string; requirementType?: string; skippable?: boolean }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data, error } = await supabase.schema("finance").from("operation_playbook_draft_steps").insert({
    tenant_id: tenantId,
    draft_id: draftId,
    step_order: input.stepOrder,
    action_type: input.actionType,
    requirement_type: input.requirementType ?? "mandatory",
    skippable: input.skippable ?? false,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function deletePlaybookDraftStep(stepId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_playbook_draft_steps").delete().eq("id", stepId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function runPlaybookDraftValidation(draftId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { validation: { findings: [], issueCount: 0 }, readiness: null };

  const { data: draftRow } = await supabase.schema("finance").from("operation_playbook_drafts").select("*").eq("id", draftId).eq("tenant_id", tenantId).single();
  if (!draftRow) return { validation: { findings: [], issueCount: 0 }, readiness: null };

  const { data: stepsData } = await supabase.schema("finance").from("operation_playbook_draft_steps").select("*").eq("draft_id", draftId).eq("tenant_id", tenantId);
  const draft = toDraft(draftRow);
  const steps = (stepsData ?? []).map(toStep);

  const v1 = validatePlaybookDraft(draft, steps);
  const v2 = validatePlaybookEvidenceRequirements(steps);
  const v3 = validatePlaybookTransitions(steps);
  const findings = [...v1, ...v2, ...v3];
  const validation = mapFindingsToValidationPanel(findings);
  const summary = summarizePlaybookDraftReadiness(draft, steps, findings);
  const readiness = mapToReadinessBadge(summary);

  await supabase.schema("finance").from("operation_playbook_drafts").update({
    validation_summary: { findings, issueCount: findings.length },
    updated_at: new Date().toISOString(),
  }).eq("id", draftId).eq("tenant_id", tenantId);

  return { validation, readiness, summary };
}

export async function runPlaybookDraftSimulation(draftId: string, context: SimulationContext) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { trace: [], summary: null, eligibility: null };

  const { data: draftRow } = await supabase.schema("finance").from("operation_playbook_drafts").select("*").eq("id", draftId).eq("tenant_id", tenantId).single();
  if (!draftRow) return { trace: [], summary: null, eligibility: null };

  const { data: stepsData } = await supabase.schema("finance").from("operation_playbook_draft_steps").select("*").eq("draft_id", draftId).eq("tenant_id", tenantId);
  const draft = toDraft(draftRow);
  const steps = (stepsData ?? []).map(toStep);

  const trace = simulatePlaybookDraft(draft, steps, context);
  const summary = summarizeSimulationResult(trace);
  const eligibility = previewPlaybookEligibility(draft, context);

  const { data: user } = await supabase.auth.getUser();
  await supabase.schema("finance").from("operation_playbook_simulations").insert({
    tenant_id: tenantId,
    draft_id: draftId,
    simulation_mode: context.mode,
    context_payload: context.contextPayload ?? {},
    result_payload: { trace, summary },
    status: "completed",
    created_by: user?.user?.id ?? null,
  });

  return { trace: trace.map(mapTraceToViewModel), summary, eligibility };
}

export async function loadPlaybookDraftSummary(draftId?: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { drafts: [], selected: null };

  let q = supabase.schema("finance").from("operation_playbook_drafts").select("*").eq("tenant_id", tenantId).neq("status", "archived");
  if (draftId) q = q.eq("id", draftId);
  const { data: draftsData } = await q.order("updated_at", { ascending: false });

  const drafts = (draftsData ?? []).map(toDraft);
  const selected = draftId
    ? (drafts.find((d) => d.id === draftId) ?? null)
    : (drafts[0] ?? null);

  if (!selected) return { drafts: drafts.map((d) => mapDraftToFormViewModel(d, 0)), selected: null };

  const { data: stepsData } = await supabase.schema("finance").from("operation_playbook_draft_steps").select("*").eq("draft_id", selected.id).eq("tenant_id", tenantId);
  const stepCount = (stepsData ?? []).length;

  return {
    drafts: drafts.map((d) => mapDraftToFormViewModel(d, d.id === selected.id ? stepCount : 0)),
    selected: mapDraftToFormViewModel(selected, stepCount),
  };
}

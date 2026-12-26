"use server";

import { createClient } from "@/lib/database/server";
import {
  computeOperationalAdoptionState,
  detectAdoptionBlockers,
  resolveRecommendedNextAdoptionSteps,
} from "@/lib/documents/document-operations-adoption-engine";
import {
  mapToProgramCard,
  mapToMilestoneTimeline,
  mapToCheckpointSummary,
} from "@/lib/documents/document-operations-adoption-view-model";
import type {
  OperationOnboardingProgram,
  OperationAdoptionMilestone,
  OperationAdoptionCheckpoint,
} from "@/lib/documents/document-operations-adoption-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createOperationOnboardingProgram(input: {
  programCode: string;
  title: string;
  scope?: Record<string, unknown>;
  milestoneConfig?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .schema("finance")
    .from("operation_onboarding_programs")
    .insert({
      tenant_id: tenantId,
      program_code: input.programCode,
      title: input.title,
      status: "draft",
      scope: input.scope ?? {},
      milestone_config: input.milestoneConfig ?? {},
      created_by: user?.user?.id ?? null,
    })
    .select("id")
    .single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationOnboardingProgram(
  id: string,
  input: Partial<{ title: string; status: string; scope: Record<string, unknown>; milestoneConfig: Record<string, unknown> }>
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase
    .schema("finance")
    .from("operation_onboarding_programs")
    .update({
      ...(input.title != null && { title: input.title }),
      ...(input.status != null && { status: input.status }),
      ...(input.scope != null && { scope: input.scope }),
      ...(input.milestoneConfig != null && { milestone_config: input.milestoneConfig }),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationOnboardingProgram(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationOnboardingProgram(id, { status: "archived" });
}

export async function loadOperationOnboardingSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId)
    return { programs: [], programCards: [], progressWidget: null, timeline: { milestones: [] } };

  const { data: programsData } = await supabase
    .schema("finance")
    .from("operation_onboarding_programs")
    .select("*")
    .eq("tenant_id", tenantId)
    .neq("status", "archived");

  const programs = (programsData ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    programCode: r.program_code,
    title: r.title,
    status: r.status,
    scope: (r.scope as Record<string, unknown>) ?? {},
    milestoneConfig: (r.milestone_config as Record<string, unknown>) ?? {},
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationOnboardingProgram[];

  const programCards = [];
  let progressWidget = null;

  for (const program of programs) {
    const { data: milestonesData } = await supabase
      .schema("finance")
      .from("operation_adoption_milestones")
      .select("*")
      .eq("program_id", program.id)
      .eq("tenant_id", tenantId);
    const { data: checkpointsData } = await supabase
      .schema("finance")
      .from("operation_adoption_checkpoints")
      .select("*")
      .eq("program_id", program.id)
      .eq("tenant_id", tenantId);

    const milestones = (milestonesData ?? []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      programId: r.program_id,
      milestoneOrder: r.milestone_order,
      milestoneCode: r.milestone_code,
      milestoneType: r.milestone_type,
      status: r.status,
      requirementConfig: (r.requirement_config as Record<string, unknown>) ?? {},
      completedAt: r.completed_at,
      updatedAt: r.updated_at,
    })) as OperationAdoptionMilestone[];

    const checkpoints = (checkpointsData ?? []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      programId: r.program_id,
      checkpointType: r.checkpoint_type,
      checkpointStatus: r.checkpoint_status,
      sourceReference: (r.source_reference as Record<string, unknown>) ?? {},
      summaryPayload: (r.summary_payload as Record<string, unknown>) ?? {},
      updatedAt: r.updated_at,
    })) as OperationAdoptionCheckpoint[];

    const state = computeOperationalAdoptionState(milestones, checkpoints);
    const blockers = detectAdoptionBlockers(milestones, checkpoints, {});
    const nextSteps = resolveRecommendedNextAdoptionSteps(milestones, checkpoints);
    programCards.push(mapToProgramCard(program, state, blockers));

    if (programs[0]?.id === program.id) {
      progressWidget = {
        progressPercent: state.progressPercent,
        completedCount: state.completedCount,
        totalCount: state.totalCount,
        blockedCount: state.blockedCount,
        nextSteps,
        blockers,
        badge: mapToProgramCard(program, state, blockers).badge,
      };
    }
  }

  const firstProgram = programs[0];
  let timeline = { milestones: [] as Array<{ code: string; type: string; status: string; completedAt: string | null }> };
  if (firstProgram) {
    const { data: ms } = await supabase
      .schema("finance")
      .from("operation_adoption_milestones")
      .select("*")
      .eq("program_id", firstProgram.id)
      .eq("tenant_id", tenantId)
      .order("milestone_order", { ascending: true });
    const milestones = (ms ?? []).map((r) => ({
      id: r.id,
      tenantId: r.tenant_id,
      programId: r.program_id,
      milestoneOrder: r.milestone_order,
      milestoneCode: r.milestone_code,
      milestoneType: r.milestone_type,
      status: r.status,
      requirementConfig: (r.requirement_config as Record<string, unknown>) ?? {},
      completedAt: r.completed_at,
      updatedAt: r.updated_at,
    })) as OperationAdoptionMilestone[];
    timeline = mapToMilestoneTimeline(milestones);
  }

  return { programs, programCards, progressWidget, timeline };
}

export async function loadOperationAdoptionMilestones(programId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { milestones: [], timeline: { milestones: [] } };

  const { data } = await supabase
    .schema("finance")
    .from("operation_adoption_milestones")
    .select("*")
    .eq("program_id", programId)
    .eq("tenant_id", tenantId)
    .order("milestone_order", { ascending: true });

  const milestones = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    programId: r.program_id,
    milestoneOrder: r.milestone_order,
    milestoneCode: r.milestone_code,
    milestoneType: r.milestone_type,
    status: r.status,
    requirementConfig: (r.requirement_config as Record<string, unknown>) ?? {},
    completedAt: r.completed_at,
    updatedAt: r.updated_at,
  })) as OperationAdoptionMilestone[];

  const timeline = mapToMilestoneTimeline(milestones);
  return { milestones, timeline };
}

export async function loadOperationAdoptionCheckpoints(programId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { checkpoints: [], summary: { checkpoints: [] } };

  const { data } = await supabase
    .schema("finance")
    .from("operation_adoption_checkpoints")
    .select("*")
    .eq("program_id", programId)
    .eq("tenant_id", tenantId);

  const checkpoints = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    programId: r.program_id,
    checkpointType: r.checkpoint_type,
    checkpointStatus: r.checkpoint_status,
    sourceReference: (r.source_reference as Record<string, unknown>) ?? {},
    summaryPayload: (r.summary_payload as Record<string, unknown>) ?? {},
    updatedAt: r.updated_at,
  })) as OperationAdoptionCheckpoint[];

  const summary = mapToCheckpointSummary(checkpoints);
  return { checkpoints, summary };
}

export async function recordOperationAdoptionMilestoneProgress(
  milestoneId: string,
  status: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const update: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (status === "completed") {
    update.completed_at = new Date().toISOString();
  }
  const { error } = await supabase
    .schema("finance")
    .from("operation_adoption_milestones")
    .update(update)
    .eq("id", milestoneId)
    .eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

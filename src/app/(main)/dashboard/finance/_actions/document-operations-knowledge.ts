"use server";

import { createClient } from "@/lib/database/server";
import {
  resolveApplicableResolutionPatterns,
  rankResolutionPatterns,
  buildGuidanceRecommendationSet,
  summarizeKnowledgeCoverage,
} from "@/lib/documents/document-operations-knowledge-engine";
import {
  mapPatternToCardViewModel,
  mapLessonToCardViewModel,
  mapRecommendationToCardViewModel,
} from "@/lib/documents/document-operations-knowledge-view-model";
import type {
  ResolutionPattern,
  LessonLearned,
  KnowledgeContext,
} from "@/lib/documents/document-operations-knowledge-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToPattern(row: Record<string, unknown>): ResolutionPattern {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    code: row.code as string,
    title: row.title as string,
    status: row.status as ResolutionPattern["status"],
    documentTypeFilter: row.document_type_filter as string | null,
    operationTypeFilter: row.operation_type_filter as string | null,
    severityFilter: row.severity_filter as string | null,
    complianceFilter: row.compliance_filter as string | null,
    contextFilter: row.context_filter as string | null,
    summary: row.summary as string | null,
    guidanceMarkdown: row.guidance_markdown as string | null,
    guidancePayload: (row.guidance_payload as Record<string, unknown>) ?? {},
    linkedPlaybookId: row.linked_playbook_id as string | null,
    linkedReviewActionId: row.linked_review_action_id as string | null,
  };
}

function mapDbToLesson(row: Record<string, unknown>): LessonLearned {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    sourceType: row.source_type as LessonLearned["sourceType"],
    sourceReferenceId: row.source_reference_id as string | null,
    title: row.title as string,
    summary: row.summary as string | null,
    rootCauseCategory: row.root_cause_category as string | null,
    impactLevel: row.impact_level as string | null,
    recommendationSummary: row.recommendation_summary as string | null,
    status: row.status as string,
    createdAt: row.created_at as string,
  };
}

export async function createResolutionPattern(input: {
  code: string;
  title: string;
  summary?: string | null;
  documentTypeFilter?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_resolution_patterns").insert({
    tenant_id: tenantId,
    code: input.code,
    title: input.title,
    summary: input.summary ?? null,
    document_type_filter: input.documentTypeFilter ?? null,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateResolutionPattern(input: {
  id: string;
  title?: string;
  summary?: string | null;
  status?: string;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.title != null) updates.title = input.title;
  if (input.summary != null) updates.summary = input.summary;
  if (input.status != null) updates.status = input.status;
  const { error } = await supabase.schema("finance").from("operation_resolution_patterns").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveResolutionPattern(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_resolution_patterns").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function createLessonLearned(input: {
  sourceType: string;
  sourceReferenceId?: string | null;
  title: string;
  summary?: string | null;
  rootCauseCategory?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_lessons_learned").insert({
    tenant_id: tenantId,
    source_type: input.sourceType,
    source_reference_id: input.sourceReferenceId ?? null,
    title: input.title,
    summary: input.summary ?? null,
    root_cause_category: input.rootCauseCategory ?? null,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function linkGuidanceToTarget(input: {
  patternId: string;
  targetType: string;
  targetReferenceId: string;
  linkReason?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_guidance_links").insert({
    tenant_id: tenantId,
    pattern_id: input.patternId,
    target_type: input.targetType,
    target_reference_id: input.targetReferenceId,
    link_reason: input.linkReason ?? null,
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function recordGuidanceFeedback(input: {
  patternId: string;
  documentId?: string | null;
  usefulnessRating?: number | null;
  appliedFlag?: boolean;
  feedbackNote?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { error } = await supabase.schema("finance").from("operation_guidance_feedback").insert({
    tenant_id: tenantId,
    pattern_id: input.patternId,
    document_id: input.documentId ?? null,
    usefulness_rating: input.usefulnessRating ?? null,
    applied_flag: input.appliedFlag ?? false,
    feedback_note: input.feedbackNote ?? null,
    created_by: user.user?.id ?? null,
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function loadOperationKnowledgeSummary(tenantId?: string): Promise<ReturnType<typeof summarizeKnowledgeCoverage>> {
  const supabase = await createClient();
  const tid = tenantId ?? (await getTenantId(supabase));
  if (!tid) return { total: 0, active: 0, byDocumentType: {} };
  const { data } = await supabase.schema("finance").from("operation_resolution_patterns").select("*").eq("tenant_id", tid);
  const patterns = (data ?? []).map(mapDbToPattern);
  return summarizeKnowledgeCoverage(patterns);
}

export async function loadApplicableResolutionPatterns(
  context: KnowledgeContext,
  tenantId?: string
): Promise<ReturnType<typeof mapRecommendationToCardViewModel>[]> {
  const supabase = await createClient();
  const tid = tenantId ?? (await getTenantId(supabase));
  if (!tid) return [];
  const { data } = await supabase.schema("finance").from("operation_resolution_patterns").select("*").eq("tenant_id", tid);
  const patterns = (data ?? []).map(mapDbToPattern);
  const recommendations = buildGuidanceRecommendationSet(patterns, context, 5);
  return recommendations.map(mapRecommendationToCardViewModel);
}

export async function loadLessonsLearned(tenantId?: string): Promise<ReturnType<typeof mapLessonToCardViewModel>[]> {
  const supabase = await createClient();
  const tid = tenantId ?? (await getTenantId(supabase));
  if (!tid) return [];
  const { data } = await supabase.schema("finance").from("operation_lessons_learned").select("*").eq("tenant_id", tid).order("created_at", { ascending: false }).limit(20);
  return (data ?? []).map((r) => mapLessonToCardViewModel(mapDbToLesson(r)));
}

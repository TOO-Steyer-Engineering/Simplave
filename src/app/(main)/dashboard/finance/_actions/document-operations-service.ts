"use server";

import { createClient } from "@/lib/database/server";
import {
  resolveEffectiveServiceProfile,
  summarizeEffectiveServiceProfile,
} from "@/lib/documents/document-operations-service-engine";
import { mapToServiceProfileCard, mapObligationToListRow, mapToBreachBanner } from "@/lib/documents/document-operations-service-view-model";
import type { OperationServiceProfile, OperationServiceProfileAssignment, OperationServiceObligation } from "@/lib/documents/document-operations-service-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function toProfile(r: { id: string; tenant_id: string; code: string; name: string; status: string; profile_scope: string; filters: unknown; response_commitment: unknown; handling_window: unknown; escalation_ladder: unknown; communication_expectations: unknown; review_expectations: unknown }): OperationServiceProfile {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    code: r.code,
    name: r.name,
    status: r.status as OperationServiceProfile["status"],
    profileScope: r.profile_scope,
    filters: (r.filters as Record<string, unknown>) ?? {},
    responseCommitment: (r.response_commitment as Record<string, unknown>) ?? {},
    handlingWindow: (r.handling_window as Record<string, unknown>) ?? {},
    escalationLadder: (r.escalation_ladder as unknown[]) ?? [],
    communicationExpectations: (r.communication_expectations as Record<string, unknown>) ?? {},
    reviewExpectations: (r.review_expectations as Record<string, unknown>) ?? {},
    createdBy: null,
    createdAt: "",
    updatedAt: "",
  };
}

function toAssignment(r: { id: string; tenant_id: string; document_id: string | null; operation_id: string | null; case_group_id: string | null; profile_id: string; assignment_source: string; assigned_at: string; assigned_by: string | null }): OperationServiceProfileAssignment {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    documentId: r.document_id,
    operationId: r.operation_id,
    caseGroupId: r.case_group_id,
    profileId: r.profile_id,
    assignmentSource: r.assignment_source as OperationServiceProfileAssignment["assignmentSource"],
    assignedAt: r.assigned_at,
    assignedBy: r.assigned_by,
  };
}

function toObligation(r: { id: string; tenant_id: string; document_id: string | null; operation_id: string | null; profile_id: string; obligation_type: string; obligation_status: string; due_at: string | null; payload: unknown }): OperationServiceObligation {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    documentId: r.document_id,
    operationId: r.operation_id,
    profileId: r.profile_id,
    obligationType: r.obligation_type,
    obligationStatus: r.obligation_status as OperationServiceObligation["obligationStatus"],
    dueAt: r.due_at,
    payload: (r.payload as Record<string, unknown>) ?? {},
    createdAt: "",
    updatedAt: "",
  };
}

export async function createOperationServiceProfile(input: {
  code: string;
  name: string;
  profileScope: string;
  filters?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_service_profiles").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    status: "draft",
    profile_scope: input.profileScope,
    filters: input.filters ?? {},
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationServiceProfile(id: string, input: Partial<{ name: string; status: string; profileScope: string; filters: Record<string, unknown> }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_service_profiles").update({
    ...(input.name != null && { name: input.name }),
    ...(input.status != null && { status: input.status }),
    ...(input.profileScope != null && { profile_scope: input.profileScope }),
    ...(input.filters != null && { filters: input.filters }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationServiceProfile(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationServiceProfile(id, { status: "archived" });
}

export async function assignOperationServiceProfile(input: {
  documentId?: string;
  operationId?: string;
  caseGroupId?: string;
  profileId: string;
  assignmentSource: "policy" | "manual" | "inherited" | "system";
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_service_profile_assignments").insert({
    tenant_id: tenantId,
    document_id: input.documentId ?? null,
    operation_id: input.operationId ?? null,
    case_group_id: input.caseGroupId ?? null,
    profile_id: input.profileId,
    assignment_source: input.assignmentSource,
    assigned_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadEffectiveOperationServiceProfile(input: { documentId?: string; operationId?: string; caseGroupId?: string }) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return null;

  let q = supabase.schema("finance").from("operation_service_profile_assignments").select("*").eq("tenant_id", tenantId);
  if (input.documentId) q = q.eq("document_id", input.documentId);
  else if (input.operationId) q = q.eq("operation_id", input.operationId);
  else if (input.caseGroupId) q = q.eq("case_group_id", input.caseGroupId);
  else return null;
  const { data: assignments } = await q;
  const { data: profiles } = await supabase.schema("finance").from("operation_service_profiles").select("*").eq("tenant_id", tenantId);
  const profileList = (profiles ?? []).map(toProfile);
  const assignmentList = (assignments ?? []).map(toAssignment);
  const effective = resolveEffectiveServiceProfile(assignmentList, profileList);
  if (!effective) return null;
  const profile = profileList.find((p) => p.id === effective.profileId);
  if (!profile) return null;
  const { data: obligations } = await supabase.schema("finance").from("operation_service_obligations").select("*").eq("profile_id", effective.profileId).eq("tenant_id", tenantId);
  const obligationList = (obligations ?? []).map(toObligation);
  const summary = summarizeEffectiveServiceProfile(effective, profile, obligationList);
  return {
    profile: mapToServiceProfileCard(summary),
    obligations: obligationList.map(mapObligationToListRow),
    breachBanners: obligationList.filter((o) => o.obligationStatus === "breached").map((o) => mapToBreachBanner(o, profile.name)),
  };
}

export async function loadOperationServiceObligations(input: { documentId?: string; operationId?: string; profileId?: string }) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  let q = supabase.schema("finance").from("operation_service_obligations").select("*").eq("tenant_id", tenantId);
  if (input.documentId) q = q.eq("document_id", input.documentId);
  if (input.operationId) q = q.eq("operation_id", input.operationId);
  if (input.profileId) q = q.eq("profile_id", input.profileId);
  const { data } = await q;
  return (data ?? []).map((r) => mapObligationToListRow(toObligation(r)));
}

export async function loadOperationServiceProfiles() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data } = await supabase.schema("finance").from("operation_service_profiles").select("id, code, name, status").eq("tenant_id", tenantId);
  return (data ?? []).map((p) => ({ id: p.id, code: p.code, name: p.name, status: p.status }));
}

export async function waiveOperationServiceObligation(obligationId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_service_obligations").update({
    obligation_status: "waived",
    updated_at: new Date().toISOString(),
  }).eq("id", obligationId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

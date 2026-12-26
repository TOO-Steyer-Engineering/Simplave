"use server";

import { createClient } from "@/lib/database/server";
import { summarizeRiskRegister, summarizeExceptionRegister, summarizeRemediationProgram } from "@/lib/documents/document-operations-risk-engine";
import { mapRiskToRegisterRow, mapExceptionToRegisterRow, mapToRemediationProgressCard } from "@/lib/documents/document-operations-risk-view-model";
import type { OperationRiskRecord, OperationExceptionRecord, OperationRemediationProgram, OperationRemediationProgramItem } from "@/lib/documents/document-operations-risk-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function createOperationalRisk(input: {
  riskCode: string;
  title: string;
  riskCategory: string;
  severity: string;
  likelihood: string;
  summary?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_risk_register").insert({
    tenant_id: tenantId,
    risk_code: input.riskCode,
    title: input.title,
    risk_category: input.riskCategory,
    severity: input.severity,
    likelihood: input.likelihood,
    status: "open",
    summary: input.summary ?? null,
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationalRisk(id: string, input: Partial<{ title: string; status: string; severity: string }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_risk_register").update({
    ...(input.title != null && { title: input.title }),
    ...(input.status != null && { status: input.status }),
    ...(input.severity != null && { severity: input.severity }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationalRisk(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationalRisk(id, { status: "archived" });
}

export async function createOperationalExceptionRecord(input: {
  exceptionCode: string;
  title: string;
  exceptionType: string;
  justification?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_exception_register").insert({
    tenant_id: tenantId,
    exception_code: input.exceptionCode,
    title: input.title,
    exception_type: input.exceptionType,
    status: "open",
    justification: input.justification ?? null,
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationalExceptionRecord(id: string, input: Partial<{ title: string; status: string; justification: string }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_exception_register").update({
    ...(input.title != null && { title: input.title }),
    ...(input.status != null && { status: input.status }),
    ...(input.justification != null && { justification: input.justification }),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationalExceptionRecord(id: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationalExceptionRecord(id, { status: "closed" });
}

export async function createRemediationProgram(input: { programCode: string; title: string; summary?: string }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_remediation_programs").insert({
    tenant_id: tenantId,
    program_code: input.programCode,
    title: input.title,
    status: "draft",
    summary: input.summary ?? null,
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateRemediationProgram(id: string, input: Partial<{ title: string; status: string }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_remediation_programs").update({
    ...(input.title != null && { title: input.title }),
    ...(input.status != null && { status: input.status }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveRemediationProgram(id: string): Promise<{ success: boolean; error?: string }> {
  return updateRemediationProgram(id, { status: "archived" });
}

export async function addRemediationProgramItem(programId: string, input: { itemOrder: number; sourceType: string; sourceReference?: Record<string, unknown> }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data, error } = await supabase.schema("finance").from("operation_remediation_program_items").insert({
    tenant_id: tenantId,
    program_id: programId,
    item_order: input.itemOrder,
    source_type: input.sourceType,
    source_reference: input.sourceReference ?? {},
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateRemediationProgramItem(itemId: string, input: Partial<{ itemStatus: string }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_remediation_program_items").update({
    ...(input.itemStatus != null && { item_status: input.itemStatus }),
  }).eq("id", itemId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function linkOperationalRegisterContext(input: {
  linkType: string;
  riskId?: string;
  exceptionId?: string;
  documentId?: string;
  operationId?: string;
  caseGroupId?: string;
  controlFindingId?: string;
  serviceObligationId?: string;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data, error } = await supabase.schema("finance").from("operation_register_links").insert({
    tenant_id: tenantId,
    link_type: input.linkType,
    risk_id: input.riskId ?? null,
    exception_id: input.exceptionId ?? null,
    document_id: input.documentId ?? null,
    operation_id: input.operationId ?? null,
    case_group_id: input.caseGroupId ?? null,
    control_finding_id: input.controlFindingId ?? null,
    service_obligation_id: input.serviceObligationId ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function loadOperationalRiskSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { risks: [], summary: { totalRisks: 0, openCount: 0, bySeverity: {} } };

  const { data } = await supabase.schema("finance").from("operation_risk_register").select("*").eq("tenant_id", tenantId);
  const risks = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    riskCode: r.risk_code,
    title: r.title,
    riskCategory: r.risk_category,
    severity: r.severity,
    likelihood: r.likelihood,
    status: r.status,
    summary: r.summary,
    ownerUserId: r.owner_user_id,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  })) as OperationRiskRecord[];
  const summary = summarizeRiskRegister(risks);
  return { risks: risks.map(mapRiskToRegisterRow), summary };
}

export async function loadOperationalExceptionSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { exceptions: [], total: 0, approvedCount: 0 };

  const { data } = await supabase.schema("finance").from("operation_exception_register").select("*").eq("tenant_id", tenantId);
  const exceptions = (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    exceptionCode: r.exception_code,
    title: r.title,
    exceptionType: r.exception_type,
    status: r.status,
    justification: r.justification,
    approvedBy: r.approved_by,
    approvedAt: r.approved_at,
    expiresAt: r.expires_at,
    createdBy: r.created_by,
    createdAt: r.created_at,
  })) as OperationExceptionRecord[];
  const excSummary = summarizeExceptionRegister(exceptions);
  return { exceptions: exceptions.map(mapExceptionToRegisterRow), ...excSummary };
}

export async function loadRemediationProgramSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { programs: [] };

  const { data: programsData } = await supabase.schema("finance").from("operation_remediation_programs").select("*").eq("tenant_id", tenantId);
  const programs = (programsData ?? []).map((p) => ({
    id: p.id,
    tenantId: p.tenant_id,
    programCode: p.program_code,
    title: p.title,
    status: p.status,
    summary: p.summary,
    ownerUserId: p.owner_user_id,
    dueAt: p.due_at,
    createdBy: p.created_by,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  })) as OperationRemediationProgram[];

  const cards = [];
  for (const p of programs) {
    const { data: items } = await supabase.schema("finance").from("operation_remediation_program_items").select("*").eq("program_id", p.id).eq("tenant_id", tenantId);
    const itemsList = (items ?? []).map((i) => ({
      id: i.id,
      tenantId: i.tenant_id,
      programId: i.program_id,
      itemOrder: i.item_order,
      sourceType: i.source_type,
      sourceReference: (i.source_reference as Record<string, unknown>) ?? {},
      itemStatus: i.item_status,
      ownerUserId: i.owner_user_id,
      dueAt: i.due_at,
      note: i.note,
      createdAt: i.created_at,
    })) as OperationRemediationProgramItem[];
    cards.push(mapToRemediationProgressCard(p, itemsList));
  }
  return { programs: cards };
}

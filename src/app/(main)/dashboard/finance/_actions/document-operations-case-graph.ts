"use server";

import { createClient } from "@/lib/database/server";
import {
  buildOperationCaseGraph,
  summarizeOperationCaseGroup,
  computeDependencyBlockers,
} from "@/lib/documents/document-operations-case-graph";
import {
  mapGroupToGraphCard,
  mapDependencyToListViewModel,
  mapToGroupSummaryPanel,
} from "@/lib/documents/document-operations-case-graph-view-model";
import type { OperationCaseGroup, OperationCaseGroupItem, OperationCaseDependency } from "@/lib/documents/document-operations-case-graph-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToGroup(row: Record<string, unknown>): OperationCaseGroup {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    groupCode: row.group_code as string,
    name: row.name as string,
    status: row.status as OperationCaseGroup["status"],
    coordinationType: row.coordination_type as string,
    summary: (row.summary as Record<string, unknown>) ?? {},
    createdBy: row.created_by as string | null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function mapDbToItem(row: Record<string, unknown>): OperationCaseGroupItem {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    groupId: row.group_id as string,
    documentId: row.document_id as string,
    operationId: row.operation_id as string | null,
    itemRole: row.item_role as OperationCaseGroupItem["itemRole"],
    addedBy: row.added_by as string | null,
    addedAt: row.added_at as string,
  };
}

function mapDbToDependency(row: Record<string, unknown>): OperationCaseDependency {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    sourceDocumentId: row.source_document_id as string,
    sourceOperationId: row.source_operation_id as string | null,
    targetDocumentId: row.target_document_id as string,
    targetOperationId: row.target_operation_id as string | null,
    dependencyType: row.dependency_type as string,
    dependencyStatus: row.dependency_status as OperationCaseDependency["dependencyStatus"],
    note: row.note as string | null,
    createdBy: row.created_by as string | null,
    createdAt: row.created_at as string,
  };
}

export async function createOperationCaseGroup(input: { groupCode: string; name: string; coordinationType: string }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_case_groups").insert({
    tenant_id: tenantId,
    group_code: input.groupCode,
    name: input.name,
    coordination_type: input.coordinationType,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_case_group_events").insert({
    tenant_id: tenantId,
    group_id: data.id,
    event_type: "group_created",
    actor_type: "internal",
    actor_label: "System",
  });
  return { success: true, id: data?.id };
}

export async function updateOperationCaseGroup(input: { id: string; name?: string; status?: string }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.status != null) updates.status = input.status;
  const { error } = await supabase.schema("finance").from("operation_case_groups").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationCaseGroup(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_case_groups").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function addOperationCaseGroupItem(input: { groupId: string; documentId: string; operationId?: string | null; itemRole?: string }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { error } = await supabase.schema("finance").from("operation_case_group_items").insert({
    tenant_id: tenantId,
    group_id: input.groupId,
    document_id: input.documentId,
    operation_id: input.operationId ?? null,
    item_role: input.itemRole ?? "dependent",
    added_by: user.user?.id ?? null,
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function removeOperationCaseGroupItem(groupId: string, documentId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_case_group_items").delete().eq("group_id", groupId).eq("document_id", documentId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function createOperationCaseDependency(input: {
  sourceDocumentId: string;
  targetDocumentId: string;
  dependencyType: string;
  sourceOperationId?: string | null;
  targetOperationId?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_case_dependencies").insert({
    tenant_id: tenantId,
    source_document_id: input.sourceDocumentId,
    target_document_id: input.targetDocumentId,
    source_operation_id: input.sourceOperationId ?? null,
    target_operation_id: input.targetOperationId ?? null,
    dependency_type: input.dependencyType,
    dependency_status: "open",
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationCaseDependencyStatus(dependencyId: string, status: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_case_dependencies").update({ dependency_status: status }).eq("id", dependencyId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function waiveOperationCaseDependency(dependencyId: string): Promise<{ success: boolean; error?: string }> {
  return updateOperationCaseDependencyStatus(dependencyId, "waived");
}

export async function loadOperationCaseGroupSummary(groupId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return null;
  const { data: groupRow } = await supabase.schema("finance").from("operation_case_groups").select("*").eq("id", groupId).eq("tenant_id", tenantId).single();
  if (!groupRow) return null;
  const { data: items } = await supabase.schema("finance").from("operation_case_group_items").select("*").eq("group_id", groupId);
  const { data: deps } = await supabase.schema("finance").from("operation_case_dependencies").select("*").or(`source_document_id.in.(${(items ?? []).map((i) => i.document_id).join(",")})`);
  const group = mapDbToGroup(groupRow);
  const groupItems = (items ?? []).map(mapDbToItem);
  const dependencies = (deps ?? []).map(mapDbToDependency);
  const summary = summarizeOperationCaseGroup(group, groupItems, dependencies, 0, 0);
  return { group, items: groupItems, dependencies, summary: mapToGroupSummaryPanel(summary) };
}

export async function loadOperationCaseGraph(documentId: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { groups: [], blockers: [], dependencies: [] };
  const { data: itemRows } = await supabase.schema("finance").from("operation_case_group_items").select("group_id").eq("document_id", documentId);
  const groupIds = [...new Set((itemRows ?? []).map((r) => r.group_id))];
  const groups: ReturnType<typeof mapGroupToGraphCard>[] = [];
  for (const gid of groupIds) {
    const result = await loadOperationCaseGroupSummary(gid);
    if (result) groups.push(mapGroupToGraphCard(result.group, mapToGroupSummaryPanel(summarizeOperationCaseGroup(result.group, result.items, result.dependencies, 0, 0))));
  }
  const { data: depRows } = await supabase.schema("finance").from("operation_case_dependencies").select("*").or(`source_document_id.eq.${documentId},target_document_id.eq.${documentId}`);
  const dependencies = (depRows ?? []).map((r) => mapDependencyToListViewModel(mapDbToDependency(r)));
  const blockers = computeDependencyBlockers(documentId, (depRows ?? []).map(mapDbToDependency));
  return { groups, blockers, dependencies };
}

export async function loadOperationDependencySummary(documentId: string) {
  const { blockers, dependencies } = await loadOperationCaseGraph(documentId);
  return { blockers, dependencies };
}

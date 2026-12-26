"use server";

import { createClient } from "@/lib/database/server";
import {
  computeLifecycleEligibility,
  canRestoreOperationalRecord,
} from "@/lib/documents/document-operations-lifecycle-engine";
import {
  mapLifecycleRecordToCard,
  mapToArchiveSlice,
  mapToRestoreBanner,
  mapLifecycleRecordToArchiveRow,
} from "@/lib/documents/document-operations-lifecycle-view-model";
import type {
  OperationRetentionPolicy,
  OperationLifecycleRecord,
  LifecycleEligibilityContext,
} from "@/lib/documents/document-operations-lifecycle-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function toRetentionPolicy(r: { id: string; tenant_id: string; code: string; name: string; status: string; target_scope: string; filters: unknown; retention_days: number | null; archive_after_days: number | null; restore_window_days: number | null; archive_summary_mode: string; created_by: string | null; created_at: string; updated_at: string }): OperationRetentionPolicy {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    code: r.code,
    name: r.name,
    status: r.status as OperationRetentionPolicy["status"],
    targetScope: r.target_scope,
    filters: (r.filters as Record<string, unknown>) ?? {},
    retentionDays: r.retention_days,
    archiveAfterDays: r.archive_after_days,
    restoreWindowDays: r.restore_window_days,
    archiveSummaryMode: r.archive_summary_mode,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toLifecycleRecord(r: { id: string; tenant_id: string; document_id: string | null; operation_id: string | null; case_group_id: string | null; lifecycle_state: string; retention_policy_id: string | null; archived_at: string | null; restore_until: string | null; summary_payload: unknown; changed_by: string | null; changed_at: string }): OperationLifecycleRecord {
  return {
    id: r.id,
    tenantId: r.tenant_id,
    documentId: r.document_id,
    operationId: r.operation_id,
    caseGroupId: r.case_group_id,
    lifecycleState: r.lifecycle_state as OperationLifecycleRecord["lifecycleState"],
    retentionPolicyId: r.retention_policy_id,
    archivedAt: r.archived_at,
    restoreUntil: r.restore_until,
    summaryPayload: (r.summary_payload as Record<string, unknown>) ?? {},
    changedBy: r.changed_by,
    changedAt: r.changed_at,
  };
}

export async function createRetentionPolicy(input: {
  code: string;
  name: string;
  targetScope: string;
  filters?: Record<string, unknown>;
  retentionDays?: number;
  archiveAfterDays?: number;
  restoreWindowDays?: number;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_retention_policies").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    status: "draft",
    target_scope: input.targetScope,
    filters: input.filters ?? {},
    retention_days: input.retentionDays ?? null,
    archive_after_days: input.archiveAfterDays ?? null,
    restore_window_days: input.restoreWindowDays ?? null,
    archive_summary_mode: "preserve",
    created_by: user?.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateRetentionPolicy(id: string, input: Partial<{ name: string; status: string; targetScope: string; filters: Record<string, unknown>; retentionDays: number; archiveAfterDays: number; restoreWindowDays: number }>): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_retention_policies").update({
    ...(input.name != null && { name: input.name }),
    ...(input.status != null && { status: input.status }),
    ...(input.targetScope != null && { target_scope: input.targetScope }),
    ...(input.filters != null && { filters: input.filters }),
    ...(input.retentionDays != null && { retention_days: input.retentionDays }),
    ...(input.archiveAfterDays != null && { archive_after_days: input.archiveAfterDays }),
    ...(input.restoreWindowDays != null && { restore_window_days: input.restoreWindowDays }),
    updated_at: new Date().toISOString(),
  }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveRetentionPolicy(id: string): Promise<{ success: boolean; error?: string }> {
  return updateRetentionPolicy(id, { status: "archived" });
}

export async function archiveOperationalRecord(input: {
  documentId?: string;
  operationId?: string;
  caseGroupId?: string;
  retentionPolicyId: string;
  summaryPayload?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();

  const { data: policies } = await supabase.schema("finance").from("operation_retention_policies").select("*").eq("tenant_id", tenantId).eq("status", "active");
  const policyList = (policies ?? []).map(toRetentionPolicy);
  const context: LifecycleEligibilityContext = {
    documentId: input.documentId,
    operationId: input.operationId,
    caseGroupId: input.caseGroupId,
    hasUnresolvedBlockers: false,
    hasActiveDependencies: false,
  };
  const { eligible } = computeLifecycleEligibility(context, policyList);
  if (!eligible) return { success: false, error: "NOT_ELIGIBLE" };

  const policy = policyList.find((p) => p.id === input.retentionPolicyId);
  if (!policy) return { success: false, error: "POLICY_NOT_FOUND" };

  const now = new Date().toISOString();
  const restoreUntil = policy.restoreWindowDays ? new Date(Date.now() + policy.restoreWindowDays * 24 * 60 * 60 * 1000).toISOString() : null;

  let q = supabase.schema("finance").from("operation_lifecycle_records").select("id").eq("tenant_id", tenantId);
  if (input.documentId) q = q.eq("document_id", input.documentId).is("operation_id", null).is("case_group_id", null);
  else if (input.operationId) q = q.is("document_id", null).eq("operation_id", input.operationId).is("case_group_id", null);
  else if (input.caseGroupId) q = q.is("document_id", null).is("operation_id", null).eq("case_group_id", input.caseGroupId);
  else return { success: false, error: "ENTITY_REQUIRED" };
  const { data: existing } = await q.maybeSingle();

  const payload = {
    tenant_id: tenantId,
    document_id: input.documentId ?? null,
    operation_id: input.operationId ?? null,
    case_group_id: input.caseGroupId ?? null,
    lifecycle_state: "archived",
    retention_policy_id: input.retentionPolicyId,
    archived_at: now,
    restore_until: restoreUntil,
    summary_payload: input.summaryPayload ?? {},
    changed_by: user?.user?.id ?? null,
    changed_at: now,
  };

  if (existing?.id) {
    const { error } = await supabase.schema("finance").from("operation_lifecycle_records").update(payload).eq("id", existing.id).eq("tenant_id", tenantId);
    if (error) return { success: false, error: error.message };
    return { success: true, id: existing.id };
  }
  const { data, error } = await supabase.schema("finance").from("operation_lifecycle_records").insert(payload).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function restoreOperationalRecord(recordId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();

  const { data: rec } = await supabase.schema("finance").from("operation_lifecycle_records").select("*").eq("id", recordId).eq("tenant_id", tenantId).single();
  if (!rec) return { success: false, error: "RECORD_NOT_FOUND" };
  const record = toLifecycleRecord(rec);
  const { canRestore } = canRestoreOperationalRecord(record, new Date().toISOString());
  if (!canRestore) return { success: false, error: "RESTORE_NOT_ALLOWED" };

  const now = new Date().toISOString();
  const { error } = await supabase.schema("finance").from("operation_lifecycle_records").update({
    lifecycle_state: "active",
    archived_at: null,
    restore_until: null,
    changed_by: user?.user?.id ?? null,
    changed_at: now,
  }).eq("id", recordId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function loadOperationalLifecycleSummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { byState: {}, total: 0, archiveSlices: [], restorableBanners: [] };

  const { data: records } = await supabase.schema("finance").from("operation_lifecycle_records").select("*").eq("tenant_id", tenantId);
  const list = (records ?? []).map(toLifecycleRecord);
  const now = new Date().toISOString();
  const byState: Record<string, number> = {};
  for (const r of list) {
    byState[r.lifecycleState] = (byState[r.lifecycleState] ?? 0) + 1;
  }
  const archiveSlices = Object.entries(byState).map(([state, count]) => mapToArchiveSlice(state, count));
  const restorableBanners = list.filter((r) => r.lifecycleState === "archived" || r.lifecycleState === "restorable").map((r) => {
    const { canRestore } = canRestoreOperationalRecord(r, now);
    return mapToRestoreBanner(r, canRestore);
  });
  return { byState, total: list.length, archiveSlices, restorableBanners };
}

export async function loadOperationalArchiveView(lifecycleState?: string) {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];

  let q = supabase.schema("finance").from("operation_lifecycle_records").select("*").eq("tenant_id", tenantId).in("lifecycle_state", ["archived", "restorable"]);
  if (lifecycleState) q = q.eq("lifecycle_state", lifecycleState);
  const { data } = await q.order("archived_at", { ascending: false });
  return (data ?? []).map((r) => mapLifecycleRecordToArchiveRow(toLifecycleRecord(r)));
}

export async function loadRetentionPolicySummary() {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { policies: [], activeCount: 0 };

  const { data } = await supabase.schema("finance").from("operation_retention_policies").select("*").eq("tenant_id", tenantId);
  const policies = (data ?? []).map(toRetentionPolicy);
  const activeCount = policies.filter((p) => p.status === "active").length;
  return { policies, activeCount };
}

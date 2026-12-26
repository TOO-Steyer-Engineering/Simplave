"use server";

import { createClient } from "@/lib/database/server";
import {
  buildOperationsQueue,
  groupQueueByAttentionBucket,
} from "@/lib/documents/document-operations-queue-builder";
import {
  buildCapacitySnapshot,
  summarizeCapacitySignals,
  rankOwnershipGaps,
} from "@/lib/documents/document-operations-capacity";
import {
  mapQueueItemToRowViewModel,
  mapSavedViewToChipViewModel,
  mapTriagePresetToChipViewModel,
  mapCapacitySnapshotToCardViewModel,
} from "@/lib/documents/document-operations-queue-view-model";
import type { QueueItem, OperationSavedView, OperationTriagePreset, CapacitySnapshot } from "@/lib/documents/document-operations-queue-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

export async function loadOperationsQueue(params: {
  savedViewId?: string | null;
  triagePresetId?: string | null;
}): Promise<{ items: ReturnType<typeof mapQueueItemToRowViewModel>[]; buckets: Record<string, number> }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { items: [], buckets: {} };

  const rawItems = await collectQueueItems(supabase, tenantId);
  let savedView: OperationSavedView | null = null;
  let triagePreset: OperationTriagePreset | null = null;

  if (params.savedViewId) {
    const { data } = await supabase.schema("finance").from("operation_saved_views").select("*").eq("id", params.savedViewId).eq("tenant_id", tenantId).single();
    if (data) savedView = mapDbToSavedView(data);
  }
  if (params.triagePresetId) {
    const { data } = await supabase.schema("finance").from("operation_triage_presets").select("*").eq("id", params.triagePresetId).eq("tenant_id", tenantId).single();
    if (data) triagePreset = mapDbToTriagePreset(data);
  }

  const queue = buildOperationsQueue(rawItems, savedView, triagePreset);
  const buckets = groupQueueByAttentionBucket(queue);
  const bucketCounts: Record<string, number> = {};
  for (const [k, v] of buckets) bucketCounts[k] = v.length;

  return {
    items: queue.map(mapQueueItemToRowViewModel),
    buckets: bucketCounts,
  };
}

async function collectQueueItems(supabase: Awaited<ReturnType<typeof createClient>>, tenantId: string): Promise<QueueItem[]> {
  const items: QueueItem[] = [];
  const { data: esc } = await supabase.schema("finance").from("operation_escalations").select("id, document_type, document_id, escalation_status").eq("tenant_id", tenantId).eq("escalation_status", "open");
  const { data: app } = await supabase.schema("finance").from("operation_approval_requests").select("id, document_type, document_id").eq("tenant_id", tenantId).eq("request_status", "open");

  const escByDoc = new Set<string>();
  for (const e of esc ?? []) escByDoc.add(`${e.document_type}:${e.document_id}`);
  const appByDoc = new Set<string>();
  for (const a of app ?? []) appByDoc.add(`${a.document_type}:${a.document_id}`);

  for (const e of esc ?? []) {
    items.push({
      id: e.id,
      documentType: e.document_type,
      documentId: e.document_id,
      workItemKey: null,
      severity: "high",
      slaState: "unknown",
      hasOpenEscalation: true,
      hasPendingApproval: appByDoc.has(`${e.document_type}:${e.document_id}`),
      ownershipState: "assigned",
      createdAt: new Date().toISOString(),
    });
  }
  for (const a of app ?? []) {
    if (!escByDoc.has(`${a.document_type}:${a.document_id}`)) {
      items.push({
        id: a.id,
        documentType: a.document_type,
        documentId: a.document_id,
        workItemKey: null,
        severity: "medium",
        slaState: "unknown",
        hasOpenEscalation: false,
        hasPendingApproval: true,
        ownershipState: "assigned",
        createdAt: new Date().toISOString(),
      });
    }
  }
  return items;
}

function mapDbToSavedView(row: Record<string, unknown>): OperationSavedView {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    scope: row.scope as OperationSavedView["scope"],
    name: row.name as string,
    code: row.code as string | null,
    visibility: row.visibility as OperationSavedView["visibility"],
    filters: (row.filters as Record<string, unknown>) ?? {},
    sortConfig: (row.sort_config as Record<string, unknown>) ?? {},
    pinConfig: (row.pin_config as Record<string, unknown>) ?? {},
    isDefault: !!row.is_default,
    createdBy: row.created_by as string | null,
    updatedAt: row.updated_at as string,
  };
}

function mapDbToTriagePreset(row: Record<string, unknown>): OperationTriagePreset {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    name: row.name as string,
    presetType: row.preset_type as string,
    filters: (row.filters as Record<string, unknown>) ?? {},
    sortConfig: (row.sort_config as Record<string, unknown>) ?? {},
    status: row.status as OperationTriagePreset["status"],
    systemPreset: !!row.system_preset,
  };
}

export async function loadOperationSavedViews(tenantId?: string): Promise<ReturnType<typeof mapSavedViewToChipViewModel>[]> {
  const supabase = await createClient();
  const tid = tenantId ?? (await getTenantId(supabase));
  if (!tid) return [];
  const { data } = await supabase.schema("finance").from("operation_saved_views").select("*").eq("tenant_id", tid).order("updated_at", { ascending: false }).limit(20);
  return (data ?? []).map((r) => mapSavedViewToChipViewModel(mapDbToSavedView(r)));
}

export async function createOperationSavedView(input: { name: string; scope: string; filters?: Record<string, unknown> }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_saved_views").insert({
    tenant_id: tenantId,
    scope: input.scope,
    name: input.name,
    filters: input.filters ?? {},
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationSavedView(input: { id: string; name?: string; filters?: Record<string, unknown> }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.filters != null) updates.filters = input.filters;
  const { error } = await supabase.schema("finance").from("operation_saved_views").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationSavedView(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_saved_views").delete().eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function loadOperationTriagePresets(tenantId?: string): Promise<ReturnType<typeof mapTriagePresetToChipViewModel>[]> {
  const supabase = await createClient();
  const tid = tenantId ?? (await getTenantId(supabase));
  if (!tid) return [];
  const { data } = await supabase.schema("finance").from("operation_triage_presets").select("*").eq("tenant_id", tid).eq("status", "active").order("name").limit(20);
  return (data ?? []).map((r) => mapTriagePresetToChipViewModel(mapDbToTriagePreset(r)));
}

export async function createOperationTriagePreset(input: { name: string; presetType: string; filters?: Record<string, unknown> }): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data, error } = await supabase.schema("finance").from("operation_triage_presets").insert({
    tenant_id: tenantId,
    name: input.name,
    preset_type: input.presetType,
    filters: input.filters ?? {},
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateOperationTriagePreset(input: { id: string; name?: string; filters?: Record<string, unknown> }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.filters != null) updates.filters = input.filters;
  const { error } = await supabase.schema("finance").from("operation_triage_presets").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveOperationTriagePreset(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_triage_presets").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function generateOperationCapacitySnapshot(params: { scope: string; referenceId: string }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const rawItems = await collectQueueItems(supabase, tenantId);
  const snapshot = buildCapacitySnapshot(
    params.scope as "user" | "role" | "team",
    params.referenceId,
    rawItems,
    new Date().toISOString().slice(0, 10)
  );
  const { error } = await supabase.schema("finance").from("operation_capacity_snapshots").insert({
    tenant_id: tenantId,
    snapshot_scope: params.scope,
    reference_id: params.referenceId,
    snapshot_date: snapshot.snapshotDate,
    metrics: snapshot.metrics,
  });
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function loadOperationCapacitySummary(tenantId?: string): Promise<ReturnType<typeof mapCapacitySnapshotToCardViewModel>[]> {
  const supabase = await createClient();
  const tid = tenantId ?? (await getTenantId(supabase));
  if (!tid) return [];
  const { data } = await supabase.schema("finance").from("operation_capacity_snapshots").select("*").eq("tenant_id", tid).order("snapshot_date", { ascending: false }).limit(10);
  const snapshots: CapacitySnapshot[] = (data ?? []).map((r) => ({
    scope: r.snapshot_scope as "user" | "role" | "team",
    referenceId: r.reference_id as string,
    snapshotDate: r.snapshot_date as string,
    metrics: (r.metrics as CapacitySnapshot["metrics"]) ?? { openCount: 0, breachedCount: 0, escalatedCount: 0, approvalBacklog: 0, urgencyScore: 0 },
    generatedAt: r.generated_at as string,
  }));
  return snapshots.map(mapCapacitySnapshotToCardViewModel);
}

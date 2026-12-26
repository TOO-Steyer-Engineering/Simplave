"use server";

import { createClient } from "@/lib/database/server";
import {
  canAccessPortalTouchpoint,
  resolveVisiblePortalStatuses,
  resolveAllowedPortalActions,
} from "@/lib/documents/document-operations-portal-engine";
import {
  mapTouchpointToCardViewModel,
  mapThreadToSummaryViewModel,
} from "@/lib/documents/document-operations-portal-view-model";
import type { PortalTouchpoint, PortalThread, PortalMessage, PortalArtifact } from "@/lib/documents/document-operations-portal-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToTouchpoint(row: Record<string, unknown>): PortalTouchpoint {
  const vs = row.visible_statuses as unknown;
  const aa = row.allowed_actions as unknown;
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    documentId: row.document_id as string,
    operationId: row.operation_id as string | null,
    portalCode: row.portal_code as string,
    portalType: row.portal_type as PortalTouchpoint["portalType"],
    status: row.status as PortalTouchpoint["status"],
    visibleStatuses: Array.isArray(vs) ? vs.map(String) : [],
    allowedActions: Array.isArray(aa) ? aa.map(String) : [],
    expiresAt: row.expires_at as string | null,
    createdBy: row.created_by as string | null,
    createdAt: row.created_at as string,
  };
}

export async function createPortalTouchpoint(input: {
  documentId: string;
  operationId?: string | null;
  portalType: string;
  visibleStatuses?: string[];
  allowedActions?: string[];
  expiresAt?: string | null;
}): Promise<{ success: boolean; id?: string; portalCode?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const portalCode = `portal-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const { data, error } = await supabase.schema("finance").from("operation_portal_touchpoints").insert({
    tenant_id: tenantId,
    document_id: input.documentId,
    operation_id: input.operationId ?? null,
    portal_code: portalCode,
    portal_type: input.portalType,
    status: "active",
    visible_statuses: input.visibleStatuses ?? [],
    allowed_actions: input.allowedActions ?? [],
    expires_at: input.expiresAt ?? null,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id, portalCode };
}

export async function pausePortalTouchpoint(touchpointId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_portal_touchpoints").update({ status: "paused" }).eq("id", touchpointId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function revokePortalTouchpoint(touchpointId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_portal_touchpoints").update({ status: "revoked" }).eq("id", touchpointId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function closePortalTouchpoint(touchpointId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_portal_touchpoints").update({ status: "closed" }).eq("id", touchpointId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function loadPortalTouchpointSummary(documentId: string): Promise<ReturnType<typeof mapTouchpointToCardViewModel>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data: rows } = await supabase.schema("finance").from("operation_portal_touchpoints").select("*").eq("tenant_id", tenantId).eq("document_id", documentId);
  return (rows ?? []).map((r) => mapTouchpointToCardViewModel(mapDbToTouchpoint(r)));
}

export async function loadPortalThreadHistory(touchpointId: string): Promise<{
  threads: ReturnType<typeof mapThreadToSummaryViewModel>[];
  messages: PortalMessage[];
}> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { threads: [], messages: [] };
  const { data: threadRows } = await supabase.schema("finance").from("operation_portal_threads").select("*").eq("touchpoint_id", touchpointId).eq("tenant_id", tenantId).order("updated_at", { ascending: false });
  const threads = (threadRows ?? []).map((r) => mapThreadToSummaryViewModel({
    id: r.id,
    tenantId: r.tenant_id,
    touchpointId: r.touchpoint_id,
    threadType: r.thread_type,
    subject: r.subject,
    threadStatus: r.thread_status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
  const threadIds = (threadRows ?? []).map((t) => t.id);
  let messages: PortalMessage[] = [];
  if (threadIds.length > 0) {
    const { data: msgRows } = await supabase.schema("finance").from("operation_portal_messages").select("*").in("thread_id", threadIds).order("created_at", { ascending: true });
    messages = (msgRows ?? []).map((m) => ({
      id: m.id,
      tenantId: m.tenant_id,
      threadId: m.thread_id,
      actorType: m.actor_type,
      actorLabel: m.actor_label,
      bodyPayload: (m.body_payload as Record<string, unknown>) ?? {},
      messageStatus: m.message_status,
      createdAt: m.created_at,
    }));
  }
  return { threads, messages };
}

export async function loadPortalTouchpointByCode(portalCode: string): Promise<{
  touchpoint: PortalTouchpoint | null;
  visibleStatuses: string[];
  allowedActions: string[];
  canAccess: boolean;
} | null> {
  const supabase = await createClient();
  const { data: rows } = await supabase.schema("finance").rpc("get_portal_touchpoint_by_code", { p_portal_code: portalCode });
  const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (!row) return null;
  const touchpoint = mapDbToTouchpoint(row);
  return {
    touchpoint,
    visibleStatuses: resolveVisiblePortalStatuses(touchpoint),
    allowedActions: resolveAllowedPortalActions(touchpoint),
    canAccess: canAccessPortalTouchpoint(touchpoint),
  };
}

export async function postPortalMessage(input: {
  portalCode: string;
  threadId: string;
  bodyPayload: Record<string, unknown>;
  actorLabel?: string | null;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const result = await loadPortalTouchpointByCode(input.portalCode);
  if (!result || !result.canAccess) return { success: false, error: "PORTAL_NOT_ACCESSIBLE" };
  const allowed = result.allowedActions;
  if (!allowed.includes("post_message") && !allowed.includes("reply")) return { success: false, error: "ACTION_NOT_ALLOWED" };
  const { data, error } = await supabase.schema("finance").from("operation_portal_messages").insert({
    tenant_id: result.touchpoint!.tenantId,
    thread_id: input.threadId,
    actor_type: "external",
    actor_label: input.actorLabel ?? "External",
    body_payload: input.bodyPayload,
    message_status: "sent",
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function submitPortalArtifact(input: {
  portalCode: string;
  artifactType: string;
  referencePayload: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const result = await loadPortalTouchpointByCode(input.portalCode);
  if (!result || !result.canAccess) return { success: false, error: "PORTAL_NOT_ACCESSIBLE" };
  const allowed = result.allowedActions;
  if (!allowed.includes("upload_evidence") && !allowed.includes("submit_artifact")) return { success: false, error: "ACTION_NOT_ALLOWED" };
  const { data, error } = await supabase.schema("finance").from("operation_portal_artifacts").insert({
    tenant_id: result.touchpoint!.tenantId,
    touchpoint_id: result.touchpoint!.id,
    artifact_type: input.artifactType,
    reference_payload: input.referencePayload,
    visibility_scope: "external",
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function acknowledgePortalRequest(input: {
  portalCode: string;
  threadId: string;
  note?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const result = await loadPortalTouchpointByCode(input.portalCode);
  if (!result || !result.canAccess) return { success: false, error: "PORTAL_NOT_ACCESSIBLE" };
  const allowed = result.allowedActions;
  if (!allowed.includes("acknowledge_request") && !allowed.includes("confirm")) return { success: false, error: "ACTION_NOT_ALLOWED" };
  const { error } = await supabase.schema("finance").from("operation_portal_threads").update({
    thread_status: "waiting_internal",
    updated_at: new Date().toISOString(),
  }).eq("id", input.threadId).eq("tenant_id", result.touchpoint!.tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

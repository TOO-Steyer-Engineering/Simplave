"use server";

import { createClient } from "@/lib/database/server";
import {
  canAccessExternalSession,
  canSubmitExternalEvidence,
  computeExternalVisibilityRule,
} from "@/lib/documents/document-operations-external-engine";
import {
  mapSessionToCardViewModel,
  mapEvidenceToRowViewModel,
} from "@/lib/documents/document-operations-external-view-model";
import type {
  ExternalSession,
  ExternalSessionEvent,
  ExternalEvidence,
  ExternalAllowedAction,
  ExternalEvidencePayload,
} from "@/lib/documents/document-operations-external-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", (await supabase.auth.getUser()).data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToSession(row: Record<string, unknown>): ExternalSession {
  const actions = row.allowed_actions as unknown;
  const arr = Array.isArray(actions) ? actions : [];
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    documentId: row.document_id as string,
    operationId: row.operation_id as string | null,
    sessionCode: row.session_code as string,
    status: row.status as ExternalSession["status"],
    externalPartyName: row.external_party_name as string | null,
    externalPartyEmail: row.external_party_email as string | null,
    scopeType: row.scope_type as string,
    allowedActions: arr.filter((a): a is ExternalAllowedAction =>
      ["provide_note", "upload_evidence", "confirm_request", "answer_questionnaire"].includes(String(a))
    ),
    expiresAt: row.expires_at as string,
    createdBy: row.created_by as string | null,
    createdAt: row.created_at as string,
    lastAccessedAt: row.last_accessed_at as string | null,
  };
}

function mapDbToEvidence(row: Record<string, unknown>): ExternalEvidence {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    sessionId: row.session_id as string,
    executionStepId: row.execution_step_id as string | null,
    attachmentReference: row.attachment_reference as string,
    noteText: row.note_text as string | null,
    evidenceStatus: row.evidence_status as ExternalEvidence["evidenceStatus"],
    uploadedAt: row.uploaded_at as string,
  };
}

export async function createExternalCollaborationSession(input: {
  documentId: string;
  operationId?: string | null;
  externalPartyName?: string | null;
  externalPartyEmail?: string | null;
  scopeType: string;
  allowedActions: string[];
  expiresAt: string;
}): Promise<{ success: boolean; id?: string; sessionCode?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const sessionCode = `ext-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const { data, error } = await supabase.schema("finance").from("operation_external_sessions").insert({
    tenant_id: tenantId,
    document_id: input.documentId,
    operation_id: input.operationId ?? null,
    session_code: sessionCode,
    status: "active",
    external_party_name: input.externalPartyName ?? null,
    external_party_email: input.externalPartyEmail ?? null,
    scope_type: input.scopeType,
    allowed_actions: input.allowedActions,
    expires_at: input.expiresAt,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_external_session_events").insert({
    session_id: data.id,
    event_type: "opened",
    actor_type: "internal",
    actor_label: "System",
  });
  return { success: true, id: data.id, sessionCode };
}

export async function revokeExternalSession(sessionId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: session } = await supabase.schema("finance").from("operation_external_sessions").select("*").eq("id", sessionId).eq("tenant_id", tenantId).single();
  if (!session) return { success: false, error: "SESSION_NOT_FOUND" };
  const { error } = await supabase.schema("finance").from("operation_external_sessions").update({ status: "revoked", last_accessed_at: new Date().toISOString() }).eq("id", sessionId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_external_session_events").insert({
    session_id: sessionId,
    event_type: "revoked",
    actor_type: "internal",
    actor_label: "System",
  });
  return { success: true };
}

export async function closeExternalSession(sessionId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: session } = await supabase.schema("finance").from("operation_external_sessions").select("*").eq("id", sessionId).eq("tenant_id", tenantId).single();
  if (!session) return { success: false, error: "SESSION_NOT_FOUND" };
  const { error } = await supabase.schema("finance").from("operation_external_sessions").update({ status: "closed", last_accessed_at: new Date().toISOString() }).eq("id", sessionId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_external_session_events").insert({
    session_id: sessionId,
    event_type: "closed",
    actor_type: "internal",
    actor_label: "System",
  });
  return { success: true };
}

export async function loadExternalSessionSummary(documentId: string): Promise<ReturnType<typeof mapSessionToCardViewModel>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data: sessions } = await supabase.schema("finance").from("operation_external_sessions").select("*").eq("tenant_id", tenantId).eq("document_id", documentId).in("status", ["active", "responded", "expired", "revoked", "closed"]);
  const out: ReturnType<typeof mapSessionToCardViewModel>[] = [];
  for (const row of sessions ?? []) {
    const session = mapDbToSession(row);
    const { count: evCount } = await supabase.schema("finance").from("operation_external_evidence").select("id", { count: "exact", head: true }).eq("session_id", session.id);
    const { data: responded } = await supabase.schema("finance").from("operation_external_session_events").select("id").eq("session_id", session.id).eq("event_type", "responded").limit(1);
    out.push(mapSessionToCardViewModel(session, evCount ?? 0, (responded?.length ?? 0) > 0));
  }
  return out;
}

export async function loadExternalSessionDetail(sessionId: string): Promise<{
  session: ExternalSession | null;
  events: ExternalSessionEvent[];
  evidence: ReturnType<typeof mapEvidenceToRowViewModel>[];
} | null> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return null;
  const { data: sessionRow } = await supabase.schema("finance").from("operation_external_sessions").select("*").eq("id", sessionId).eq("tenant_id", tenantId).single();
  if (!sessionRow) return null;
  const session = mapDbToSession(sessionRow);
  const { data: events } = await supabase.schema("finance").from("operation_external_session_events").select("*").eq("session_id", sessionId).order("created_at", { ascending: true });
  const { data: evidenceRows } = await supabase.schema("finance").from("operation_external_evidence").select("*").eq("session_id", sessionId).order("uploaded_at", { ascending: true });
  return {
    session,
    events: (events ?? []).map((e) => ({
      id: e.id,
      sessionId: e.session_id,
      eventType: e.event_type as ExternalSessionEvent["eventType"],
      payload: (e.payload as Record<string, unknown>) ?? {},
      actorType: e.actor_type as ExternalSessionEvent["actorType"],
      actorLabel: e.actor_label as string | null,
      createdAt: e.created_at,
    })),
    evidence: (evidenceRows ?? []).map((r) => mapEvidenceToRowViewModel(mapDbToEvidence(r))),
  };
}

export async function loadExternalSessionByCode(sessionCode: string): Promise<{
  session: ExternalSession | null;
  viewModel: {
    sessionCode: string;
    allowedActions: ExternalAllowedAction[];
    canSubmit: boolean;
    reasonKey: string | null;
    externalPartyName: string | null;
  };
} | null> {
  const supabase = await createClient();
  const { data: rows } = await supabase.schema("finance").rpc("get_external_session_by_code", { p_session_code: sessionCode });
  const row = Array.isArray(rows) && rows.length > 0 ? rows[0] : null;
  if (!row) return null;
  const session = mapDbToSession(row);
  const visibility = computeExternalVisibilityRule(session);
  return {
    session,
    viewModel: {
      sessionCode: session.sessionCode,
      allowedActions: visibility.allowedActions,
      canSubmit: visibility.canSubmit,
      reasonKey: visibility.reasonKey,
      externalPartyName: session.externalPartyName,
    },
  };
}

export async function submitExternalSessionResponse(sessionCode: string, payload: { note?: string | null; confirmed?: boolean }): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const result = await loadExternalSessionByCode(sessionCode);
  if (!result || !result.session) return { success: false, error: "SESSION_NOT_FOUND" };
  if (!canAccessExternalSession(result.session)) return { success: false, error: "SESSION_EXPIRED_OR_REVOKED" };
  const allowed = result.viewModel.allowedActions;
  if (payload.note && !allowed.includes("provide_note")) return { success: false, error: "ACTION_NOT_ALLOWED" };
  if (payload.confirmed && !allowed.includes("confirm_request")) return { success: false, error: "ACTION_NOT_ALLOWED" };
  await supabase.schema("finance").from("operation_external_session_events").insert({
    session_id: result.session.id,
    event_type: "responded",
    payload: payload,
    actor_type: "external",
    actor_label: result.session.externalPartyName ?? "External",
  });
  await supabase.schema("finance").from("operation_external_sessions").update({ status: "responded", last_accessed_at: new Date().toISOString() }).eq("id", result.session.id);
  return { success: true };
}

export async function uploadExternalSessionEvidence(sessionCode: string, payload: ExternalEvidencePayload): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const result = await loadExternalSessionByCode(sessionCode);
  if (!result || !result.session) return { success: false, error: "SESSION_NOT_FOUND" };
  if (!canSubmitExternalEvidence(result.session, payload)) return { success: false, error: "CANNOT_SUBMIT_EVIDENCE" };
  const { data, error } = await supabase.schema("finance").from("operation_external_evidence").insert({
    tenant_id: result.session.tenantId,
    session_id: result.session.id,
    attachment_reference: payload.attachmentReference,
    note_text: payload.noteText ?? null,
    evidence_status: "pending",
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_external_session_events").insert({
    session_id: result.session.id,
    event_type: "evidence_uploaded",
    payload: { evidenceId: data.id },
    actor_type: "external",
    actor_label: result.session.externalPartyName ?? "External",
  });
  await supabase.schema("finance").from("operation_external_sessions").update({ last_accessed_at: new Date().toISOString() }).eq("id", result.session.id);
  return { success: true, id: data.id };
}

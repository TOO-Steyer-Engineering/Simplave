"use server";

import { createClient } from "@/lib/database/server";
import {
  buildOperationMessageDraft,
  evaluateCommunicationRules,
} from "@/lib/documents/document-operations-communication-engine";
import {
  mapMessageToHistoryRowViewModel,
  mapMessageToPendingResponseCard,
  buildCommunicationWorkspaceSummary,
} from "@/lib/documents/document-operations-communication-view-model";
import type {
  CommunicationRule,
  OperationMessage,
  ReminderPolicy,
} from "@/lib/documents/document-operations-communication-types";

async function getTenantId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("tenant_id")
    .eq("id", data.user?.id ?? "")
    .single();
  return (profile?.tenant_id as string) ?? null;
}

function mapDbToRule(row: Record<string, unknown>): CommunicationRule {
  const reminder = row.reminder_policy as Record<string, unknown> | null;
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    code: row.code as string,
    name: row.name as string,
    status: row.status as CommunicationRule["status"],
    triggerSource: row.trigger_source as string,
    targetScope: row.target_scope as string,
    channelType: row.channel_type as CommunicationRule["channelType"],
    filters: (row.filters as Record<string, unknown>) ?? {},
    reminderPolicy: (reminder ?? {}) as ReminderPolicy,
    responseRequired: !!row.response_required,
    createdBy: row.created_by as string | null,
    updatedAt: row.updated_at as string,
  };
}

function mapDbToMessage(row: Record<string, unknown>): OperationMessage {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    documentId: row.document_id as string | null,
    operationId: row.operation_id as string | null,
    sessionId: row.session_id as string | null,
    ruleId: row.rule_id as string | null,
    messageType: row.message_type as string,
    channelType: row.channel_type as OperationMessage["channelType"],
    targetKind: row.target_kind as OperationMessage["targetKind"],
    targetReference: row.target_reference as string | null,
    subject: row.subject as string | null,
    bodyPayload: (row.body_payload as Record<string, unknown>) ?? {},
    messageStatus: row.message_status as OperationMessage["messageStatus"],
    responseRequired: !!row.response_required,
    dueAt: row.due_at as string | null,
    createdBy: row.created_by as string | null,
    createdAt: row.created_at as string,
    sentAt: row.sent_at as string | null,
    respondedAt: row.responded_at as string | null,
  };
}

export async function createCommunicationRule(input: {
  code: string;
  name: string;
  triggerSource: string;
  targetScope: string;
  channelType: string;
  filters?: Record<string, unknown>;
  reminderPolicy?: ReminderPolicy;
  responseRequired?: boolean;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_communication_rules").insert({
    tenant_id: tenantId,
    code: input.code,
    name: input.name,
    status: "draft",
    trigger_source: input.triggerSource,
    target_scope: input.targetScope,
    channel_type: input.channelType,
    filters: input.filters ?? {},
    reminder_policy: input.reminderPolicy ?? {},
    response_required: input.responseRequired ?? false,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function updateCommunicationRule(input: {
  id: string;
  name?: string;
  status?: string;
  filters?: Record<string, unknown>;
  reminderPolicy?: ReminderPolicy;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (input.name != null) updates.name = input.name;
  if (input.status != null) updates.status = input.status;
  if (input.filters != null) updates.filters = input.filters;
  if (input.reminderPolicy != null) updates.reminder_policy = input.reminderPolicy;
  const { error } = await supabase.schema("finance").from("operation_communication_rules").update(updates).eq("id", input.id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function archiveCommunicationRule(id: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_communication_rules").update({ status: "archived", updated_at: new Date().toISOString() }).eq("id", id).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function queueOperationMessage(input: {
  ruleId: string;
  documentId?: string | null;
  operationId?: string | null;
  sessionId?: string | null;
  subject?: string;
  bodyPayload?: Record<string, unknown>;
}): Promise<{ success: boolean; id?: string; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: ruleRow } = await supabase.schema("finance").from("operation_communication_rules").select("*").eq("id", input.ruleId).eq("tenant_id", tenantId).eq("status", "active").single();
  if (!ruleRow) return { success: false, error: "RULE_NOT_FOUND" };
  const rule = mapDbToRule(ruleRow);
  const draft = buildOperationMessageDraft(rule, {
    documentId: input.documentId ?? undefined,
    operationId: input.operationId ?? undefined,
    sessionId: input.sessionId ?? undefined,
    subject: input.subject,
    bodyPayload: input.bodyPayload,
  });
  const { data: user } = await supabase.auth.getUser();
  const { data, error } = await supabase.schema("finance").from("operation_messages").insert({
    tenant_id: tenantId,
    document_id: draft.documentId,
    operation_id: draft.operationId,
    session_id: draft.sessionId,
    rule_id: rule.id,
    message_type: draft.messageType,
    channel_type: draft.channelType,
    target_kind: draft.targetKind,
    target_reference: draft.targetReference,
    subject: draft.subject,
    body_payload: draft.bodyPayload,
    message_status: draft.messageStatus,
    response_required: draft.responseRequired,
    due_at: draft.dueAt,
    created_by: user.user?.id ?? null,
  }).select("id").single();
  if (error) return { success: false, error: error.message };
  return { success: true, id: data?.id };
}

export async function markOperationMessageSent(messageId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_messages").update({
    message_status: "sent",
    sent_at: new Date().toISOString(),
  }).eq("id", messageId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_message_events").insert({
    message_id: messageId,
    event_type: "sent",
    actor_type: "system",
    actor_label: "System",
  });
  return { success: true };
}

export async function recordOperationMessageResponse(input: {
  messageId: string;
  responseType: string;
  responsePayload?: Record<string, unknown>;
  responseNote?: string | null;
  actorType: "internal" | "external" | "system";
  actorReference?: string | null;
}): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { data: msg } = await supabase.schema("finance").from("operation_messages").select("id").eq("id", input.messageId).eq("tenant_id", tenantId).single();
  if (!msg) return { success: false, error: "MESSAGE_NOT_FOUND" };
  const { error: respError } = await supabase.schema("finance").from("operation_message_responses").insert({
    tenant_id: tenantId,
    message_id: input.messageId,
    response_type: input.responseType,
    response_payload: input.responsePayload ?? {},
    response_note: input.responseNote ?? null,
    actor_type: input.actorType,
    actor_reference: input.actorReference ?? null,
  });
  if (respError) return { success: false, error: respError.message };
  await supabase.schema("finance").from("operation_messages").update({
    message_status: "responded",
    responded_at: new Date().toISOString(),
  }).eq("id", input.messageId).eq("tenant_id", tenantId);
  await supabase.schema("finance").from("operation_message_events").insert({
    message_id: input.messageId,
    event_type: "responded",
    payload: { responseType: input.responseType },
    actor_type: input.actorType,
    actor_label: input.actorReference ?? "External",
  });
  return { success: true };
}

export async function cancelOperationMessage(messageId: string): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { success: false, error: "TENANT_NOT_SET" };
  const { error } = await supabase.schema("finance").from("operation_messages").update({
    message_status: "cancelled",
  }).eq("id", messageId).eq("tenant_id", tenantId);
  if (error) return { success: false, error: error.message };
  await supabase.schema("finance").from("operation_message_events").insert({
    message_id: messageId,
    event_type: "cancelled",
    actor_type: "system",
    actor_label: "System",
  });
  return { success: true };
}

export async function loadOperationCommunicationSummary(documentId: string): Promise<{
  summary: ReturnType<typeof buildCommunicationWorkspaceSummary>;
  historyRows: ReturnType<typeof mapMessageToHistoryRowViewModel>[];
  pendingCards: NonNullable<ReturnType<typeof mapMessageToPendingResponseCard>>[];
}> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return { summary: buildCommunicationWorkspaceSummary([], null), historyRows: [], pendingCards: [] };
  const { data: rows } = await supabase.schema("finance").from("operation_messages").select("*").eq("tenant_id", tenantId).eq("document_id", documentId).order("created_at", { ascending: false });
  const messages = (rows ?? []).map(mapDbToMessage);
  const lastContact = messages.length > 0 ? messages[0]!.createdAt : null;
  const summary = buildCommunicationWorkspaceSummary(messages, lastContact);
  const historyRows = messages.map(mapMessageToHistoryRowViewModel);
  const pendingCards = messages.map(mapMessageToPendingResponseCard).filter((c): c is NonNullable<typeof c> => c != null);
  return { summary, historyRows, pendingCards };
}

export async function loadOperationMessageHistory(documentId: string, limit = 50): Promise<ReturnType<typeof mapMessageToHistoryRowViewModel>[]> {
  const supabase = await createClient();
  const tenantId = await getTenantId(supabase);
  if (!tenantId) return [];
  const { data: rows } = await supabase.schema("finance").from("operation_messages").select("*").eq("tenant_id", tenantId).eq("document_id", documentId).order("created_at", { ascending: false }).limit(limit);
  return (rows ?? []).map((r) => mapMessageToHistoryRowViewModel(mapDbToMessage(r)));
}

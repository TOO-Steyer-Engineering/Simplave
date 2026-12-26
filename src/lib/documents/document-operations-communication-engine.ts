/**
 * P43g: Pure helpers for communication rule evaluation, message draft building, lifecycle state, reminder eligibility, response tracking, and badges.
 */

import type {
  CommunicationRule,
  OperationMessage,
  ReminderPolicy,
  MessageStatus,
} from "./document-operations-communication-types";

export type CommunicationRuleContext = {
  documentId?: string;
  operationId?: string;
  sessionId?: string;
  targetKind: string;
  targetReference?: string;
  filters?: Record<string, unknown>;
};

export function evaluateCommunicationRules(
  rules: CommunicationRule[],
  context: CommunicationRuleContext
): CommunicationRule[] {
  const active = rules.filter((r) => r.status === "active");
  return active.filter((rule) => {
    if (rule.triggerSource && context.targetKind && rule.targetScope !== context.targetKind) return false;
    const filters = rule.filters ?? {};
    if (Object.keys(filters).length === 0) return true;
    for (const [k, v] of Object.entries(filters)) {
      const ctxVal = context.filters?.[k];
      if (ctxVal !== undefined && String(ctxVal) !== String(v)) return false;
    }
    return true;
  });
}

export function buildOperationMessageDraft(
  rule: CommunicationRule,
  context: { documentId?: string; operationId?: string; sessionId?: string; subject?: string; bodyPayload?: Record<string, unknown> }
): Omit<OperationMessage, "id" | "tenantId" | "createdAt" | "sentAt" | "respondedAt"> {
  const dueAt = rule.responseRequired && rule.reminderPolicy?.delayHours
    ? new Date(Date.now() + rule.reminderPolicy.delayHours * 60 * 60 * 1000).toISOString()
    : null;
  return {
    documentId: context.documentId ?? null,
    operationId: context.operationId ?? null,
    sessionId: context.sessionId ?? null,
    ruleId: rule.id,
    messageType: rule.code,
    channelType: rule.channelType,
    targetKind: (["internal_user", "internal_role", "internal_team", "external_session"].includes(rule.targetScope)
      ? rule.targetScope
      : "internal_user") as OperationMessage["targetKind"],
    targetReference: null,
    subject: context.subject ?? rule.name,
    bodyPayload: context.bodyPayload ?? {},
    messageStatus: "queued",
    responseRequired: rule.responseRequired,
    dueAt,
    createdBy: null,
  };
}

export type MessageLifecycleState = "queued" | "in_flight" | "responded" | "expired" | "cancelled" | "failed";

export function computeMessageLifecycleState(message: OperationMessage): MessageLifecycleState {
  if (message.messageStatus === "responded") return "responded";
  if (message.messageStatus === "expired") return "expired";
  if (message.messageStatus === "cancelled") return "cancelled";
  if (message.messageStatus === "failed") return "failed";
  if (message.messageStatus === "queued" || message.messageStatus === "sent" || message.messageStatus === "delivered") {
    if (message.responseRequired && message.dueAt && new Date(message.dueAt) < new Date()) return "expired";
    return "in_flight";
  }
  return "queued";
}

export function isReminderDue(message: OperationMessage, policy: ReminderPolicy): boolean {
  if (!policy?.enabled || !message.responseRequired) return false;
  if (message.messageStatus === "responded" || message.messageStatus === "expired" || message.messageStatus === "cancelled") return false;
  if (!message.dueAt) return false;
  const due = new Date(message.dueAt);
  const now = new Date();
  const delayHours = policy.delayHours ?? 24;
  const reminderTime = new Date(due.getTime() + delayHours * 60 * 60 * 1000);
  return now >= reminderTime;
}

export type ResponseTrackingState = "pending" | "responded" | "overdue" | "expired" | "cancelled";

export function computeResponseTrackingState(message: OperationMessage): ResponseTrackingState {
  if (message.messageStatus === "responded") return "responded";
  if (message.messageStatus === "expired") return "expired";
  if (message.messageStatus === "cancelled") return "cancelled";
  if (!message.responseRequired) return "responded";
  if (message.dueAt && new Date(message.dueAt) < new Date()) return "overdue";
  return "pending";
}

export type CommunicationBadge = "queued" | "sent" | "responded" | "overdue" | "expired" | "cancelled" | "failed";

export function computeCommunicationBadge(message: OperationMessage): CommunicationBadge {
  const status: MessageStatus = message.messageStatus;
  if (status === "responded") return "responded";
  if (status === "expired") return "expired";
  if (status === "cancelled") return "cancelled";
  if (status === "failed") return "failed";
  if (status === "queued") return "queued";
  if (message.responseRequired && message.dueAt && new Date(message.dueAt) < new Date()) return "overdue";
  return "sent";
}

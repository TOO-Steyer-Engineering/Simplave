/**
 * P43g: Strict types for communication rules, messages, responses, reminder policies, channel enums, and summary DTOs.
 */

export type CommunicationRuleStatus = "draft" | "active" | "archived";

export type CommunicationTargetKind = "internal_user" | "internal_role" | "internal_team" | "external_session";

export type CommunicationChannelType = "email" | "in_app" | "external_portal" | "webhook";

export type MessageStatus = "queued" | "sent" | "delivered" | "responded" | "expired" | "cancelled" | "failed";

export type MessageEventActorType = "internal" | "external" | "system";

export type ReminderPolicy = {
  enabled?: boolean;
  delayHours?: number;
  maxReminders?: number;
  escalationAfterHours?: number;
};

export type CommunicationRule = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: CommunicationRuleStatus;
  triggerSource: string;
  targetScope: string;
  channelType: CommunicationChannelType;
  filters: Record<string, unknown>;
  reminderPolicy: ReminderPolicy;
  responseRequired: boolean;
  createdBy: string | null;
  updatedAt: string;
};

export type OperationMessage = {
  id: string;
  tenantId: string;
  documentId: string | null;
  operationId: string | null;
  sessionId: string | null;
  ruleId: string | null;
  messageType: string;
  channelType: CommunicationChannelType;
  targetKind: CommunicationTargetKind;
  targetReference: string | null;
  subject: string | null;
  bodyPayload: Record<string, unknown>;
  messageStatus: MessageStatus;
  responseRequired: boolean;
  dueAt: string | null;
  createdBy: string | null;
  createdAt: string;
  sentAt: string | null;
  respondedAt: string | null;
};

export type OperationMessageEvent = {
  id: string;
  messageId: string;
  eventType: string;
  payload: Record<string, unknown>;
  actorType: MessageEventActorType;
  actorLabel: string | null;
  createdAt: string;
};

export type OperationMessageResponse = {
  id: string;
  tenantId: string;
  messageId: string;
  responseType: string;
  responsePayload: Record<string, unknown>;
  responseNote: string | null;
  actorType: MessageEventActorType;
  actorReference: string | null;
  createdAt: string;
};

export type CommunicationSummaryDto = {
  totalMessages: number;
  pendingResponses: number;
  overdueResponses: number;
  reminderDueCount: number;
  lastContactAt: string | null;
};

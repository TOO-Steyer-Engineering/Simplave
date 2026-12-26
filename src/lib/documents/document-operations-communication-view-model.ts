/**
 * P43g: View models for message history rows, pending-response cards, reminder badges, and workspace summaries.
 */

import type { OperationMessage, OperationMessageResponse } from "./document-operations-communication-types";
import { computeCommunicationBadge, computeResponseTrackingState } from "./document-operations-communication-engine";

export type MessageHistoryRowViewModel = {
  id: string;
  messageType: string;
  channelType: string;
  subject: string | null;
  messageStatus: string;
  badge: "queued" | "sent" | "responded" | "overdue" | "expired" | "cancelled" | "failed";
  responseRequired: boolean;
  responseState: "pending" | "responded" | "overdue" | "expired" | "cancelled";
  dueAt: string | null;
  createdAt: string;
  respondedAt: string | null;
};

export type PendingResponseCardViewModel = {
  id: string;
  subject: string | null;
  messageType: string;
  badge: "queued" | "sent" | "overdue";
  dueAt: string | null;
  createdAt: string;
};

export type ReminderBadgeViewModel = {
  count: number;
  hasOverdue: boolean;
};

export type CommunicationWorkspaceSummaryViewModel = {
  totalMessages: number;
  pendingResponses: number;
  overdueResponses: number;
  reminderDueCount: number;
  lastContactAt: string | null;
};

export function mapMessageToHistoryRowViewModel(message: OperationMessage): MessageHistoryRowViewModel {
  const badge = computeCommunicationBadge(message);
  const responseState = computeResponseTrackingState(message);
  return {
    id: message.id,
    messageType: message.messageType,
    channelType: message.channelType,
    subject: message.subject,
    messageStatus: message.messageStatus,
    badge,
    responseRequired: message.responseRequired,
    responseState,
    dueAt: message.dueAt,
    createdAt: message.createdAt,
    respondedAt: message.respondedAt,
  };
}

export function mapMessageToPendingResponseCard(message: OperationMessage): PendingResponseCardViewModel | null {
  const state = computeResponseTrackingState(message);
  if (state !== "pending" && state !== "overdue") return null;
  const badge = computeCommunicationBadge(message);
  return {
    id: message.id,
    subject: message.subject,
    messageType: message.messageType,
    badge: badge === "overdue" ? "overdue" : badge === "queued" ? "queued" : "sent",
    dueAt: message.dueAt,
    createdAt: message.createdAt,
  };
}

export function buildReminderBadgeViewModel(messages: OperationMessage[]): ReminderBadgeViewModel {
  let count = 0;
  let hasOverdue = false;
  for (const m of messages) {
    const state = computeResponseTrackingState(m);
    if (state === "pending" || state === "overdue") {
      count++;
      if (state === "overdue") hasOverdue = true;
    }
  }
  return { count, hasOverdue };
}

export function buildCommunicationWorkspaceSummary(
  messages: OperationMessage[],
  lastContactAt: string | null
): CommunicationWorkspaceSummaryViewModel {
  let pendingResponses = 0;
  let overdueResponses = 0;
  for (const m of messages) {
    const state = computeResponseTrackingState(m);
    if (state === "pending") pendingResponses++;
    if (state === "overdue") overdueResponses++;
  }
  const reminderDueCount = pendingResponses + overdueResponses;
  return {
    totalMessages: messages.length,
    pendingResponses,
    overdueResponses,
    reminderDueCount,
    lastContactAt,
  };
}

/**
 * P43g: Map message sent/responded/expired/cancelled/reminder events into P42 timeline-compatible items.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { OperationMessageEvent, OperationMessage } from "./document-operations-communication-types";

const EVENT_KIND_MAP: Record<string, string> = {
  sent: "operationCommunication.timeline.sent",
  delivered: "operationCommunication.timeline.delivered",
  responded: "operationCommunication.timeline.responded",
  expired: "operationCommunication.timeline.expired",
  cancelled: "operationCommunication.timeline.cancelled",
  reminder_sent: "operationCommunication.timeline.reminder_sent",
  failed: "operationCommunication.timeline.failed",
};

export function mapMessageEventToTimelineEntry(event: OperationMessageEvent): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_KIND_MAP[event.eventType] ?? `operationCommunication.timeline.${event.eventType}`;
  return {
    occurredAt: event.createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey,
    descriptionKey: event.actorLabel ? null : `operationCommunication.timelineActor.${event.actorType}`,
    severity: event.eventType === "failed" ? "error" : "info",
    outcome: event.eventType === "failed" ? "fail" : "executed",
    actorLabel: event.actorLabel,
    actorKind: event.actorType === "internal" || event.actorType === "external" ? "user" : "system",
    reasonCodes: [],
    metadata: { messageEventType: event.eventType, ...(event.payload as Record<string, string>) },
    sortKey: event.createdAt,
  };
}

export function mapMessageToTimelineEntry(message: OperationMessage): Omit<DocumentTimelineEvent, "id"> {
  const statusKey = `operationCommunication.timeline.status.${message.messageStatus}`;
  return {
    occurredAt: message.createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey: statusKey,
    descriptionKey: message.subject ?? null,
    severity: "info",
    outcome: message.messageStatus === "failed" ? "fail" : "executed",
    actorLabel: null,
    actorKind: "system",
    reasonCodes: [],
    metadata: { messageType: message.messageType, channelType: message.channelType },
    sortKey: message.createdAt,
  };
}

export function mapMessageEventsToTimelineEntries(events: OperationMessageEvent[]): Array<Omit<DocumentTimelineEvent, "id">> {
  return events
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((e) => mapMessageEventToTimelineEntry(e));
}

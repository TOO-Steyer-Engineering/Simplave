/**
 * P43d: Map external collaboration events into P42 timeline-compatible entries.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { ExternalSessionEvent } from "./document-operations-external-types";

export function mapExternalEventToTimelineEntry(event: ExternalSessionEvent): Omit<DocumentTimelineEvent, "id"> {
  return {
    occurredAt: event.createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey: `operationExternal.timeline.${event.eventType}`,
    descriptionKey: event.actorLabel ? null : `operationExternal.timelineActor.${event.actorType}`,
    severity: "info",
    outcome: "executed",
    actorLabel: event.actorLabel,
    actorKind: event.actorType === "internal" || event.actorType === "external" ? "user" : "system",
    reasonCodes: [],
    metadata: { externalEventType: event.eventType, ...(event.payload as Record<string, string>) },
    sortKey: event.createdAt,
  };
}

export function mapExternalEventsToTimelineEntries(events: ExternalSessionEvent[]): Array<Omit<DocumentTimelineEvent, "id">> {
  return events
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((e) => mapExternalEventToTimelineEntry(e));
}

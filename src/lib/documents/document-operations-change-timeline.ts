/**
 * P43s: Map review/approval/scheduled/activated/rolled-back events into timeline-compatible items.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";

const EVENT_MAP: Record<string, string> = {
  review_requested: "operationChange.timeline.review_requested",
  approved: "operationChange.timeline.approved",
  scheduled: "operationChange.timeline.scheduled",
  activated: "operationChange.timeline.activated",
  rolled_back: "operationChange.timeline.rolled_back",
  archived: "operationChange.timeline.archived",
};

export function mapChangeEventToTimelineEntry(
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string | null,
  createdAt: string
): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_MAP[eventType] ?? `operationChange.timeline.${eventType}`;
  return {
    occurredAt: createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey,
    descriptionKey: actorLabel,
    severity: "info",
    outcome: "executed",
    actorLabel,
    actorKind: actorType === "internal" || actorType === "external" ? "user" : "system",
    reasonCodes: [],
    metadata: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, String(v ?? "")])),
    sortKey: createdAt,
  };
}

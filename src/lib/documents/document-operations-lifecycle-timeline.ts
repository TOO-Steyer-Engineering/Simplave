/**
 * P43m: Map closing/archived/restored/retention-window-expired events into standard timeline-compatible items.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";

const EVENT_MAP: Record<string, string> = {
  closing: "operationLifecycle.timeline.closing",
  archived: "operationLifecycle.timeline.archived",
  restored: "operationLifecycle.timeline.restored",
  retention_window_expired: "operationLifecycle.timeline.retention_window_expired",
};

export function mapLifecycleEventToTimelineEntry(
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string | null,
  createdAt: string
): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_MAP[eventType] ?? `operationLifecycle.timeline.${eventType}`;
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

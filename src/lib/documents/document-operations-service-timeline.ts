/**
 * P43n: Map service-profile-assigned, obligation-met, obligation-breached, obligation-waived events into the timeline model.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";

const EVENT_MAP: Record<string, string> = {
  service_profile_assigned: "operationService.timeline.profile_assigned",
  obligation_met: "operationService.timeline.obligation_met",
  obligation_breached: "operationService.timeline.obligation_breached",
  obligation_waived: "operationService.timeline.obligation_waived",
};

export function mapServiceEventToTimelineEntry(
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string | null,
  createdAt: string
): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_MAP[eventType] ?? `operationService.timeline.${eventType}`;
  return {
    occurredAt: createdAt,
    eventKind: "audit_trace_entry",
    source: "user_action",
    titleKey,
    descriptionKey: actorLabel,
    severity: eventType === "obligation_breached" ? "warning" : "info",
    outcome: "executed",
    actorLabel,
    actorKind: actorType === "internal" || actorType === "external" ? "user" : "system",
    reasonCodes: [],
    metadata: Object.fromEntries(Object.entries(payload).map(([k, v]) => [k, String(v ?? "")])),
    sortKey: createdAt,
  };
}

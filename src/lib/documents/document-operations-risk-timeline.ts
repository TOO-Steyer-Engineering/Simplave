/**
 * P43q: Map key register/program events into the timeline model.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";

const EVENT_MAP: Record<string, string> = {
  risk_created: "operationRisk.timeline.risk_created",
  risk_updated: "operationRisk.timeline.risk_updated",
  exception_approved: "operationRisk.timeline.exception_approved",
  remediation_item_done: "operationRisk.timeline.remediation_item_done",
};

export function mapRiskEventToTimelineEntry(
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string | null,
  createdAt: string
): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_MAP[eventType] ?? `operationRisk.timeline.${eventType}`;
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

/**
 * P43o: Timeline representation for major findings or remediation states (optional, summary-centric).
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";

const EVENT_MAP: Record<string, string> = {
  finding_created: "operationControls.timeline.finding_created",
  finding_acknowledged: "operationControls.timeline.finding_acknowledged",
  finding_remediated: "operationControls.timeline.finding_remediated",
};

export function mapControlEventToTimelineEntry(
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string | null,
  createdAt: string
): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_MAP[eventType] ?? `operationControls.timeline.${eventType}`;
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

/**
 * P42v: Major incident mode helpers.
 */

import type { OperationMajorIncident, MajorIncidentStatus } from "./document-escalation-matrix-types";
import type { DocumentTimelineEvent } from "./document-timeline-types";

export function isMajorIncidentActive(incident: OperationMajorIncident | null): boolean {
  if (!incident) return false;
  return incident.incidentStatus === "open" || incident.incidentStatus === "mitigating";
}

export function canTransitionIncident(current: MajorIncidentStatus, target: MajorIncidentStatus): boolean {
  const LEGAL: Record<MajorIncidentStatus, MajorIncidentStatus[]> = {
    open: ["mitigating", "resolved", "closed"],
    mitigating: ["resolved", "closed"],
    resolved: ["closed"],
    closed: [],
  };
  return (LEGAL[current] ?? []).includes(target);
}

export function summarizeMajorIncident(incident: OperationMajorIncident | null): {
  isActive: boolean;
  status: MajorIncidentStatus | null;
  severity: string | null;
  participantCount: number;
  title: string | null;
} {
  if (!incident) return { isActive: false, status: null, severity: null, participantCount: 0, title: null };
  return {
    isActive: isMajorIncidentActive(incident),
    status: incident.incidentStatus,
    severity: incident.severity,
    participantCount: incident.participants.length,
    title: incident.title,
  };
}

export function mapMajorIncidentToTimelineEvents(incident: OperationMajorIncident): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];
  events.push({
    id: `mi-open-${incident.id}`,
    occurredAt: incident.openedAt,
    eventKind: "decision_made",
    source: "user_action",
    titleKey: "operationEscalations.majorIncidentOpened",
    descriptionKey: null,
    severity: "error",
    outcome: "executed",
    actorLabel: incident.openedByLabel ?? null,
    actorKind: "user",
    reasonCodes: ["major_incident_opened"],
    metadata: { incidentId: incident.id, severity: incident.severity, title: incident.title },
    sortKey: incident.openedAt,
  });
  if (incident.resolvedAt) {
    events.push({
      id: `mi-resolved-${incident.id}`,
      occurredAt: incident.resolvedAt,
      eventKind: "decision_made",
      source: "user_action",
      titleKey: "operationEscalations.majorIncidentResolved",
      descriptionKey: null,
      severity: "success",
      outcome: "executed",
      actorLabel: null,
      actorKind: "system",
      reasonCodes: ["major_incident_resolved"],
      metadata: { incidentId: incident.id },
      sortKey: incident.resolvedAt,
    });
  }
  if (incident.closedAt) {
    events.push({
      id: `mi-closed-${incident.id}`,
      occurredAt: incident.closedAt,
      eventKind: "decision_made",
      source: "system",
      titleKey: "operationEscalations.majorIncidentClosed",
      descriptionKey: null,
      severity: "info",
      outcome: "executed",
      actorLabel: null,
      actorKind: "system",
      reasonCodes: ["major_incident_closed"],
      metadata: { incidentId: incident.id },
      sortKey: incident.closedAt,
    });
  }
  return events;
}

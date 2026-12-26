/**
 * P42y: Timeline integration for governance events. Produces P42i-compatible events.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { ApprovalRequest, OperationException, OperationOverride } from "./document-governance-types";

export function mapApprovalRequestToTimelineEvents(request: ApprovalRequest, decisions: Array<{ decision: string; decidedByLabel: string | null; decidedAt: string }>): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];
  events.push({
    id: `gov-req-${request.id}`,
    occurredAt: request.createdAt,
    eventKind: "decision_made",
    source: "user_action",
    titleKey: "operationGovernance.approvalRequested",
    descriptionKey: null,
    severity: "info",
    outcome: "executed",
    actorLabel: request.requestedByLabel ?? null,
    actorKind: "user",
    reasonCodes: [request.requestedActionType],
    metadata: { requestId: request.id, actionType: request.requestedActionType },
    sortKey: request.createdAt,
  });
  for (const d of decisions) {
    events.push({
      id: `gov-dec-${request.id}-${d.decidedAt}`,
      occurredAt: d.decidedAt,
      eventKind: "decision_made",
      source: "user_action",
      titleKey: d.decision === "approve" ? "operationGovernance.approvalApproved" : "operationGovernance.approvalRejected",
      descriptionKey: null,
      severity: d.decision === "approve" ? "success" : "warning",
      outcome: d.decision === "approve" ? "executed" : "blocked",
      actorLabel: d.decidedByLabel ?? null,
      actorKind: "user",
      reasonCodes: ["approval_decision"],
      metadata: { decision: d.decision },
      sortKey: d.decidedAt,
    });
  }
  return events;
}

export function mapExceptionToTimelineEvents(exception: OperationException): DocumentTimelineEvent[] {
  const events: DocumentTimelineEvent[] = [];
  events.push({
    id: `gov-exc-${exception.id}`,
    occurredAt: exception.createdAt,
    eventKind: "decision_made",
    source: "user_action",
    titleKey: "operationGovernance.exceptionOpened",
    descriptionKey: null,
    severity: "warning",
    outcome: "executed",
    actorLabel: null,
    actorKind: "user",
    reasonCodes: ["exception_opened"],
    metadata: { exceptionId: exception.id, reason: exception.reason },
    sortKey: exception.createdAt,
  });
  return events;
}

export function mapOverrideToTimelineEvent(override: OperationOverride): DocumentTimelineEvent {
  return {
    id: `gov-override-${override.id}`,
    occurredAt: override.executedAt,
    eventKind: "decision_made",
    source: "user_action",
    titleKey: "operationGovernance.overrideApplied",
    descriptionKey: null,
    severity: "info",
    outcome: "executed",
    actorLabel: override.executedBy ?? null,
    actorKind: "user",
    reasonCodes: ["override_applied"],
    metadata: { actionType: override.governedActionType, reason: override.overrideReason },
    sortKey: override.executedAt,
  };
}

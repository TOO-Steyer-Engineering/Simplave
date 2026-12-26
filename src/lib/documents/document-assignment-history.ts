/**
 * P42r: Assignment mutation history and timeline integration.
 */

import type { DocumentAssignmentHistoryEvent, DocumentAssignmentMutationInput } from "./document-assignment-mutation-types";
import type { DocumentTimelineEvent } from "./document-timeline-types";

export function createDocumentAssignmentHistoryEvent(
  input: DocumentAssignmentMutationInput,
  previousAssignment: string | null,
): Omit<DocumentAssignmentHistoryEvent, "id" | "createdAt"> {
  return {
    documentType: input.documentType,
    documentId: input.documentId,
    workItemKey: input.workItemKey,
    actionCode: input.actionCode,
    previousAssignment,
    nextAssignment: input.targetActorLabel,
    actorId: input.actorId,
    actorLabel: input.actorLabel,
    comment: input.comment,
  };
}

export function buildDocumentAssignmentHistory(events: DocumentAssignmentHistoryEvent[]): DocumentAssignmentHistoryEvent[] {
  return [...events].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function summarizeAssignmentHistory(events: DocumentAssignmentHistoryEvent[]): {
  totalChanges: number;
  lastChange: DocumentAssignmentHistoryEvent | null;
  uniqueActors: string[];
} {
  const sorted = buildDocumentAssignmentHistory(events);
  const actors = Array.from(new Set(sorted.map((e) => e.actorLabel).filter(Boolean) as string[]));
  return { totalChanges: sorted.length, lastChange: sorted[0] ?? null, uniqueActors: actors };
}

export function mapAssignmentHistoryToTimelineEvents(events: DocumentAssignmentHistoryEvent[]): DocumentTimelineEvent[] {
  return events.map((e) => ({
    id: `assign-history-${e.id}`,
    occurredAt: e.createdAt,
    eventKind: "decision_made" as const,
    source: "user_action" as const,
    titleKey: `documentAssignmentHistory.action_${e.actionCode}`,
    descriptionKey: e.comment ? "documentAssignmentHistory.comment_attached" : null,
    severity: "info" as const,
    outcome: "executed" as const,
    actorLabel: e.actorLabel ?? null,
    actorKind: "user" as const,
    reasonCodes: [e.actionCode],
    metadata: {
      actionCode: e.actionCode,
      previousAssignment: e.previousAssignment ?? "",
      nextAssignment: e.nextAssignment ?? "",
    },
    sortKey: e.createdAt,
  }));
}

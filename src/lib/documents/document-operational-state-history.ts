/**
 * P42o: Operational history helpers and timeline integration.
 */

import type { DocumentOperationalHistoryEvent, OperationalActionCode, OperationalStateStatus } from "./document-operational-state-types";

let histIdCounter = 0;
function nextHistId(): string { return `oph_${Date.now()}_${++histIdCounter}`; }

export function createOperationalHistoryEvent(
  documentType: string, documentId: string, workItemKey: string | null,
  actionCode: OperationalActionCode, previousState: OperationalStateStatus | null, nextState: OperationalStateStatus | null,
  actorId: string | null, actorLabel: string | null, comment: string | null,
): DocumentOperationalHistoryEvent {
  return { id: nextHistId(), documentType, documentId, workItemKey, actionCode, previousState, nextState, actorId, actorLabel, comment, createdAt: new Date().toISOString() };
}

export function buildDocumentOperationalHistory(events: DocumentOperationalHistoryEvent[]): DocumentOperationalHistoryEvent[] {
  return [...events].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function summarizeOperationalHistory(events: DocumentOperationalHistoryEvent[]): { totalEvents: number; byAction: Record<string, number> } {
  const byAction: Record<string, number> = {};
  for (const e of events) { byAction[e.actionCode] = (byAction[e.actionCode] ?? 0) + 1; }
  return { totalEvents: events.length, byAction };
}

export type OperationalTimelineEvent = { id: string; kind: string; label: string; timestamp: string; actorLabel: string | null; detail: string | null };

export function mapOperationalHistoryToTimelineEvents(events: DocumentOperationalHistoryEvent[]): OperationalTimelineEvent[] {
  return events.map((e) => ({ id: e.id, kind: `operational_${e.actionCode}`, label: `documentOperationalHistory.action.${e.actionCode}`, timestamp: e.createdAt, actorLabel: e.actorLabel, detail: e.comment }));
}

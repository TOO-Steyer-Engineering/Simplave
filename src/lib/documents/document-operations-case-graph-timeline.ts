/**
 * P43k: Map group-created/item-added/dependency-satisfied/group-resolved events into timeline-compatible entries.
 */

import type { DocumentTimelineEvent } from "./document-timeline-types";
import type { OperationCaseGroupItem, OperationCaseDependency } from "./document-operations-case-graph-types";

const EVENT_MAP: Record<string, string> = {
  group_created: "operationCaseGraph.timeline.group_created",
  item_added: "operationCaseGraph.timeline.item_added",
  dependency_satisfied: "operationCaseGraph.timeline.dependency_satisfied",
  group_resolved: "operationCaseGraph.timeline.group_resolved",
};

export function mapCaseGroupEventToTimelineEntry(
  eventType: string,
  payload: Record<string, unknown>,
  actorType: string,
  actorLabel: string | null,
  createdAt: string
): Omit<DocumentTimelineEvent, "id"> {
  const titleKey = EVENT_MAP[eventType] ?? `operationCaseGraph.timeline.${eventType}`;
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

export function mapGroupItemToTimelineEntry(item: OperationCaseGroupItem): Omit<DocumentTimelineEvent, "id"> {
  return mapCaseGroupEventToTimelineEntry(
    "item_added",
    { documentId: item.documentId, itemRole: item.itemRole },
    "internal",
    null,
    item.addedAt
  );
}

export function mapDependencyToTimelineEntry(dep: OperationCaseDependency): Omit<DocumentTimelineEvent, "id"> {
  if (dep.dependencyStatus === "satisfied") {
    return mapCaseGroupEventToTimelineEntry(
      "dependency_satisfied",
      { sourceDocumentId: dep.sourceDocumentId, targetDocumentId: dep.targetDocumentId },
      "system",
      null,
      dep.createdAt
    );
  }
  return mapCaseGroupEventToTimelineEntry(
    "dependency_updated",
    { dependencyType: dep.dependencyType, status: dep.dependencyStatus },
    "system",
    null,
    dep.createdAt
  );
}

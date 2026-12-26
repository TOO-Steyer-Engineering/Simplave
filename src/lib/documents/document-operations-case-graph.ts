/**
 * P43k: Pure helpers for case graph building, dependency traversal, blocker computation, and group summarization.
 */

import type {
  OperationCaseGroup,
  OperationCaseGroupItem,
  OperationCaseDependency,
  DependencyBlockerDto,
  CaseGroupSummaryDto,
} from "./document-operations-case-graph-types";

export type OperationCaseGraph = {
  group: OperationCaseGroup;
  items: OperationCaseGroupItem[];
  dependencies: OperationCaseDependency[];
};

export function buildOperationCaseGraph(
  group: OperationCaseGroup,
  items: OperationCaseGroupItem[],
  dependencies: OperationCaseDependency[]
): OperationCaseGraph {
  return { group, items, dependencies };
}

export function resolveUpstreamDependencies(
  documentId: string,
  dependencies: OperationCaseDependency[]
): OperationCaseDependency[] {
  return dependencies.filter((d) => d.targetDocumentId === documentId);
}

export function resolveDownstreamDependents(
  documentId: string,
  dependencies: OperationCaseDependency[]
): OperationCaseDependency[] {
  return dependencies.filter((d) => d.sourceDocumentId === documentId);
}

export function computeDependencyBlockers(
  documentId: string,
  dependencies: OperationCaseDependency[]
): DependencyBlockerDto[] {
  const upstream = resolveUpstreamDependencies(documentId, dependencies);
  const byTarget = new Map<string, OperationCaseDependency[]>();
  for (const d of upstream) {
    const key = d.sourceDocumentId;
    const arr = byTarget.get(key) ?? [];
    arr.push(d);
    byTarget.set(key, arr);
  }
  const blockers: DependencyBlockerDto[] = [];
  for (const [docId, arr] of byTarget) {
    const open = arr.filter((d) => d.dependencyStatus === "open" || d.dependencyStatus === "blocked");
    if (open.length > 0) {
      blockers.push({
        documentId: docId,
        dependencyType: arr[0]!.dependencyType,
        status: open.some((d) => d.dependencyStatus === "blocked") ? "blocked" : "open",
        blocksCount: open.length,
      });
    }
  }
  return blockers;
}

export function summarizeOperationCaseGroup(
  group: OperationCaseGroup,
  items: OperationCaseGroupItem[],
  dependencies: OperationCaseDependency[],
  escalationCount: number,
  approvalCount: number
): CaseGroupSummaryDto {
  const openDeps = dependencies.filter((d) => d.dependencyStatus === "open" || d.dependencyStatus === "blocked").length;
  return {
    groupId: group.id,
    groupCode: group.groupCode,
    itemCount: items.length,
    openDependencies: openDeps,
    escalationCount,
    approvalCount,
  };
}

export type CaseGroupBadge = "active" | "paused" | "resolved" | "archived";

export function computeCaseGroupBadge(group: OperationCaseGroup): CaseGroupBadge {
  return group.status as CaseGroupBadge;
}

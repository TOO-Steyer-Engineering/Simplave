/**
 * P43k: View models for graph cards, dependency lists, group summary panels, and queue/workspace summaries.
 */

import type { OperationCaseGroup, OperationCaseDependency, DependencyBlockerDto, CaseGroupSummaryDto } from "./document-operations-case-graph-types";
import { computeCaseGroupBadge } from "./document-operations-case-graph";

export type CaseGraphCardViewModel = {
  id: string;
  groupCode: string;
  name: string;
  status: string;
  badge: "active" | "paused" | "resolved" | "archived";
  itemCount: number;
  openDependencies: number;
};

export type DependencyListViewModel = {
  id: string;
  sourceDocumentId: string;
  targetDocumentId: string;
  dependencyType: string;
  status: string;
};

export type GroupSummaryPanelViewModel = {
  groupId: string;
  groupCode: string;
  itemCount: number;
  openDependencies: number;
  escalationCount: number;
  approvalCount: number;
};

export function mapGroupToGraphCard(group: OperationCaseGroup, summary: CaseGroupSummaryDto): CaseGraphCardViewModel {
  const badge = computeCaseGroupBadge(group);
  return {
    id: group.id,
    groupCode: group.groupCode,
    name: group.name,
    status: group.status,
    badge,
    itemCount: summary.itemCount,
    openDependencies: summary.openDependencies,
  };
}

export function mapDependencyToListViewModel(dep: OperationCaseDependency): DependencyListViewModel {
  return {
    id: dep.id,
    sourceDocumentId: dep.sourceDocumentId,
    targetDocumentId: dep.targetDocumentId,
    dependencyType: dep.dependencyType,
    status: dep.dependencyStatus,
  };
}

export function mapToGroupSummaryPanel(summary: CaseGroupSummaryDto): GroupSummaryPanelViewModel {
  return {
    groupId: summary.groupId,
    groupCode: summary.groupCode,
    itemCount: summary.itemCount,
    openDependencies: summary.openDependencies,
    escalationCount: summary.escalationCount,
    approvalCount: summary.approvalCount,
  };
}

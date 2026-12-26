/**
 * P43k: Strict types for groups, group items, dependencies, traversal summaries, and blocker DTOs.
 */

export type CaseGroupStatus = "active" | "paused" | "resolved" | "archived";

export type ItemRole = "primary" | "dependent" | "observer";

export type DependencyStatus = "open" | "satisfied" | "blocked" | "waived";

export type OperationCaseGroup = {
  id: string;
  tenantId: string;
  groupCode: string;
  name: string;
  status: CaseGroupStatus;
  coordinationType: string;
  summary: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationCaseGroupItem = {
  id: string;
  tenantId: string;
  groupId: string;
  documentId: string;
  operationId: string | null;
  itemRole: ItemRole;
  addedBy: string | null;
  addedAt: string;
};

export type OperationCaseDependency = {
  id: string;
  tenantId: string;
  sourceDocumentId: string;
  sourceOperationId: string | null;
  targetDocumentId: string;
  targetOperationId: string | null;
  dependencyType: string;
  dependencyStatus: DependencyStatus;
  note: string | null;
  createdBy: string | null;
  createdAt: string;
};

export type DependencyBlockerDto = {
  documentId: string;
  dependencyType: string;
  status: DependencyStatus;
  blocksCount: number;
};

export type CaseGroupSummaryDto = {
  groupId: string;
  groupCode: string;
  itemCount: number;
  openDependencies: number;
  escalationCount: number;
  approvalCount: number;
};

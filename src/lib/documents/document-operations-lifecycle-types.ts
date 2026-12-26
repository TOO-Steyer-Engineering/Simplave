/**
 * P43m: Strict types for retention policies, lifecycle records, eligibility context, archive summaries, restore eligibility, and badges.
 */

export type RetentionPolicyStatus = "draft" | "active" | "archived";

export type LifecycleState =
  | "active"
  | "closing"
  | "archived"
  | "retained"
  | "restorable"
  | "purge_pending";

export type OperationRetentionPolicy = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: RetentionPolicyStatus;
  targetScope: string;
  filters: Record<string, unknown>;
  retentionDays: number | null;
  archiveAfterDays: number | null;
  restoreWindowDays: number | null;
  archiveSummaryMode: string;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationLifecycleRecord = {
  id: string;
  tenantId: string;
  documentId: string | null;
  operationId: string | null;
  caseGroupId: string | null;
  lifecycleState: LifecycleState;
  retentionPolicyId: string | null;
  archivedAt: string | null;
  restoreUntil: string | null;
  summaryPayload: Record<string, unknown>;
  changedBy: string | null;
  changedAt: string;
};

export type LifecycleEligibilityContext = {
  documentId?: string;
  operationId?: string;
  caseGroupId?: string;
  currentState?: string;
  completedAt?: string;
  hasUnresolvedBlockers?: boolean;
  hasActiveDependencies?: boolean;
};

export type ArchiveSummaryDto = {
  entityRef: string;
  entityType: "document" | "operation" | "case_group";
  archivedAt: string;
  summaryPayload: Record<string, unknown>;
};

export type RestoreEligibilityDto = {
  canRestore: boolean;
  restoreUntil: string | null;
  reason?: string;
};

export type LifecycleBadge = LifecycleState;

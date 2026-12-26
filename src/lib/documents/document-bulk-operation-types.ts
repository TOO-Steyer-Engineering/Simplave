/**
 * P42t: Type contract for bulk operations, batch queue actions, and batch resolution.
 */

export type BulkOperationActionCode = "acknowledge" | "snooze" | "dismiss" | "resolve_manually" | "reopen" | "assign" | "reassign" | "handoff" | "clear_override" | "export";

export type BulkOperationStatus = "pending" | "executing" | "completed" | "partial_failure";

export type BulkOperationLegalityCode = "legal" | "illegal_state" | "illegal_action" | "missing_target" | "already_applied";

export type BulkOperationResultCode = "success" | "skipped" | "rejected" | "failed";

export type BulkOperationScope = "selected" | "filtered" | "all";

export type BulkOperationSelectionMode = "manual" | "select_all" | "filtered";

export type BulkOperationFailureKind = "illegal_transition" | "access_denied" | "internal_error" | "validation_failed";

export type DocumentBulkOperationRequest = {
  tenantId: string;
  actionCode: BulkOperationActionCode;
  items: DocumentBulkOperationItemRef[];
  scope: BulkOperationScope;
  selectionMode: BulkOperationSelectionMode;
  targetActorLabel: string | null;
  reasonCode: string | null;
  batchNote: string | null;
  actorId: string;
  actorLabel: string;
};

export type DocumentBulkOperationItemRef = {
  documentType: string;
  documentId: string;
  workItemKey: string | null;
};

export type DocumentBulkOperationItemLegality = {
  itemRef: DocumentBulkOperationItemRef;
  legalityCode: BulkOperationLegalityCode;
  reason: string | null;
  isLegal: boolean;
};

export type DocumentBulkOperationItemResult = {
  itemRef: DocumentBulkOperationItemRef;
  resultCode: BulkOperationResultCode;
  failureKind: BulkOperationFailureKind | null;
  error: string | null;
};

export type DocumentBulkOperationExecutionSummary = {
  actionCode: BulkOperationActionCode;
  totalItems: number;
  successCount: number;
  skippedCount: number;
  rejectedCount: number;
  failedCount: number;
  status: BulkOperationStatus;
  results: DocumentBulkOperationItemResult[];
  startedAt: string;
  completedAt: string;
};

export type DocumentBulkOperationBuildContext = {
  tenantId: string;
  actorId: string;
};

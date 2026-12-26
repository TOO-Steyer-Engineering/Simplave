/**
 * D40: Batch Backoffice and Recovery Operations
 * Typed models for batch operations, eligibility checks, and recovery.
 * Client-safe: no server imports, pure computation.
 */

export type BatchOperationType =
  | "retry_failed_sends"
  | "regenerate_previews"
  | "backfill_revisions"
  | "repair_statuses"
  | "rebuild_execution_metadata";

export type BatchEligibilityInput = {
  documentId: string;
  documentType: string;
  status: string;
  revisionNumber: number | null;
  hasSnapshot: boolean;
  hasTemplate: boolean;
  executionStatus: string | null;
  attemptCount: number;
};

export type BatchEligibilityResult = {
  documentId: string;
  eligible: boolean;
  reason: string | null;
};

export type BatchOperationResult = {
  operation: BatchOperationType;
  totalEligible: number;
  totalProcessed: number;
  totalSkipped: number;
  totalFailed: number;
  errors: BatchOperationError[];
};

export type BatchOperationError = {
  documentId: string;
  errorCode: string;
  message: string;
};

const MAX_RETRY_ATTEMPTS = 3;

export function checkRetryEligibility(input: BatchEligibilityInput): BatchEligibilityResult {
  if (input.executionStatus !== "failed" && input.executionStatus !== "retryable") {
    return { documentId: input.documentId, eligible: false, reason: "status_not_retryable" };
  }
  if (input.attemptCount >= MAX_RETRY_ATTEMPTS) {
    return { documentId: input.documentId, eligible: false, reason: "max_attempts_reached" };
  }
  return { documentId: input.documentId, eligible: true, reason: null };
}

export function checkPreviewRegenerationEligibility(input: BatchEligibilityInput): BatchEligibilityResult {
  if (!input.hasTemplate) {
    return { documentId: input.documentId, eligible: false, reason: "no_template" };
  }
  return { documentId: input.documentId, eligible: true, reason: null };
}

export function checkRevisionBackfillEligibility(input: BatchEligibilityInput): BatchEligibilityResult {
  if (input.revisionNumber !== null && input.revisionNumber > 0) {
    return { documentId: input.documentId, eligible: false, reason: "already_has_revision" };
  }
  return { documentId: input.documentId, eligible: true, reason: null };
}

export function checkStatusRepairEligibility(input: BatchEligibilityInput): BatchEligibilityResult {
  const inconsistent =
    (input.status === "sent" && !input.hasSnapshot) ||
    (input.status === "draft" && input.hasSnapshot && input.revisionNumber !== null && input.revisionNumber > 1);

  if (!inconsistent) {
    return { documentId: input.documentId, eligible: false, reason: "status_consistent" };
  }
  return { documentId: input.documentId, eligible: true, reason: null };
}

export function aggregateBatchResults(
  operation: BatchOperationType,
  results: BatchEligibilityResult[]
): { eligible: BatchEligibilityResult[]; ineligible: BatchEligibilityResult[] } {
  return {
    eligible: results.filter((r) => r.eligible),
    ineligible: results.filter((r) => !r.eligible),
  };
}

export function createBatchResult(
  operation: BatchOperationType,
  processed: number,
  skipped: number,
  errors: BatchOperationError[]
): BatchOperationResult {
  return {
    operation,
    totalEligible: processed + skipped + errors.length,
    totalProcessed: processed,
    totalSkipped: skipped,
    totalFailed: errors.length,
    errors,
  };
}

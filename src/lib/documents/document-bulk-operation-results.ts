/**
 * P42t: Result summarization and history input mapping for bulk operations.
 */

import type { DocumentBulkOperationItemResult, DocumentBulkOperationExecutionSummary, BulkOperationActionCode, BulkOperationStatus } from "./document-bulk-operation-types";

export function summarizeBulkOperationResults(actionCode: BulkOperationActionCode, results: DocumentBulkOperationItemResult[], startedAt: string): DocumentBulkOperationExecutionSummary {
  const successCount = results.filter((r) => r.resultCode === "success").length;
  const skippedCount = results.filter((r) => r.resultCode === "skipped").length;
  const rejectedCount = results.filter((r) => r.resultCode === "rejected").length;
  const failedCount = results.filter((r) => r.resultCode === "failed").length;

  let status: BulkOperationStatus = "completed";
  if (failedCount > 0 || rejectedCount > 0) {
    status = successCount > 0 ? "partial_failure" : "completed";
  }
  if (successCount === 0 && (failedCount > 0 || rejectedCount > 0)) {
    status = "completed";
  }
  if (successCount > 0 && (failedCount > 0 || rejectedCount > 0)) {
    status = "partial_failure";
  }

  return {
    actionCode,
    totalItems: results.length,
    successCount,
    skippedCount,
    rejectedCount,
    failedCount,
    status,
    results,
    startedAt,
    completedAt: new Date().toISOString(),
  };
}

export function mapBulkResultsToHistoryInputs(results: DocumentBulkOperationItemResult[], actionCode: BulkOperationActionCode, actorId: string, actorLabel: string): Array<{
  documentType: string; documentId: string; actionCode: string; actorId: string; actorLabel: string; resultCode: string;
}> {
  return results.filter((r) => r.resultCode === "success").map((r) => ({
    documentType: r.itemRef.documentType,
    documentId: r.itemRef.documentId,
    actionCode,
    actorId,
    actorLabel,
    resultCode: r.resultCode,
  }));
}

export function getFailedItems(results: DocumentBulkOperationItemResult[]): DocumentBulkOperationItemResult[] {
  return results.filter((r) => r.resultCode === "failed" || r.resultCode === "rejected");
}

export function getSuccessfulItems(results: DocumentBulkOperationItemResult[]): DocumentBulkOperationItemResult[] {
  return results.filter((r) => r.resultCode === "success");
}

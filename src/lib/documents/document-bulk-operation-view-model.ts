/**
 * P42t: Renderer-neutral view models for bulk operation legality, results, and UI state.
 */

import type { DocumentBulkOperationItemLegality, DocumentBulkOperationExecutionSummary, DocumentBulkOperationItemResult, BulkOperationActionCode } from "./document-bulk-operation-types";

export type BulkLegalityPreviewViewModel = {
  totalItems: number;
  legalCount: number;
  illegalCount: number;
  allLegal: boolean;
  allIllegal: boolean;
  illegalReasons: Array<{ reason: string; count: number }>;
};

export type BulkExecutionResultsViewModel = {
  actionCode: BulkOperationActionCode;
  totalItems: number;
  successCount: number;
  skippedCount: number;
  rejectedCount: number;
  failedCount: number;
  status: string;
  items: Array<{ documentType: string; documentId: string; resultCode: string; error: string | null }>;
};

export function mapBulkLegalityToPreviewViewModel(legalities: DocumentBulkOperationItemLegality[]): BulkLegalityPreviewViewModel {
  const legalCount = legalities.filter((l) => l.isLegal).length;
  const illegalCount = legalities.length - legalCount;
  const reasonMap: Record<string, number> = {};
  for (const l of legalities) {
    if (!l.isLegal && l.reason) {
      reasonMap[l.reason] = (reasonMap[l.reason] ?? 0) + 1;
    }
  }
  return {
    totalItems: legalities.length,
    legalCount,
    illegalCount,
    allLegal: illegalCount === 0,
    allIllegal: legalCount === 0,
    illegalReasons: Object.entries(reasonMap).map(([reason, count]) => ({ reason, count })),
  };
}

export function mapBulkExecutionToResultsViewModel(summary: DocumentBulkOperationExecutionSummary): BulkExecutionResultsViewModel {
  return {
    actionCode: summary.actionCode,
    totalItems: summary.totalItems,
    successCount: summary.successCount,
    skippedCount: summary.skippedCount,
    rejectedCount: summary.rejectedCount,
    failedCount: summary.failedCount,
    status: summary.status,
    items: summary.results.map((r) => ({
      documentType: r.itemRef.documentType,
      documentId: r.itemRef.documentId,
      resultCode: r.resultCode,
      error: r.error,
    })),
  };
}

export function getAvailableBulkActions(): BulkOperationActionCode[] {
  return ["acknowledge", "snooze", "dismiss", "resolve_manually", "reopen", "assign", "reassign", "handoff", "clear_override", "export"];
}

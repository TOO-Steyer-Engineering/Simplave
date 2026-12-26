"use server";

import type { DocumentBulkOperationRequest, DocumentBulkOperationItemLegality, DocumentBulkOperationExecutionSummary } from "@/lib/documents/document-bulk-operation-types";
import type { DocumentOperationalState } from "@/lib/documents/document-operational-state-types";
import type { DocumentAssignmentOverrideState } from "@/lib/documents/document-assignment-mutation-types";
import { evaluateBulkOperationLegality, summarizeBulkLegality } from "@/lib/documents/document-bulk-operation-legality";
import { executeDocumentBulkOperation } from "@/lib/documents/document-bulk-operation-executor";
import { summarizeBulkOperationResults } from "@/lib/documents/document-bulk-operation-results";

export async function loadBulkOperationLegalityPreview(
  request: DocumentBulkOperationRequest,
): Promise<{
  itemLegalities: DocumentBulkOperationItemLegality[];
  summary: { totalLegal: number; totalIllegal: number; allLegal: boolean; allIllegal: boolean };
}> {
  const opStates = new Map<string, DocumentOperationalState | null>();
  const assignOverrides = new Map<string, DocumentAssignmentOverrideState | null>();

  const itemLegalities = evaluateBulkOperationLegality(request, opStates, assignOverrides);
  const summary = summarizeBulkLegality(itemLegalities);
  return { itemLegalities, summary };
}

export async function executeBulkDocumentOperation(
  request: DocumentBulkOperationRequest,
): Promise<DocumentBulkOperationExecutionSummary> {
  const startedAt = new Date().toISOString();
  const opStates = new Map<string, DocumentOperationalState | null>();
  const assignOverrides = new Map<string, DocumentAssignmentOverrideState | null>();

  const results = executeDocumentBulkOperation(request, opStates, assignOverrides);
  return summarizeBulkOperationResults(request.actionCode, results, startedAt);
}

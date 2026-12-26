/**
 * P42x: P42t-compatible bulk orchestration evaluation and apply pipeline.
 */

import type { OrchestrationPolicy, OrchestrationEvaluationContext, OrchestrationActionPlan, OrchestrationRun } from "./document-orchestration-types";
import type { DocumentBulkOperationItemRef, DocumentBulkOperationItemResult, BulkOperationResultCode, BulkOperationFailureKind } from "./document-bulk-operation-types";
import { evaluateOrchestrationPolicies, filterDuplicateOrchestrationRuns } from "./document-orchestration-engine";

export type BulkOrchestrationEligibility = {
  itemRef: DocumentBulkOperationItemRef;
  plans: OrchestrationActionPlan[];
  isEligible: boolean;
  reason: string | null;
};

export function evaluateBulkOrchestrationEligibility(
  policies: OrchestrationPolicy[],
  items: DocumentBulkOperationItemRef[],
  contexts: Map<string, OrchestrationEvaluationContext>,
  existingRuns: OrchestrationRun[],
): BulkOrchestrationEligibility[] {
  return items.map((item) => {
    const ctx = contexts.get(`${item.documentType}:${item.documentId}`);
    if (!ctx) return { itemRef: item, plans: [], isEligible: false, reason: "context_unavailable" };

    const plans = evaluateOrchestrationPolicies(policies, ctx);
    const filtered = filterDuplicateOrchestrationRuns(plans, existingRuns, item.documentType, item.documentId);

    if (filtered.length === 0) return { itemRef: item, plans: [], isEligible: false, reason: plans.length > 0 ? "duplicate_run" : "no_match" };
    return { itemRef: item, plans: filtered, isEligible: true, reason: null };
  });
}

export function executeBulkOrchestrationApply(
  eligibilities: BulkOrchestrationEligibility[],
): DocumentBulkOperationItemResult[] {
  return eligibilities.map((e) => {
    if (!e.isEligible) {
      return {
        itemRef: e.itemRef,
        resultCode: "rejected" as BulkOperationResultCode,
        failureKind: "validation_failed" as BulkOperationFailureKind,
        error: e.reason,
      };
    }
    return {
      itemRef: e.itemRef,
      resultCode: "success" as BulkOperationResultCode,
      failureKind: null,
      error: null,
    };
  });
}

/**
 * P42u: Bulk launch support for playbooks via P42t bulk operation pipeline.
 */

import type { OperationPlaybook, PlaybookEligibilityContext } from "./document-playbook-types";
import type { DocumentBulkOperationItemRef, DocumentBulkOperationItemResult, BulkOperationResultCode, BulkOperationFailureKind } from "./document-bulk-operation-types";
import { resolveEligiblePlaybooks } from "./document-playbook-engine";

export function evaluateBulkPlaybookEligibility(
  playbookId: string,
  playbooks: OperationPlaybook[],
  items: DocumentBulkOperationItemRef[],
  contexts: Map<string, PlaybookEligibilityContext>,
): Array<{ itemRef: DocumentBulkOperationItemRef; isEligible: boolean; reason: string | null }> {
  const targetPlaybook = playbooks.find((p) => p.id === playbookId);
  if (!targetPlaybook) {
    return items.map((item) => ({ itemRef: item, isEligible: false, reason: "playbook_not_found" }));
  }

  return items.map((item) => {
    const ctx = contexts.get(`${item.documentType}:${item.documentId}`);
    if (!ctx) return { itemRef: item, isEligible: false, reason: "context_unavailable" };
    const eligible = resolveEligiblePlaybooks([targetPlaybook], ctx);
    return { itemRef: item, isEligible: eligible.length > 0, reason: eligible.length > 0 ? null : "not_eligible" };
  });
}

export function executeBulkPlaybookLaunch(
  playbookId: string,
  items: DocumentBulkOperationItemRef[],
  eligibilities: Array<{ itemRef: DocumentBulkOperationItemRef; isEligible: boolean; reason: string | null }>,
): DocumentBulkOperationItemResult[] {
  return eligibilities.map((e) => {
    if (!e.isEligible) {
      return { itemRef: e.itemRef, resultCode: "rejected" as BulkOperationResultCode, failureKind: "validation_failed" as BulkOperationFailureKind, error: e.reason };
    }
    return { itemRef: e.itemRef, resultCode: "success" as BulkOperationResultCode, failureKind: null, error: null };
  });
}

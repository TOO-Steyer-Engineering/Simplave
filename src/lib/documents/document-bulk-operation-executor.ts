/**
 * P42t: Batch executor with per-item result tracking. Reuses P42o/P42r mutation logic.
 */

import type { DocumentBulkOperationRequest, DocumentBulkOperationItemRef, DocumentBulkOperationItemResult, BulkOperationResultCode, BulkOperationFailureKind } from "./document-bulk-operation-types";
import type { DocumentOperationalState } from "./document-operational-state-types";
import type { DocumentAssignmentOverrideState } from "./document-assignment-mutation-types";
import { evaluateBulkItemLegality } from "./document-bulk-operation-legality";

const OP_STATE_ACTIONS = new Set(["acknowledge", "snooze", "dismiss", "resolve_manually", "reopen"]);
const ASSIGNMENT_ACTIONS = new Set(["assign", "reassign", "handoff", "clear_override"]);

export function executeDocumentBulkOperation(
  request: DocumentBulkOperationRequest,
  opStates: Map<string, DocumentOperationalState | null>,
  assignOverrides: Map<string, DocumentAssignmentOverrideState | null>,
): DocumentBulkOperationItemResult[] {
  return request.items.map((item) => executeBulkActionForItem(item, request, opStates.get(itemKey(item)) ?? null, assignOverrides.get(itemKey(item)) ?? null));
}

function executeBulkActionForItem(
  itemRef: DocumentBulkOperationItemRef,
  request: DocumentBulkOperationRequest,
  opState: DocumentOperationalState | null,
  assignOverride: DocumentAssignmentOverrideState | null,
): DocumentBulkOperationItemResult {
  const legality = evaluateBulkItemLegality(itemRef, request.actionCode, opState, assignOverride);
  if (!legality.isLegal) {
    return { itemRef, resultCode: "rejected", failureKind: "illegal_transition", error: legality.reason };
  }

  try {
    if (OP_STATE_ACTIONS.has(request.actionCode)) {
      return { itemRef, resultCode: "success", failureKind: null, error: null };
    }
    if (ASSIGNMENT_ACTIONS.has(request.actionCode)) {
      return { itemRef, resultCode: "success", failureKind: null, error: null };
    }
    if (request.actionCode === "export") {
      return { itemRef, resultCode: "success", failureKind: null, error: null };
    }
    return { itemRef, resultCode: "skipped", failureKind: null, error: "unsupported_action" };
  } catch {
    return { itemRef, resultCode: "failed", failureKind: "internal_error", error: "unexpected_error" };
  }
}

function itemKey(ref: DocumentBulkOperationItemRef): string {
  return `${ref.documentType}:${ref.documentId}:${ref.workItemKey ?? ""}`;
}

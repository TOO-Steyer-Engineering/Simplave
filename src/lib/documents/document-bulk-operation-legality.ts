/**
 * P42t: Legality evaluation for bulk operations. Reuses P42o and P42r legality rules.
 */

import type { DocumentBulkOperationRequest, DocumentBulkOperationItemRef, DocumentBulkOperationItemLegality, BulkOperationActionCode, BulkOperationLegalityCode } from "./document-bulk-operation-types";
import type { DocumentOperationalState } from "./document-operational-state-types";
import type { DocumentAssignmentOverrideState } from "./document-assignment-mutation-types";
import { isTransitionLegal } from "./document-operational-state";
import { resolveAssignmentOverrideLegality } from "./document-assignment-overrides";

const OP_STATE_ACTIONS = new Set(["acknowledge", "snooze", "dismiss", "resolve_manually", "reopen"]);
const ASSIGNMENT_ACTIONS = new Set(["assign", "reassign", "handoff", "clear_override"]);

export function evaluateBulkOperationLegality(
  request: DocumentBulkOperationRequest,
  opStates: Map<string, DocumentOperationalState | null>,
  assignOverrides: Map<string, DocumentAssignmentOverrideState | null>,
): DocumentBulkOperationItemLegality[] {
  return request.items.map((item) => evaluateBulkItemLegality(item, request.actionCode, opStates.get(itemKey(item)) ?? null, assignOverrides.get(itemKey(item)) ?? null));
}

export function evaluateBulkItemLegality(
  itemRef: DocumentBulkOperationItemRef,
  actionCode: BulkOperationActionCode,
  opState: DocumentOperationalState | null,
  assignOverride: DocumentAssignmentOverrideState | null,
): DocumentBulkOperationItemLegality {
  if (actionCode === "export") {
    return { itemRef, legalityCode: "legal", reason: null, isLegal: true };
  }

  if (OP_STATE_ACTIONS.has(actionCode)) {
    const currentAckState = opState?.ackState ?? "none";
    const legal = isTransitionLegal(currentAckState, actionCode);
    return {
      itemRef,
      legalityCode: legal ? "legal" : "illegal_state",
      reason: legal ? null : `cannot_${actionCode}_from_${currentAckState}`,
      isLegal: legal,
    };
  }

  if (ASSIGNMENT_ACTIONS.has(actionCode)) {
    if ((actionCode === "assign" || actionCode === "reassign" || actionCode === "handoff") && !itemRef.workItemKey) {
      // Allow but note: no specific work item key
    }
    const legal = resolveAssignmentOverrideLegality(assignOverride, actionCode);
    return {
      itemRef,
      legalityCode: legal ? "legal" : "illegal_action",
      reason: legal ? null : `cannot_${actionCode}_in_current_override_mode`,
      isLegal: legal,
    };
  }

  return { itemRef, legalityCode: "illegal_action", reason: "unknown_action", isLegal: false };
}

export function summarizeBulkLegality(results: DocumentBulkOperationItemLegality[]): { totalLegal: number; totalIllegal: number; allLegal: boolean; allIllegal: boolean } {
  const totalLegal = results.filter((r) => r.isLegal).length;
  const totalIllegal = results.length - totalLegal;
  return { totalLegal, totalIllegal, allLegal: totalIllegal === 0, allIllegal: totalLegal === 0 };
}

export function groupBulkIllegalReasons(results: DocumentBulkOperationItemLegality[]): Record<string, number> {
  const groups: Record<string, number> = {};
  for (const r of results) {
    if (!r.isLegal && r.reason) {
      groups[r.reason] = (groups[r.reason] ?? 0) + 1;
    }
  }
  return groups;
}

function itemKey(ref: DocumentBulkOperationItemRef): string {
  return `${ref.documentType}:${ref.documentId}:${ref.workItemKey ?? ""}`;
}

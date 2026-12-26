/**
 * D31: Document Execution Flow
 * Central decision layer for Save, Preview, Print and Send actions.
 * Offer and Invoice use the same flow.
 * Client-safe: no server imports.
 */

import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";
import { isSnapshotRequiredForDocumentStatus } from "./document-lifecycle";

export type DocumentAction = "save" | "preview" | "print" | "send";

export type DocumentExecutionDecision = {
  action: DocumentAction;
  allowed: boolean;
  blocked: boolean;
  blockerReasons: string[];
  warnings: string[];
  createsSnapshot: boolean;
  requiresRevision: boolean;
  handsOffToMail: boolean;
};

export type DocumentExecutionInput = {
  documentType: DocumentChainType;
  lifecycleStage: DocumentLifecycleStage;
  snapshotPresent: boolean;
  hasTemplate: boolean;
  hasRecipient: boolean;
  mailModeEnabled: boolean;
};

const EDITABLE_STAGES = new Set<DocumentLifecycleStage>(["draft"]);
const PRINTABLE_STAGES = new Set<DocumentLifecycleStage>(["sent", "finalized", "paid", "accepted"]);
const SENDABLE_FROM_STAGES = new Set<DocumentLifecycleStage>(["draft"]);

export function getDocumentExecutionDecision(
  input: DocumentExecutionInput,
  action: DocumentAction
): DocumentExecutionDecision {
  const { lifecycleStage, snapshotPresent, hasTemplate, hasRecipient, mailModeEnabled } = input;
  const blockerReasons: string[] = [];
  const warnings: string[] = [];
  let createsSnapshot = false;
  let requiresRevision = false;
  let handsOffToMail = false;

  switch (action) {
    case "save": {
      if (!EDITABLE_STAGES.has(lifecycleStage)) {
        blockerReasons.push("company.executionFlow.blockers.editLocked");
        if (isSnapshotRequiredForDocumentStatus(lifecycleStage)) {
          requiresRevision = true;
        }
      }
      break;
    }
    case "preview": {
      if (!hasTemplate) {
        warnings.push("company.executionFlow.warnings.noTemplate");
      }
      break;
    }
    case "print": {
      if (!PRINTABLE_STAGES.has(lifecycleStage)) {
        blockerReasons.push("company.executionFlow.blockers.notPrintable");
      }
      if (PRINTABLE_STAGES.has(lifecycleStage) && !snapshotPresent) {
        warnings.push("company.executionFlow.warnings.noSnapshot");
      }
      break;
    }
    case "send": {
      if (!SENDABLE_FROM_STAGES.has(lifecycleStage)) {
        blockerReasons.push("company.executionFlow.blockers.notSendable");
      } else {
        createsSnapshot = true;
        handsOffToMail = true;
      }
      if (!hasRecipient) {
        blockerReasons.push("company.executionFlow.blockers.noRecipient");
      }
      if (!mailModeEnabled) {
        warnings.push("company.executionFlow.warnings.mailDisabled");
      }
      break;
    }
  }

  const blocked = blockerReasons.length > 0;
  return {
    action,
    allowed: !blocked,
    blocked,
    blockerReasons,
    warnings,
    createsSnapshot,
    requiresRevision,
    handsOffToMail,
  };
}

export function getAllDocumentExecutionDecisions(
  input: DocumentExecutionInput
): Record<DocumentAction, DocumentExecutionDecision> {
  return {
    save: getDocumentExecutionDecision(input, "save"),
    preview: getDocumentExecutionDecision(input, "preview"),
    print: getDocumentExecutionDecision(input, "print"),
    send: getDocumentExecutionDecision(input, "send"),
  };
}

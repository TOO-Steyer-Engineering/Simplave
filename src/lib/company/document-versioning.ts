/**
 * D20: Document Versioning & Revisions
 * Centralized versioning logic for quotes, invoices, and credit notes.
 * Prevents silent overwrites of finalized documents.
 */

import type { DocumentChainType, DocumentLifecycleStage } from "./document-lifecycle";

export type DocumentRevisionState = {
  documentType: DocumentChainType;
  lifecycleStage: DocumentLifecycleStage;
  revisionNumber: number;
  parentDocumentId: string | null;
  isCurrentRevision: boolean;
};

export type DocumentRevisionContext = {
  documentId: string;
  documentType: DocumentChainType;
  currentStage: DocumentLifecycleStage;
  currentRevisionNumber: number;
  parentDocumentId: string | null;
};

export type DocumentRevisionAction =
  | "edit_in_place"
  | "new_revision_required"
  | "no_edit_allowed";

export type DocumentVersioningDecision = {
  action: DocumentRevisionAction;
  reason: string;
  canEditInPlace: boolean;
  requiresNewRevision: boolean;
};

const DRAFT_STAGES = new Set<DocumentLifecycleStage>(["draft"]);

const LOCKED_STAGES = new Set<DocumentLifecycleStage>([
  "sent", "finalized", "paid", "void", "accepted", "rejected",
]);

const MATERIAL_REVISION_STAGES = new Set<DocumentLifecycleStage>([
  "sent", "finalized", "paid", "accepted",
]);

const TERMINAL_STAGES = new Set<DocumentLifecycleStage>(["void", "rejected"]);

export function canEditDocumentInPlace(
  documentType: DocumentChainType,
  lifecycleStage: DocumentLifecycleStage
): boolean {
  return DRAFT_STAGES.has(lifecycleStage);
}

export function requiresNewDocumentRevision(
  documentType: DocumentChainType,
  lifecycleStage: DocumentLifecycleStage
): boolean {
  return MATERIAL_REVISION_STAGES.has(lifecycleStage);
}

export function getDocumentVersioningDecision(
  context: DocumentRevisionContext
): DocumentVersioningDecision {
  const { documentType, currentStage } = context;

  if (DRAFT_STAGES.has(currentStage)) {
    return {
      action: "edit_in_place",
      reason: "company.versioning.reasons.draftEditable",
      canEditInPlace: true,
      requiresNewRevision: false,
    };
  }

  if (TERMINAL_STAGES.has(currentStage)) {
    return {
      action: "no_edit_allowed",
      reason: "company.versioning.reasons.terminalState",
      canEditInPlace: false,
      requiresNewRevision: false,
    };
  }

  if (LOCKED_STAGES.has(currentStage)) {
    return {
      action: "new_revision_required",
      reason: "company.versioning.reasons.lockedRequiresRevision",
      canEditInPlace: false,
      requiresNewRevision: true,
    };
  }

  return {
    action: "edit_in_place",
    reason: "company.versioning.reasons.draftEditable",
    canEditInPlace: true,
    requiresNewRevision: false,
  };
}

export function buildNextDocumentRevisionContext(
  current: DocumentRevisionContext
): {
  nextRevisionNumber: number;
  parentDocumentId: string;
  isCurrentRevision: boolean;
} {
  return {
    nextRevisionNumber: current.currentRevisionNumber + 1,
    parentDocumentId: current.documentId,
    isCurrentRevision: true,
  };
}

export function summarizeDocumentRevisionState(
  state: DocumentRevisionState
): string {
  const parts: string[] = [];

  parts.push(`Rev. ${state.revisionNumber}`);

  if (state.parentDocumentId) {
    parts.push(`parent: ${state.parentDocumentId.slice(0, 8)}…`);
  }

  if (!state.isCurrentRevision) {
    parts.push("(superseded)");
  }

  return parts.join(" | ");
}

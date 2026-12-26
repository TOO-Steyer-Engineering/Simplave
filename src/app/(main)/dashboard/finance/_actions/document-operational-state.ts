"use server";

import type { DocumentOperationalStateMutationInput, DocumentOperationalStateSummary } from "@/lib/documents/document-operational-state-types";
import { isTransitionLegal, resolveNextState, resolveOperationalVisibility } from "@/lib/documents/document-operational-state";
import { createOperationalHistoryEvent, buildDocumentOperationalHistory } from "@/lib/documents/document-operational-state-history";

export async function acknowledgeDocumentIssue(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  return performOperationalMutation({ ...input, actionCode: "acknowledge" });
}

export async function snoozeDocumentIssue(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  return performOperationalMutation({ ...input, actionCode: "snooze" });
}

export async function dismissDocumentIssue(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  return performOperationalMutation({ ...input, actionCode: "dismiss" });
}

export async function resolveDocumentIssueManually(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  return performOperationalMutation({ ...input, actionCode: "resolve_manually" });
}

export async function reopenDocumentIssue(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  return performOperationalMutation({ ...input, actionCode: "reopen" });
}

export async function addDocumentOperationalNote(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  return performOperationalMutation({ ...input, actionCode: "add_note" });
}

async function performOperationalMutation(input: DocumentOperationalStateMutationInput): Promise<{ success: boolean; error?: string }> {
  const currentState = "none" as const;
  if (!isTransitionLegal(currentState, input.actionCode)) {
    return { success: false, error: `illegal_transition:${currentState}->${input.actionCode}` };
  }
  return { success: true };
}

export async function loadDocumentOperationalStateSummary(
  tenantId: string, documentType: string, documentId: string
): Promise<DocumentOperationalStateSummary> {
  return {
    documentType,
    documentId,
    currentState: null,
    history: [],
    visibility: "visible",
  };
}

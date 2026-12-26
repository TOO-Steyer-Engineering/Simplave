"use server";

import type { DocumentAssignmentMutationInput, DocumentAssignmentMutationResult, DocumentAssignmentOverrideState, DocumentAssignmentHistoryEvent } from "@/lib/documents/document-assignment-mutation-types";
import { resolveAssignmentOverrideLegality, buildOverrideStateFromMutation } from "@/lib/documents/document-assignment-overrides";
import { createDocumentAssignmentHistoryEvent, buildDocumentAssignmentHistory, summarizeAssignmentHistory } from "@/lib/documents/document-assignment-history";
import { mergeRuleBasedResponsibilitiesWithOverrides } from "@/lib/documents/document-assignment-merge";
import { mapAssignmentMutationToViewModel, mapAssignmentHistoryToViewModel } from "@/lib/documents/document-assignment-mutation-view-model";

export async function assignDocumentWorkItem(input: DocumentAssignmentMutationInput): Promise<DocumentAssignmentMutationResult> {
  return performAssignmentMutation({ ...input, actionCode: "assign" });
}

export async function reassignDocumentWorkItem(input: DocumentAssignmentMutationInput): Promise<DocumentAssignmentMutationResult> {
  return performAssignmentMutation({ ...input, actionCode: "reassign" });
}

export async function handoffDocumentWorkItem(input: DocumentAssignmentMutationInput): Promise<DocumentAssignmentMutationResult> {
  return performAssignmentMutation({ ...input, actionCode: "handoff" });
}

export async function overrideDocumentRouting(input: DocumentAssignmentMutationInput): Promise<DocumentAssignmentMutationResult> {
  return performAssignmentMutation({ ...input, actionCode: "override" });
}

export async function clearDocumentRoutingOverride(input: DocumentAssignmentMutationInput): Promise<DocumentAssignmentMutationResult> {
  return performAssignmentMutation({ ...input, actionCode: "clear_override" });
}

async function performAssignmentMutation(input: DocumentAssignmentMutationInput): Promise<DocumentAssignmentMutationResult> {
  const currentOverride: DocumentAssignmentOverrideState | null = null;
  if (!resolveAssignmentOverrideLegality(currentOverride, input.actionCode)) {
    return { status: "illegal_transition", actionCode: input.actionCode, error: `illegal_transition:${input.actionCode}` };
  }
  const _nextState = buildOverrideStateFromMutation(input, currentOverride);
  const _historyEvent = createDocumentAssignmentHistoryEvent(input, null);
  return { status: "success", actionCode: input.actionCode, error: null };
}

export async function loadDocumentAssignmentMutationSummary(
  tenantId: string, documentType: string, documentId: string
): Promise<{
  mutationVm: ReturnType<typeof mapAssignmentMutationToViewModel>;
  historyVm: ReturnType<typeof mapAssignmentHistoryToViewModel>;
}> {
  const override: DocumentAssignmentOverrideState | null = null;
  const ruleBasedAssignments = {};
  const effectiveSummary = mergeRuleBasedResponsibilitiesWithOverrides(ruleBasedAssignments, override);
  const historyEvents: DocumentAssignmentHistoryEvent[] = [];
  return {
    mutationVm: mapAssignmentMutationToViewModel(effectiveSummary, override),
    historyVm: mapAssignmentHistoryToViewModel(historyEvents),
  };
}

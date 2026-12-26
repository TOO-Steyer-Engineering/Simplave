"use server";

import type { OperationPlaybook, PlaybookExecution, PlaybookExecutionStep, PlaybookEligibilityContext, PlaybookProgressSummary, PlaybookMutationInput } from "@/lib/documents/document-playbook-types";
import { resolveEligiblePlaybooks, computePlaybookProgress, canStartStep, canCompleteStep, canSkipStep, isExecutionFinishable, getNextActionableStep } from "@/lib/documents/document-playbook-engine";
import { mapPlaybookToLibraryViewModel, mapPlaybookExecutionToViewModel } from "@/lib/documents/document-playbook-view-model";

export async function createPlaybook(input: PlaybookMutationInput & { code: string; title: string; description?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function updatePlaybook(input: PlaybookMutationInput & { playbookId: string; title?: string; description?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function archivePlaybook(input: PlaybookMutationInput & { playbookId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function launchPlaybookExecution(input: PlaybookMutationInput & {
  playbookId: string; documentType: string; documentId: string; workItemKey: string | null; launchedFrom: "single" | "bulk";
}): Promise<{ success: boolean; executionId?: string; error?: string }> {
  return { success: true, executionId: "exec-placeholder" };
}

export async function startPlaybookStep(input: PlaybookMutationInput & { executionId: string; stepId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function completePlaybookStep(input: PlaybookMutationInput & { executionId: string; stepId: string; evidenceText?: string; evidenceAttachmentId?: string; notes?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function skipPlaybookStep(input: PlaybookMutationInput & { executionId: string; stepId: string; reason?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function cancelPlaybookExecution(input: PlaybookMutationInput & { executionId: string; reason?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function finishPlaybookExecution(input: PlaybookMutationInput & { executionId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function loadPlaybookLibrary(tenantId: string): Promise<ReturnType<typeof mapPlaybookToLibraryViewModel>[]> {
  return [];
}

export async function loadPlaybookExecutionSummary(tenantId: string, documentType: string, documentId: string): Promise<{
  executions: ReturnType<typeof mapPlaybookExecutionToViewModel>[];
  eligiblePlaybooks: ReturnType<typeof mapPlaybookToLibraryViewModel>[];
}> {
  return { executions: [], eligiblePlaybooks: [] };
}

"use server";

import type { GovernancePolicy, ApprovalRequest, OperationException, OperationOverride } from "@/lib/documents/document-governance-types";
import { mapRequestToQueueItemViewModel, mapExceptionToCardViewModel, mapOverrideToHistoryViewModel, mapToGovernanceSummaryViewModel } from "@/lib/documents/document-governance-view-model";

export async function createGovernancePolicy(input: { tenantId: string; code: string; name: string; governedActionType: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function updateGovernancePolicy(input: { policyId: string; name?: string; status?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function archiveGovernancePolicy(input: { policyId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function requestOperationApproval(input: { tenantId: string; policyId: string; documentType: string; documentId: string; requestSource: string; requestedActionType: string; actorId: string; actorLabel: string }): Promise<{ success: boolean; requestId?: string; error?: string }> {
  return { success: true, requestId: "req-placeholder" };
}

export async function approveOperationRequest(input: { requestId: string; actorId: string; actorLabel: string; note?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function rejectOperationRequest(input: { requestId: string; actorId: string; actorLabel: string; note?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function expireOperationRequest(input: { requestId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function openOperationException(input: { tenantId: string; documentType: string; documentId: string; exceptionType: string; reason: string; actorId: string; expiresAt?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function resolveOperationException(input: { exceptionId: string; actorId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function applyOperationOverride(input: { tenantId: string; documentType: string; documentId: string; governedActionType: string; overrideReason: string; actorId: string; actorLabel: string; approvedRequestId?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function loadGovernanceSummary(tenantId: string, documentType: string, documentId: string): Promise<ReturnType<typeof mapToGovernanceSummaryViewModel>> {
  const requests: ApprovalRequest[] = [];
  const exceptions: OperationException[] = [];
  const overrides: OperationOverride[] = [];
  return mapToGovernanceSummaryViewModel(requests, exceptions, overrides);
}

export async function loadApprovalQueue(tenantId: string): Promise<ReturnType<typeof mapRequestToQueueItemViewModel>[]> {
  return [];
}

export async function loadApprovalDetail(requestId: string): Promise<{ request: ReturnType<typeof mapRequestToQueueItemViewModel>; policyName: string; decisions: Array<{ decision: string; decidedByLabel: string | null; decidedAt: string; note: string | null }> } | null> {
  return null;
}

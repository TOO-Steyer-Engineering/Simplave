"use server";

import type { OrchestrationPolicy, OrchestrationEvaluationContext, OrchestrationActionPlan, OrchestrationRun, OrchestrationRunAction } from "@/lib/documents/document-orchestration-types";
import { evaluateOrchestrationPolicies, filterDuplicateOrchestrationRuns, computeOrchestrationRunSummary } from "@/lib/documents/document-orchestration-engine";
import { mapPolicyToListViewModel, mapRunToDetailViewModel, mapSummaryToBadgeViewModel } from "@/lib/documents/document-orchestration-view-model";
import { evaluateBulkOrchestrationEligibility, executeBulkOrchestrationApply } from "@/lib/documents/document-orchestration-bulk";

export async function createOrchestrationPolicy(input: { tenantId: string; code: string; name: string; description?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function updateOrchestrationPolicy(input: { policyId: string; name?: string; description?: string; status?: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function archiveOrchestrationPolicy(input: { policyId: string }): Promise<{ success: boolean; error?: string }> {
  return { success: true };
}

export async function evaluateOperationOrchestration(ctx: OrchestrationEvaluationContext, policies: OrchestrationPolicy[], existingRuns: OrchestrationRun[]): Promise<OrchestrationActionPlan[]> {
  const plans = evaluateOrchestrationPolicies(policies, ctx);
  return filterDuplicateOrchestrationRuns(plans, existingRuns, ctx.documentType, ctx.documentId);
}

export async function applyOperationOrchestration(
  ctx: OrchestrationEvaluationContext,
  plan: OrchestrationActionPlan,
  actorId: string,
): Promise<{ success: boolean; runId?: string; error?: string }> {
  return { success: true, runId: "run-placeholder" };
}

export async function applyOperationOrchestrationBulk(
  policies: OrchestrationPolicy[],
  items: Array<{ documentType: string; documentId: string; workItemKey: string | null }>,
  contexts: Map<string, OrchestrationEvaluationContext>,
  existingRuns: OrchestrationRun[],
): Promise<{ results: Array<{ itemRef: { documentType: string; documentId: string; workItemKey: string | null }; resultCode: string; error: string | null }> }> {
  const itemRefs = items.map((i) => ({ documentType: i.documentType, documentId: i.documentId, workItemKey: i.workItemKey }));
  const eligibilities = evaluateBulkOrchestrationEligibility(policies, itemRefs, contexts, existingRuns);
  const results = executeBulkOrchestrationApply(eligibilities);
  return { results: results.map((r) => ({ itemRef: r.itemRef, resultCode: r.resultCode, error: r.error })) };
}

export async function loadOrchestrationPolicies(tenantId: string): Promise<ReturnType<typeof mapPolicyToListViewModel>[]> {
  return [];
}

export async function loadOrchestrationRunSummary(tenantId: string, documentType: string, documentId: string): Promise<{
  summary: ReturnType<typeof computeOrchestrationRunSummary>;
  badge: ReturnType<typeof mapSummaryToBadgeViewModel>;
}> {
  const runs: OrchestrationRun[] = [];
  const summary = computeOrchestrationRunSummary(runs);
  return { summary, badge: mapSummaryToBadgeViewModel(summary) };
}

export async function loadOrchestrationRunDetail(runId: string): Promise<ReturnType<typeof mapRunToDetailViewModel> | null> {
  return null;
}

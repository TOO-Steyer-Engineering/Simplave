/**
 * P42x: Renderer-neutral view models for orchestration policy management, run detail, action rows, badge.
 */

import type { OrchestrationPolicy, OrchestrationRun, OrchestrationRunAction, OrchestrationActionPlan, OrchestrationRunSummary } from "./document-orchestration-types";
import { computeOrchestrationBadge } from "./document-orchestration-engine";

export type OrchestrationPolicyListItemViewModel = {
  id: string;
  code: string;
  name: string;
  status: string;
  triggerSource: string;
  priority: number;
  actionCount: number;
  autoApply: boolean;
};

export type OrchestrationRunDetailViewModel = {
  runId: string;
  policyCode: string;
  policyName: string;
  runStatus: string;
  launchedFrom: string;
  triggerKey: string;
  blockedReason: string | null;
  appliedActions: string[];
  createdAt: string;
  actions: OrchestrationRunActionRowViewModel[];
};

export type OrchestrationRunActionRowViewModel = {
  id: string;
  actionType: string;
  actionStatus: string;
  targetReference: string | null;
  executionNote: string | null;
  executedAt: string | null;
};

export type OrchestrationBadgeViewModel = {
  label: string;
  severity: string;
};

export function mapPolicyToListViewModel(policy: OrchestrationPolicy): OrchestrationPolicyListItemViewModel {
  return {
    id: policy.id,
    code: policy.code,
    name: policy.name,
    status: policy.status,
    triggerSource: policy.triggerSource,
    priority: policy.priority,
    actionCount: policy.actions.filter((a) => a.enabled).length,
    autoApply: policy.autoApply,
  };
}

export function mapRunToDetailViewModel(run: OrchestrationRun, policyName: string, runActions: OrchestrationRunAction[]): OrchestrationRunDetailViewModel {
  const sortedActions = [...runActions].sort((a, b) => a.id.localeCompare(b.id));
  return {
    runId: run.id,
    policyCode: run.policyId,
    policyName,
    runStatus: run.runStatus,
    launchedFrom: run.launchedFrom,
    triggerKey: run.triggerKey,
    blockedReason: run.blockedReason,
    appliedActions: run.appliedActions,
    createdAt: run.createdAt,
    actions: sortedActions.map((a) => ({
      id: a.id,
      actionType: a.actionType,
      actionStatus: a.actionStatus,
      targetReference: a.targetReference,
      executionNote: a.executionNote,
      executedAt: a.executedAt,
    })),
  };
}

export function mapActionPlanToPreviewViewModel(plan: OrchestrationActionPlan): { policyCode: string; actionCount: number; blockedReason: string | null } {
  return { policyCode: plan.policyCode, actionCount: plan.actions.length, blockedReason: plan.blockedReason };
}

export function mapSummaryToBadgeViewModel(summary: OrchestrationRunSummary): OrchestrationBadgeViewModel {
  const badge = computeOrchestrationBadge(summary);
  return { label: badge.label, severity: badge.severity };
}

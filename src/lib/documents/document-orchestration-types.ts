/**
 * P42x: Type contract for policy orchestration, cross-system automation rules, and deterministic action dispatch.
 */

export type OrchestrationPolicyStatus = "draft" | "active" | "archived";
export type OrchestrationTriggerSource = "sla_breach" | "sla_risk" | "compliance" | "escalation" | "playbook" | "manual" | "bulk" | "system";
export type OrchestrationActionType = "launch_playbook" | "create_escalation" | "notify_assignee" | "notify_role" | "assign_owner" | "add_timeline_note" | "request_review_session_flag" | "analytics_marker" | "no_op";
export type OrchestrationRunStatus = "matched" | "applied" | "skipped" | "blocked" | "error";
export type OrchestrationActionStatus = "pending" | "applied" | "skipped" | "blocked" | "error";
export type OrchestrationLaunchSource = "single" | "bulk" | "system";
export type BlockingStrategy = "fail_fast" | "continue_on_error";
export type IdempotencyMode = "per_run" | "per_period" | "per_trigger_key";

export type OrchestrationPolicy = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  description: string | null;
  status: OrchestrationPolicyStatus;
  priority: number;
  triggerSource: OrchestrationTriggerSource;
  filters: Record<string, unknown>;
  autoApply: boolean;
  cooldownMinutes: number | null;
  actions: OrchestrationPolicyAction[];
};

export type OrchestrationPolicyAction = {
  id: string;
  policyId: string;
  actionOrder: number;
  actionType: OrchestrationActionType;
  targetScope: string | null;
  payload: Record<string, unknown>;
  blockingStrategy: BlockingStrategy;
  idempotencyMode: IdempotencyMode;
  enabled: boolean;
};

export type OrchestrationEvaluationContext = {
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  slaState: string | null;
  complianceRisk: string | null;
  severity: string | null;
  hasOpenEscalation: boolean;
  escalationLevel: number;
  hasActivePlaybook: boolean;
  triggerSource: OrchestrationTriggerSource;
};

export type OrchestrationRun = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  policyId: string;
  runStatus: OrchestrationRunStatus;
  launchedFrom: OrchestrationLaunchSource;
  triggerKey: string;
  blockedReason: string | null;
  appliedActions: string[];
  createdAt: string;
};

export type OrchestrationRunAction = {
  id: string;
  runId: string;
  actionType: OrchestrationActionType;
  actionStatus: OrchestrationActionStatus;
  targetReference: string | null;
  executionNote: string | null;
  executedAt: string | null;
};

export type OrchestrationActionPlan = {
  policyId: string;
  policyCode: string;
  priority: number;
  actions: Array<{ actionType: OrchestrationActionType; payload: Record<string, unknown>; targetScope: string | null }>;
  blockedReason: string | null;
};

export type OrchestrationRunSummary = {
  totalRuns: number;
  matchedCount: number;
  appliedCount: number;
  skippedCount: number;
  blockedCount: number;
  errorCount: number;
  lastRunAt: string | null;
};

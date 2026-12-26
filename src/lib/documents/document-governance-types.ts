/**
 * P42y: Type contract for ops governance, approval gates, exception handling, and controlled overrides.
 */

export type GovernedActionType =
  | "playbook_skip_step"
  | "playbook_finish_execution"
  | "escalation_dismiss"
  | "escalation_resolve_critical"
  | "major_incident_close"
  | "orchestration_apply_auto"
  | "review_close_with_open_actions"
  | "manual_override_assignment"
  | "breach_acknowledgement_without_owner";

export type ApprovalRequestStatus = "open" | "approved" | "rejected" | "expired" | "cancelled";
export type ApprovalDecision = "approve" | "reject";
export type ApprovalMode = "none" | "single" | "multi";
export type RequestSource = "manual" | "orchestration" | "playbook" | "escalation" | "major_incident" | "review" | "other";
export type ExceptionStatus = "open" | "resolved" | "expired";

export type GovernancePolicy = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: string;
  governedActionType: GovernedActionType;
  documentTypeFilter: string | null;
  complianceRiskFilter: string | null;
  severityFilter: string | null;
  stageFilter: string | null;
  statusFilter: string | null;
  levelFilter: number | null;
  approvalMode: ApprovalMode;
  minApprovals: number;
  overrideAllowed: boolean;
  exceptionAllowed: boolean;
  autoExpireHours: number | null;
};

export type ApprovalRequest = {
  id: string;
  tenantId: string;
  policyId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  requestSource: RequestSource;
  requestedActionType: string;
  requestStatus: ApprovalRequestStatus;
  payload: Record<string, unknown>;
  requestedBy: string | null;
  requestedByLabel: string | null;
  dueAt: string | null;
  createdAt: string;
};

export type ApprovalDecisionRecord = {
  id: string;
  requestId: string;
  decision: ApprovalDecision;
  decidedBy: string | null;
  decidedByLabel: string | null;
  decidedAt: string;
  note: string | null;
};

export type OperationException = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  exceptionType: string;
  status: ExceptionStatus;
  reason: string;
  riskNote: string | null;
  openedBy: string | null;
  resolvedBy: string | null;
  resolvedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type OperationOverride = {
  id: string;
  tenantId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  governedActionType: string;
  overrideReason: string;
  approvedRequestId: string | null;
  executedBy: string | null;
  executedByLabel: string | null;
  executedAt: string;
};

export type GovernanceEvaluationContext = {
  tenantId: string;
  documentType: string;
  documentId: string;
  actionType: GovernedActionType;
  severity: string | null;
  complianceRisk: string | null;
  stage: string | null;
  status: string | null;
  escalationLevel: number;
};

export type GovernanceEvaluationResult = "allowed" | "requires_approval" | "blocked" | "override_allowed";

/**
 * P42y: Pure governance engine – evaluates whether an action is allowed, requires approval, blocked, or override-allowed.
 */

import type { GovernancePolicy, GovernanceEvaluationContext, GovernanceEvaluationResult, ApprovalRequest, OperationException } from "./document-governance-types";

export function evaluateGovernanceRequirement(
  policies: GovernancePolicy[],
  ctx: GovernanceEvaluationContext,
): { result: GovernanceEvaluationResult; policy: GovernancePolicy | null; reason: string | null } {
  const matching = policies.filter((p) => p.status === "active" && p.governedActionType === ctx.actionType && matchesFilters(p, ctx));
  if (matching.length === 0) return { result: "allowed", policy: null, reason: null };

  const policy = matching[0];
  if (policy.approvalMode === "none") return { result: "allowed", policy: null, reason: null };
  return { result: "requires_approval", policy, reason: `policy_${policy.code}_requires_approval` };
}

function matchesFilters(policy: GovernancePolicy, ctx: GovernanceEvaluationContext): boolean {
  if (policy.documentTypeFilter && policy.documentTypeFilter !== ctx.documentType) return false;
  if (policy.severityFilter && policy.severityFilter !== ctx.severity) return false;
  if (policy.complianceRiskFilter && policy.complianceRiskFilter !== ctx.complianceRisk) return false;
  if (policy.stageFilter && policy.stageFilter !== ctx.stage) return false;
  if (policy.statusFilter && policy.statusFilter !== ctx.status) return false;
  if (policy.levelFilter != null && policy.levelFilter !== ctx.escalationLevel) return false;
  return true;
}

export function canExecuteGovernedAction(
  evalResult: GovernanceEvaluationResult,
  hasApprovedRequest: boolean,
  hasActiveException: boolean,
  hasOverride: boolean,
  policy: GovernancePolicy | null,
): { canExecute: boolean; reason: string | null } {
  if (evalResult === "allowed") return { canExecute: true, reason: null };
  if (evalResult === "blocked") return { canExecute: false, reason: "governance_blocked" };
  if (hasOverride) return { canExecute: true, reason: "override_applied" };
  if (hasActiveException && policy?.exceptionAllowed) return { canExecute: true, reason: "exception_active" };
  if (hasApprovedRequest) return { canExecute: true, reason: "approval_granted" };
  return { canExecute: false, reason: "requires_approval" };
}

export function computeApprovalState(requests: ApprovalRequest[]): { openCount: number; approvedCount: number; rejectedCount: number; expiredCount: number } {
  const open = requests.filter((r) => r.requestStatus === "open").length;
  const approved = requests.filter((r) => r.requestStatus === "approved").length;
  const rejected = requests.filter((r) => r.requestStatus === "rejected").length;
  const expired = requests.filter((r) => r.requestStatus === "expired").length;
  return { openCount: open, approvedCount: approved, rejectedCount: rejected, expiredCount: expired };
}

export function isApprovalSatisfied(requests: ApprovalRequest[], minApprovals: number): boolean {
  const approved = requests.filter((r) => r.requestStatus === "approved");
  return approved.length >= minApprovals;
}

export function isExceptionActive(exception: OperationException | null): boolean {
  if (!exception) return false;
  if (exception.status !== "open") return false;
  if (exception.expiresAt && new Date(exception.expiresAt) < new Date()) return false;
  return true;
}

export function computeGovernanceBadge(
  openApprovals: number,
  activeExceptions: number,
  overrideCount: number,
): { label: string; severity: "info" | "warn" | "ok" | "error" } {
  if (openApprovals > 0) return { label: "pending_approval", severity: "warn" };
  if (activeExceptions > 0) return { label: "exception_active", severity: "info" };
  if (overrideCount > 0) return { label: "override_applied", severity: "info" };
  return { label: "governance_ok", severity: "ok" };
}

/**
 * P42y: Bridge that existing subsystem actions can call before committing sensitive transitions.
 */

import type { GovernanceEvaluationContext, GovernanceEvaluationResult, GovernedActionType } from "./document-governance-types";
import { evaluateGovernanceRequirement, canExecuteGovernedAction, isExceptionActive } from "./document-governance-engine";
import type { GovernancePolicy } from "./document-governance-types";
import type { ApprovalRequest } from "./document-governance-types";
import type { OperationException } from "./document-governance-types";
import type { OperationOverride } from "./document-governance-types";

export type GovernanceCheckResult = {
  allowed: boolean;
  requiresApproval: boolean;
  blocked: boolean;
  reason: string | null;
  policyCode: string | null;
};

export function checkGovernanceBeforeAction(
  ctx: GovernanceEvaluationContext,
  policies: GovernancePolicy[],
  openRequests: ApprovalRequest[],
  exceptions: OperationException[],
  overrides: OperationOverride[],
): GovernanceCheckResult {
  const { result, policy, reason } = evaluateGovernanceRequirement(policies, ctx);

  const hasApprovedRequest = openRequests.some(
    (r) => r.requestStatus === "approved" && r.documentType === ctx.documentType && r.documentId === ctx.documentId && r.requestedActionType === ctx.actionType
  );
  const hasActiveException = exceptions.some(
    (e) => isExceptionActive(e) && e.documentType === ctx.documentType && e.documentId === ctx.documentId
  );
  const hasOverride = overrides.some((o) => o.documentType === ctx.documentType && o.documentId === ctx.documentId && o.governedActionType === ctx.actionType);

  const { canExecute, reason: execReason } = canExecuteGovernedAction(
    result,
    hasApprovedRequest,
    hasActiveException,
    hasOverride,
    policy,
  );

  return {
    allowed: canExecute,
    requiresApproval: result === "requires_approval" && !canExecute,
    blocked: result === "blocked" || (!canExecute && result !== "requires_approval"),
    reason: execReason,
    policyCode: policy?.code ?? null,
  };
}

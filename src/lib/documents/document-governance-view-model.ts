/**
 * P42y: Renderer-neutral view models for approval queue, request detail, exception cards, override history.
 */

import type { ApprovalRequest, OperationException, OperationOverride, GovernancePolicy } from "./document-governance-types";
import { computeApprovalState, computeGovernanceBadge } from "./document-governance-engine";

export type ApprovalQueueItemViewModel = {
  id: string;
  documentType: string;
  documentId: string;
  requestedActionType: string;
  requestSource: string;
  requestedByLabel: string | null;
  dueAt: string | null;
  status: string;
  createdAt: string;
};

export type ApprovalDetailViewModel = {
  request: ApprovalQueueItemViewModel;
  policyName: string;
  decisions: Array<{ decision: string; decidedByLabel: string | null; decidedAt: string; note: string | null }>;
};

export type ExceptionCardViewModel = {
  id: string;
  exceptionType: string;
  status: string;
  reason: string;
  riskNote: string | null;
  expiresAt: string | null;
  createdAt: string;
};

export type OverrideHistoryViewModel = {
  id: string;
  governedActionType: string;
  overrideReason: string;
  executedByLabel: string | null;
  executedAt: string;
};

export type GovernanceSummaryViewModel = {
  openApprovals: number;
  activeExceptions: number;
  overrideCount: number;
  badge: ReturnType<typeof computeGovernanceBadge>;
};

export function mapRequestToQueueItemViewModel(req: ApprovalRequest): ApprovalQueueItemViewModel {
  return {
    id: req.id,
    documentType: req.documentType,
    documentId: req.documentId,
    requestedActionType: req.requestedActionType,
    requestSource: req.requestSource,
    requestedByLabel: req.requestedByLabel,
    dueAt: req.dueAt,
    status: req.requestStatus,
    createdAt: req.createdAt,
  };
}

export function mapExceptionToCardViewModel(exc: OperationException): ExceptionCardViewModel {
  return {
    id: exc.id,
    exceptionType: exc.exceptionType,
    status: exc.status,
    reason: exc.reason,
    riskNote: exc.riskNote,
    expiresAt: exc.expiresAt,
    createdAt: exc.createdAt,
  };
}

export function mapOverrideToHistoryViewModel(ov: OperationOverride): OverrideHistoryViewModel {
  return {
    id: ov.id,
    governedActionType: ov.governedActionType,
    overrideReason: ov.overrideReason,
    executedByLabel: ov.executedByLabel ?? ov.executedBy ?? null,
    executedAt: ov.executedAt,
  };
}

export function mapToGovernanceSummaryViewModel(
  requests: ApprovalRequest[],
  exceptions: OperationException[],
  overrides: OperationOverride[],
): GovernanceSummaryViewModel {
  const state = computeApprovalState(requests);
  const activeExceptions = exceptions.filter((e) => e.status === "open").length;
  const badge = computeGovernanceBadge(state.openCount, activeExceptions, overrides.length);
  return {
    openApprovals: state.openCount,
    activeExceptions,
    overrideCount: overrides.length,
    badge,
  };
}

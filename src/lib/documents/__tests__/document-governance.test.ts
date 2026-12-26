import { describe, it, expect } from "vitest";
import {
  evaluateGovernanceRequirement,
  canExecuteGovernedAction,
  computeApprovalState,
  isApprovalSatisfied,
  isExceptionActive,
  computeGovernanceBadge,
} from "../document-governance-engine";
import { checkGovernanceBeforeAction } from "../document-governance-bridge";
import { mapRequestToQueueItemViewModel, mapExceptionToCardViewModel, mapOverrideToHistoryViewModel, mapToGovernanceSummaryViewModel } from "../document-governance-view-model";
import type { GovernancePolicy, GovernanceEvaluationContext, ApprovalRequest, OperationException, OperationOverride } from "../document-governance-types";


function makePolicy(partial: Partial<GovernancePolicy> = {}): GovernancePolicy {
  return {
    id: "gp1",
    tenantId: "t1",
    code: "critical_esc_approval",
    name: "Critical Escalation Approval",
    status: "active",
    governedActionType: "escalation_dismiss",
    documentTypeFilter: null,
    complianceRiskFilter: null,
    severityFilter: "critical",
    stageFilter: null,
    statusFilter: null,
    levelFilter: null,
    approvalMode: "single",
    minApprovals: 1,
    overrideAllowed: true,
    exceptionAllowed: false,
    autoExpireHours: 24,
    ...partial,
  };
}

function makeCtx(partial: Partial<GovernanceEvaluationContext> = {}): GovernanceEvaluationContext {
  return {
    tenantId: "t1",
    documentType: "receipt",
    documentId: "d1",
    actionType: "escalation_dismiss",
    severity: "critical",
    complianceRisk: null,
    stage: null,
    status: null,
    escalationLevel: 2,
    ...partial,
  };
}

function makeRequest(partial: Partial<ApprovalRequest> = {}): ApprovalRequest {
  return {
    id: "ar1",
    tenantId: "t1",
    policyId: "gp1",
    documentType: "receipt",
    documentId: "d1",
    workItemKey: null,
    requestSource: "manual",
    requestedActionType: "escalation_dismiss",
    requestStatus: "open",
    payload: {},
    requestedBy: "u1",
    requestedByLabel: "Alice",
    dueAt: null,
    createdAt: "2026-01-01T10:00:00Z",
    ...partial,
  };
}

function makeException(partial: Partial<OperationException> = {}): OperationException {
  return {
    id: "ex1",
    tenantId: "t1",
    documentType: "receipt",
    documentId: "d1",
    workItemKey: null,
    exceptionType: "temporary",
    status: "open",
    reason: "Urgent",
    riskNote: null,
    openedBy: "u1",
    resolvedBy: null,
    resolvedAt: null,
    expiresAt: null,
    createdAt: "2026-01-01T10:00:00Z",
    ...partial,
  };
}

function makeOverride(partial: Partial<OperationOverride> = {}): OperationOverride {
  return {
    id: "ov1",
    tenantId: "t1",
    documentType: "receipt",
    documentId: "d1",
    workItemKey: null,
    governedActionType: "escalation_dismiss",
    overrideReason: "Emergency",
    approvedRequestId: null,
    executedBy: "u1",
    executedByLabel: "Bob",
    executedAt: "2026-01-01T11:00:00Z",
    ...partial,
  };
}

describe("evaluateGovernanceRequirement", () => {
  it("returns allowed when no matching policy", () => {
    const result = evaluateGovernanceRequirement([], makeCtx());
    expect(result.result).toBe("allowed");
  });
  it("returns requires_approval when policy matches", () => {
    const policies = [makePolicy()];
    const result = evaluateGovernanceRequirement(policies, makeCtx({ severity: "critical" }));
    expect(result.result).toBe("requires_approval");
    expect(result.policy?.code).toBe("critical_esc_approval");
  });
  it("returns allowed when approval mode is none", () => {
    const policies = [makePolicy({ approvalMode: "none" })];
    const result = evaluateGovernanceRequirement(policies, makeCtx());
    expect(result.result).toBe("allowed");
  });
  it("filters by document type", () => {
    const policies = [makePolicy({ documentTypeFilter: "dunning" })];
    expect(evaluateGovernanceRequirement(policies, makeCtx({ documentType: "receipt" })).result).toBe("allowed");
  });
});

describe("canExecuteGovernedAction", () => {
  it("allows when has override", () => {
    const r = canExecuteGovernedAction("requires_approval", false, false, true, makePolicy());
    expect(r.canExecute).toBe(true);
    expect(r.reason).toBe("override_applied");
  });
  it("allows when has approval", () => {
    const r = canExecuteGovernedAction("requires_approval", true, false, false, makePolicy());
    expect(r.canExecute).toBe(true);
  });
  it("blocks when requires approval and none", () => {
    const r = canExecuteGovernedAction("requires_approval", false, false, false, makePolicy());
    expect(r.canExecute).toBe(false);
  });
});

describe("computeApprovalState", () => {
  it("counts by status", () => {
    const requests = [makeRequest(), makeRequest({ id: "ar2", requestStatus: "approved" })];
    const s = computeApprovalState(requests);
    expect(s.openCount).toBe(1);
    expect(s.approvedCount).toBe(1);
  });
});

describe("isApprovalSatisfied", () => {
  it("satisfied when enough approvals", () => {
    const requests = [makeRequest({ requestStatus: "approved" })];
    expect(isApprovalSatisfied(requests, 1)).toBe(true);
  });
  it("not satisfied when insufficient", () => {
    const requests = [makeRequest({ requestStatus: "open" })];
    expect(isApprovalSatisfied(requests, 1)).toBe(false);
  });
});

describe("isExceptionActive", () => {
  it("active when open and not expired", () => expect(isExceptionActive(makeException())).toBe(true));
  it("inactive when resolved", () => expect(isExceptionActive(makeException({ status: "resolved" }))).toBe(false));
  it("inactive when expired", () => expect(isExceptionActive(makeException({ expiresAt: "2020-01-01T00:00:00Z" }))).toBe(false));
  it("inactive when null", () => expect(isExceptionActive(null)).toBe(false));
});

describe("computeGovernanceBadge", () => {
  it("returns warn for pending approval", () => expect(computeGovernanceBadge(1, 0, 0).severity).toBe("warn"));
  it("returns ok when clear", () => expect(computeGovernanceBadge(0, 0, 0).severity).toBe("ok"));
});

describe("checkGovernanceBeforeAction", () => {
  it("returns requiresApproval when policy matches and no approval", () => {
    const policies = [makePolicy()];
    const result = checkGovernanceBeforeAction(makeCtx({ severity: "critical" }), policies, [], [], []);
    expect(result.requiresApproval).toBe(true);
    expect(result.allowed).toBe(false);
  });
  it("returns allowed when override exists", () => {
    const policies = [makePolicy()];
    const overrides = [makeOverride()];
    const result = checkGovernanceBeforeAction(makeCtx({ severity: "critical" }), policies, [], [], overrides);
    expect(result.allowed).toBe(true);
  });
});

describe("view model mappers", () => {
  it("mapRequestToQueueItemViewModel", () => {
    const vm = mapRequestToQueueItemViewModel(makeRequest());
    expect(vm.status).toBe("open");
  });
  it("mapExceptionToCardViewModel", () => {
    const vm = mapExceptionToCardViewModel(makeException());
    expect(vm.reason).toBe("Urgent");
  });
  it("mapOverrideToHistoryViewModel", () => {
    const vm = mapOverrideToHistoryViewModel(makeOverride());
    expect(vm.overrideReason).toBe("Emergency");
  });
  it("mapToGovernanceSummaryViewModel", () => {
    const vm = mapToGovernanceSummaryViewModel([makeRequest()], [], []);
    expect(vm.openApprovals).toBe(1);
  });
});

describe("integration: orchestration auto-action blocked until approval", () => {
  it("blocked then allowed after approval", () => {
    const ctx = makeCtx({ severity: "critical" });
    const policies = [makePolicy()];
    const beforeApproval = checkGovernanceBeforeAction(ctx, policies, [], [], []);
    expect(beforeApproval.allowed).toBe(false);

    const approvedRequest = makeRequest({ requestStatus: "approved" });
    const afterApproval = checkGovernanceBeforeAction(ctx, policies, [approvedRequest], [], []);
    expect(afterApproval.allowed).toBe(true);
  });
});

describe("integration: critical escalation dismissal requires approval or override", () => {
  it("override allows execution", () => {
    const ctx = makeCtx({ actionType: "escalation_dismiss", severity: "critical" });
    const policies = [makePolicy({ governedActionType: "escalation_dismiss" })];
    const overrides = [makeOverride({ governedActionType: "escalation_dismiss" })];
    const result = checkGovernanceBeforeAction(ctx, policies, [], [], overrides);
    expect(result.allowed).toBe(true);
  });
});

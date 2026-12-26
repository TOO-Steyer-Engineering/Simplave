import { describe, it, expect } from "vitest";
import {
  evaluateOrchestrationPolicies,
  sortMatchedPolicies,
  expandPolicyActions,
  filterDuplicateOrchestrationRuns,
  computeOrchestrationRunSummary,
  computeOrchestrationBadge,
  buildTriggerKey,
} from "../document-orchestration-engine";
import { mapActionPlanToDispatchCommands, canDispatchCommand } from "../document-orchestration-dispatch";
import { mapOrchestrationRunToTimelineEvents } from "../document-orchestration-timeline";
import { mapPolicyToListViewModel, mapRunToDetailViewModel, mapActionPlanToPreviewViewModel, mapSummaryToBadgeViewModel } from "../document-orchestration-view-model";
import { evaluateBulkOrchestrationEligibility, executeBulkOrchestrationApply } from "../document-orchestration-bulk";
import type {
  OrchestrationPolicy,
  OrchestrationPolicyAction,
  OrchestrationEvaluationContext,
  OrchestrationActionPlan,
  OrchestrationRun,
  OrchestrationRunAction,
} from "../document-orchestration-types";

function makePolicy(partial: Partial<OrchestrationPolicy> = {}): OrchestrationPolicy {
  return {
    id: "p1",
    tenantId: "t1",
    code: "sla_breach_playbook",
    name: "SLA Breach Playbook",
    description: null,
    status: "active",
    priority: 10,
    triggerSource: "sla_breach",
    filters: {},
    autoApply: true,
    cooldownMinutes: null,
    actions: [],
    ...partial,
  };
}

function makeAction(partial: Partial<OrchestrationPolicyAction> = {}): OrchestrationPolicyAction {
  return {
    id: "a1",
    policyId: "p1",
    actionOrder: 1,
    actionType: "launch_playbook",
    targetScope: null,
    payload: { playbookId: "pb1" },
    blockingStrategy: "fail_fast",
    idempotencyMode: "per_run",
    enabled: true,
    ...partial,
  };
}

function makeCtx(partial: Partial<OrchestrationEvaluationContext> = {}): OrchestrationEvaluationContext {
  return {
    tenantId: "t1",
    documentType: "receipt",
    documentId: "d1",
    workItemKey: null,
    slaState: null,
    complianceRisk: null,
    severity: null,
    hasOpenEscalation: false,
    escalationLevel: 0,
    hasActivePlaybook: false,
    triggerSource: "manual",
    ...partial,
  };
}

function makeRun(partial: Partial<OrchestrationRun> = {}): OrchestrationRun {
  return {
    id: "r1",
    tenantId: "t1",
    documentType: "receipt",
    documentId: "d1",
    workItemKey: null,
    policyId: "p1",
    runStatus: "matched",
    launchedFrom: "single",
    triggerKey: "tk1",
    blockedReason: null,
    appliedActions: [],
    createdAt: "2026-01-01T10:00:00Z",
    ...partial,
  };
}

describe("evaluateOrchestrationPolicies", () => {
  it("matches sla_breach when slaState is breached", () => {
    const policies = [makePolicy({ triggerSource: "sla_breach" })];
    const plans = evaluateOrchestrationPolicies(policies, makeCtx({ slaState: "breached" }));
    expect(plans).toHaveLength(1);
    expect(plans[0].policyCode).toBe("sla_breach_playbook");
  });
  it("does not match when trigger does not match", () => {
    const policies = [makePolicy({ triggerSource: "sla_breach" })];
    const plans = evaluateOrchestrationPolicies(policies, makeCtx({ slaState: "ok" }));
    expect(plans).toHaveLength(0);
  });
  it("filters by documentType when set", () => {
    const policies = [makePolicy({ triggerSource: "sla_breach", filters: { documentType: "receipt" } })];
    expect(evaluateOrchestrationPolicies(policies, makeCtx({ slaState: "breached", documentType: "receipt" }))).toHaveLength(1);
    expect(evaluateOrchestrationPolicies(policies, makeCtx({ slaState: "breached", documentType: "dunning" }))).toHaveLength(0);
  });
  it("excludes archived policies", () => {
    const policies = [makePolicy({ status: "archived", triggerSource: "sla_breach" })];
    expect(evaluateOrchestrationPolicies(policies, makeCtx({ slaState: "breached" }))).toHaveLength(0);
  });
});

describe("sortMatchedPolicies", () => {
  it("sorts by priority descending", () => {
    const plans: OrchestrationActionPlan[] = [
      { policyId: "p1", policyCode: "low", priority: 5, actions: [], blockedReason: null },
      { policyId: "p2", policyCode: "high", priority: 15, actions: [], blockedReason: null },
    ];
    const sorted = sortMatchedPolicies(plans);
    expect(sorted[0].policyCode).toBe("high");
  });
});

describe("expandPolicyActions", () => {
  it("returns enabled actions in order", () => {
    const policy = makePolicy({
      actions: [
        makeAction({ actionOrder: 2, actionType: "no_op" }),
        makeAction({ id: "a2", actionOrder: 1, actionType: "launch_playbook", enabled: true }),
        makeAction({ id: "a3", actionOrder: 3, enabled: false }),
      ],
    });
    const expanded = expandPolicyActions(policy);
    expect(expanded).toHaveLength(2);
    expect(expanded[0].actionType).toBe("launch_playbook");
  });
});

describe("filterDuplicateOrchestrationRuns", () => {
  it("filters plans with existing active runs", () => {
    const plans: OrchestrationActionPlan[] = [
      { policyId: "p1", policyCode: "c1", priority: 10, actions: [], blockedReason: null },
      { policyId: "p2", policyCode: "c2", priority: 5, actions: [], blockedReason: null },
    ];
    const existing = [makeRun({ policyId: "p1", runStatus: "applied" })];
    const filtered = filterDuplicateOrchestrationRuns(plans, existing, "receipt", "d1");
    expect(filtered).toHaveLength(1);
    expect(filtered[0].policyId).toBe("p2");
  });
  it("keeps all when no duplicates", () => {
    const plans: OrchestrationActionPlan[] = [{ policyId: "p1", policyCode: "c1", priority: 10, actions: [], blockedReason: null }];
    expect(filterDuplicateOrchestrationRuns(plans, [], "receipt", "d1")).toHaveLength(1);
  });
});

describe("computeOrchestrationRunSummary", () => {
  it("aggregates run statuses", () => {
    const runs = [makeRun(), makeRun({ id: "r2", runStatus: "applied" }), makeRun({ id: "r3", runStatus: "blocked" })];
    const s = computeOrchestrationRunSummary(runs);
    expect(s.matchedCount).toBe(1);
    expect(s.appliedCount).toBe(1);
    expect(s.blockedCount).toBe(1);
  });
});

describe("computeOrchestrationBadge", () => {
  it("returns error when errors exist", () => {
    const s = computeOrchestrationRunSummary([makeRun({ runStatus: "error" })]);
    expect(computeOrchestrationBadge(s).severity).toBe("error");
  });
  it("returns ok when applied", () => {
    const s = computeOrchestrationRunSummary([makeRun({ runStatus: "applied" })]);
    expect(computeOrchestrationBadge(s).severity).toBe("ok");
  });
});

describe("buildTriggerKey", () => {
  it("builds deterministic key", () => {
    const key = buildTriggerKey(makeCtx(), "p1");
    expect(key).toContain("t1");
    expect(key).toContain("receipt");
    expect(key).toContain("d1");
    expect(key).toContain("p1");
  });
});

describe("mapActionPlanToDispatchCommands", () => {
  it("maps actions to dispatch commands", () => {
    const plan: OrchestrationActionPlan = { policyId: "p1", policyCode: "c1", priority: 10, actions: [{ actionType: "launch_playbook", payload: {}, targetScope: null }], blockedReason: null };
    const cmds = mapActionPlanToDispatchCommands(plan);
    expect(cmds).toHaveLength(1);
    expect(cmds[0].subsystem).toBe("playbook");
  });
});

describe("canDispatchCommand", () => {
  it("allows no_op", () => {
    expect(canDispatchCommand({ actionType: "no_op", subsystem: "none", payload: {}, targetScope: null })).toBe(true);
  });
});

describe("mapOrchestrationRunToTimelineEvents", () => {
  it("creates run matched event", () => {
    const events = mapOrchestrationRunToTimelineEvents(makeRun(), "Test Policy", []);
    expect(events).toHaveLength(1);
    expect(events[0].titleKey).toBe("operationOrchestration.runMatched");
  });
  it("creates action applied events", () => {
    const runActions: OrchestrationRunAction[] = [{ id: "ra1", runId: "r1", actionType: "launch_playbook", actionStatus: "applied", targetReference: null, executionNote: null, executedAt: "2026-01-01T11:00:00Z" }];
    const events = mapOrchestrationRunToTimelineEvents(makeRun(), "Test", runActions);
    expect(events.some((e) => e.titleKey === "operationOrchestration.actionApplied")).toBe(true);
  });
});

describe("view model mappers", () => {
  it("mapPolicyToListViewModel", () => {
    const vm = mapPolicyToListViewModel(makePolicy({ actions: [makeAction()] }));
    expect(vm.actionCount).toBe(1);
  });
  it("mapRunToDetailViewModel", () => {
    const runActions: OrchestrationRunAction[] = [];
    const vm = mapRunToDetailViewModel(makeRun(), "Test Policy", runActions);
    expect(vm.runStatus).toBe("matched");
  });
  it("mapActionPlanToPreviewViewModel", () => {
    const plan: OrchestrationActionPlan = { policyId: "p1", policyCode: "c1", priority: 10, actions: [{ actionType: "launch_playbook", payload: {}, targetScope: null }], blockedReason: null };
    const vm = mapActionPlanToPreviewViewModel(plan);
    expect(vm.actionCount).toBe(1);
  });
  it("mapSummaryToBadgeViewModel", () => {
    const s = computeOrchestrationRunSummary([makeRun({ runStatus: "applied" })]);
    const vm = mapSummaryToBadgeViewModel(s);
    expect(vm.severity).toBe("ok");
  });
});

describe("evaluateBulkOrchestrationEligibility", () => {
  it("returns eligible when plans match", () => {
    const policies = [makePolicy({ triggerSource: "sla_breach" })];
    const items = [{ documentType: "receipt", documentId: "d1", workItemKey: null }];
    const ctxMap = new Map([["receipt:d1", makeCtx({ slaState: "breached" })]]);
    const result = evaluateBulkOrchestrationEligibility(policies, items, ctxMap, []);
    expect(result[0].isEligible).toBe(true);
  });
  it("returns ineligible when context unavailable", () => {
    const result = evaluateBulkOrchestrationEligibility([makePolicy()], [{ documentType: "r", documentId: "d1", workItemKey: null }], new Map(), []);
    expect(result[0].isEligible).toBe(false);
    expect(result[0].reason).toBe("context_unavailable");
  });
});

describe("executeBulkOrchestrationApply", () => {
  it("succeeds for eligible, rejects for ineligible", () => {
    const eligibilities = [
      { itemRef: { documentType: "r", documentId: "d1", workItemKey: null }, plans: [], isEligible: true, reason: null },
      { itemRef: { documentType: "r", documentId: "d2", workItemKey: null }, plans: [], isEligible: false, reason: "no_match" },
    ];
    const results = executeBulkOrchestrationApply(eligibilities);
    expect(results[0].resultCode).toBe("success");
    expect(results[1].resultCode).toBe("rejected");
  });
});

describe("integration: context -> policy match -> applied actions -> timeline + run summary", () => {
  it("flows through full cycle", () => {
    const ctx = makeCtx({ slaState: "breached" });
    const policy = makePolicy({ triggerSource: "sla_breach", actions: [makeAction({ actionType: "launch_playbook" }), makeAction({ id: "a2", actionType: "create_escalation", actionOrder: 2 })] });
    const plans = evaluateOrchestrationPolicies([policy], ctx);
    expect(plans).toHaveLength(1);
    expect(plans[0].actions).toHaveLength(2);

    const filtered = filterDuplicateOrchestrationRuns(plans, [], ctx.documentType, ctx.documentId);
    expect(filtered).toHaveLength(1);

    const run = makeRun({ runStatus: "applied", appliedActions: ["launch_playbook", "create_escalation"] });
    const runActions: OrchestrationRunAction[] = [
      { id: "ra1", runId: run.id, actionType: "launch_playbook", actionStatus: "applied", targetReference: "pb1", executionNote: null, executedAt: "2026-01-01T11:00:00Z" },
      { id: "ra2", runId: run.id, actionType: "create_escalation", actionStatus: "applied", targetReference: null, executionNote: null, executedAt: "2026-01-01T11:01:00Z" },
    ];
    const summary = computeOrchestrationRunSummary([run]);
    expect(summary.appliedCount).toBe(1);
    const events = mapOrchestrationRunToTimelineEvents(run, policy.name, runActions);
    expect(events.length).toBeGreaterThanOrEqual(2);
  });
});

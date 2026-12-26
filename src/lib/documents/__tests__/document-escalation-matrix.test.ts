import { describe, it, expect } from "vitest";
import { evaluateEscalationPolicies, filterDuplicateEscalations, computeEscalationSummary, computeEscalationBadge } from "../document-escalation-engine";
import { isMajorIncidentActive, canTransitionIncident, summarizeMajorIncident, mapMajorIncidentToTimelineEvents } from "../document-major-incident";
import { mapEscalationsToViewModel, mapMajorIncidentToViewModel, mapPolicyToViewModel } from "../document-escalation-view-model";
import type { OperationEscalationPolicy, OperationEscalation, EscalationEvaluationContext, OperationMajorIncident } from "../document-escalation-matrix-types";

function makePolicy(partial: Partial<OperationEscalationPolicy> = {}): OperationEscalationPolicy {
  return {
    id: "pol1", tenantId: "t1", code: "sla_breach_l1", title: "SLA Breach L1",
    description: null, policyStatus: "active", severityFilter: null, documentTypeFilter: null,
    slaStateFilter: null, complianceRiskFilter: null, unassignedAgeMinutes: null,
    escalationLevel: 1, targetRole: null, targetTeam: null, targetUserId: null,
    autoTrigger: true, ...partial,
  };
}

function makeEscalation(partial: Partial<OperationEscalation> = {}): OperationEscalation {
  return {
    id: "esc1", tenantId: "t1", policyId: "pol1", documentType: "receipt",
    documentId: "d1", workItemKey: null, escalationSource: "sla_breach",
    escalationLevel: 1, reason: "sla_breached", escalationStatus: "open",
    targetRole: null, targetTeam: null, targetUserId: null,
    acknowledgedBy: null, acknowledgedAt: null, resolvedBy: null, resolvedAt: null,
    resolutionNote: null, createdAt: "2026-01-01T10:00:00Z", ...partial,
  };
}

function makeCtx(partial: Partial<EscalationEvaluationContext> = {}): EscalationEvaluationContext {
  return {
    tenantId: "t1", documentType: "receipt", documentId: "d1",
    severity: null, slaState: null, complianceRisk: null,
    isUnassigned: false, unassignedMinutes: 0,
    hasOpenEscalation: false, openEscalationSource: null, openEscalationLevel: 0,
    ...partial,
  };
}

function makeIncident(partial: Partial<OperationMajorIncident> = {}): OperationMajorIncident {
  return {
    id: "mi1", tenantId: "t1", documentType: "receipt", documentId: "d1",
    incidentStatus: "open", title: "Critical failure", summary: null,
    severity: "critical", participants: [], coordinationNote: null,
    openedBy: "u1", openedByLabel: "Alice", openedAt: "2026-01-01T10:00:00Z",
    resolvedAt: null, closedAt: null, ...partial,
  };
}

describe("evaluateEscalationPolicies", () => {
  it("matches SLA breach", () => {
    const policies = [makePolicy({ slaStateFilter: "breached" })];
    const matches = evaluateEscalationPolicies(policies, makeCtx({ slaState: "breached" }));
    expect(matches).toHaveLength(1);
    expect(matches[0].triggerSource).toBe("sla_breach");
  });
  it("matches SLA risk", () => {
    const policies = [makePolicy({ slaStateFilter: "at_risk" })];
    const matches = evaluateEscalationPolicies(policies, makeCtx({ slaState: "upcoming_due" }));
    expect(matches).toHaveLength(1);
    expect(matches[0].triggerSource).toBe("sla_risk");
  });
  it("matches ownership gap", () => {
    const policies = [makePolicy({ unassignedAgeMinutes: 60 })];
    const matches = evaluateEscalationPolicies(policies, makeCtx({ isUnassigned: true, unassignedMinutes: 120 }));
    expect(matches).toHaveLength(1);
    expect(matches[0].triggerSource).toBe("ownership_gap");
  });
  it("skips archived policies", () => {
    const policies = [makePolicy({ policyStatus: "archived" })];
    expect(evaluateEscalationPolicies(policies, makeCtx({ slaState: "breached" }))).toHaveLength(0);
  });
  it("skips non-auto-trigger policies", () => {
    const policies = [makePolicy({ autoTrigger: false, slaStateFilter: "breached" })];
    expect(evaluateEscalationPolicies(policies, makeCtx({ slaState: "breached" }))).toHaveLength(0);
  });
  it("filters by document type", () => {
    const policies = [makePolicy({ documentTypeFilter: "dunning", slaStateFilter: "breached" })];
    expect(evaluateEscalationPolicies(policies, makeCtx({ slaState: "breached", documentType: "receipt" }))).toHaveLength(0);
  });
});

describe("filterDuplicateEscalations", () => {
  it("filters existing open escalations", () => {
    const matches = [{ policy: makePolicy(), triggerSource: "sla_breach" as const, reason: "x" }];
    const existing = [makeEscalation({ escalationSource: "sla_breach", escalationLevel: 1 })];
    expect(filterDuplicateEscalations(matches, existing)).toHaveLength(0);
  });
  it("allows different level", () => {
    const matches = [{ policy: makePolicy({ escalationLevel: 2 }), triggerSource: "sla_breach" as const, reason: "x" }];
    const existing = [makeEscalation({ escalationSource: "sla_breach", escalationLevel: 1 })];
    expect(filterDuplicateEscalations(matches, existing)).toHaveLength(1);
  });
});

describe("computeEscalationSummary", () => {
  it("computes summary", () => {
    const escalations = [makeEscalation(), makeEscalation({ id: "esc2", escalationStatus: "resolved", escalationLevel: 2 })];
    const s = computeEscalationSummary(escalations);
    expect(s.totalOpen).toBe(1);
    expect(s.totalResolved).toBe(1);
    expect(s.maxLevel).toBe(2);
  });
});

describe("computeEscalationBadge", () => {
  it("returns error for critical", () => {
    const s = computeEscalationSummary([makeEscalation({ escalationLevel: 3 })]);
    expect(computeEscalationBadge(s).severity).toBe("error");
  });
  it("returns ok for no escalations", () => {
    expect(computeEscalationBadge(computeEscalationSummary([])).severity).toBe("ok");
  });
});

describe("isMajorIncidentActive", () => {
  it("returns true for open", () => expect(isMajorIncidentActive(makeIncident())).toBe(true));
  it("returns true for mitigating", () => expect(isMajorIncidentActive(makeIncident({ incidentStatus: "mitigating" }))).toBe(true));
  it("returns false for closed", () => expect(isMajorIncidentActive(makeIncident({ incidentStatus: "closed" }))).toBe(false));
  it("returns false for null", () => expect(isMajorIncidentActive(null)).toBe(false));
});

describe("canTransitionIncident", () => {
  it("allows open -> mitigating", () => expect(canTransitionIncident("open", "mitigating")).toBe(true));
  it("allows open -> resolved", () => expect(canTransitionIncident("open", "resolved")).toBe(true));
  it("blocks closed -> open", () => expect(canTransitionIncident("closed", "open")).toBe(false));
});

describe("mapMajorIncidentToTimelineEvents", () => {
  it("creates open event", () => {
    const events = mapMajorIncidentToTimelineEvents(makeIncident());
    expect(events).toHaveLength(1);
    expect(events[0].severity).toBe("error");
  });
  it("creates resolved + closed events", () => {
    const events = mapMajorIncidentToTimelineEvents(makeIncident({ resolvedAt: "2026-01-01T12:00:00Z", closedAt: "2026-01-01T13:00:00Z" }));
    expect(events).toHaveLength(3);
  });
});

describe("view model mappers", () => {
  it("mapEscalationsToViewModel", () => {
    const vm = mapEscalationsToViewModel([makeEscalation()]);
    expect(vm.escalations).toHaveLength(1);
    expect(vm.summary.totalOpen).toBe(1);
  });
  it("mapMajorIncidentToViewModel", () => {
    const vm = mapMajorIncidentToViewModel(makeIncident());
    expect(vm.isActive).toBe(true);
    expect(vm.severity).toBe("critical");
  });
  it("mapMajorIncidentToViewModel null", () => {
    const vm = mapMajorIncidentToViewModel(null);
    expect(vm.isActive).toBe(false);
  });
  it("mapPolicyToViewModel", () => {
    const vm = mapPolicyToViewModel(makePolicy({ slaStateFilter: "breached", documentTypeFilter: "receipt" }));
    expect(vm.filters).toHaveLength(2);
  });
});

import { describe, it, expect } from "vitest";
import { resolveRoutingRuleMatches, getDefaultResponsibilityTargets } from "../document-responsibility-routing";
import { buildDocumentResponsibilities, buildDocumentAssignmentSummary, resolveDocumentResponsibilityForWorkItem } from "../document-assignment-resolver";
import { mapResponsibilitiesToViewModel, mapAssignmentSummaryToViewModel } from "../document-assignment-view-model";
import { buildDocumentWorkQueue } from "../document-work-queue";
import type { ResponsibilityBuildContext } from "../document-responsibility-types";

function makeCtx(overrides: Partial<ResponsibilityBuildContext> = {}): ResponsibilityBuildContext {
  return { documentType: "receipt", documentId: "r-1", currentStatus: "draft", hasBlockingIssues: false, complianceReady: true, chainReady: true, hasConsequenceFailures: false, hasEscalations: false, hasOpenFollowUps: false, hasMissingAttachments: false, ...overrides };
}

describe("resolveRoutingRuleMatches", () => {
  it("always returns default owner", () => {
    const decisions = resolveRoutingRuleMatches(makeCtx());
    expect(decisions.some((d) => d.ruleCode === "default_owner")).toBe(true);
  });

  it("returns escalation routing when escalations exist", () => {
    const decisions = resolveRoutingRuleMatches(makeCtx({ hasEscalations: true }));
    expect(decisions.some((d) => d.ruleCode === "escalation_to_finance")).toBe(true);
  });

  it("returns compliance routing when not compliant", () => {
    const decisions = resolveRoutingRuleMatches(makeCtx({ complianceReady: false }));
    expect(decisions.some((d) => d.ruleCode === "compliance_to_reviewer")).toBe(true);
  });
});

describe("getDefaultResponsibilityTargets", () => {
  it("returns default owner", () => {
    const targets = getDefaultResponsibilityTargets();
    expect(targets.length).toBe(1);
    expect(targets[0].ruleCode).toBe("default_owner");
  });
});

describe("buildDocumentResponsibilities", () => {
  it("produces responsibilities for clean context", () => {
    const resps = buildDocumentResponsibilities(makeCtx());
    expect(resps.length).toBeGreaterThan(0);
    expect(resps[0].kind).toBe("owner");
  });

  it("includes escalation owner", () => {
    const resps = buildDocumentResponsibilities(makeCtx({ hasEscalations: true }));
    expect(resps.some((r) => r.kind === "escalation_owner")).toBe(true);
  });
});

describe("buildDocumentAssignmentSummary", () => {
  it("summarizes responsibilities", () => {
    const resps = buildDocumentResponsibilities(makeCtx({ hasEscalations: true }));
    const summary = buildDocumentAssignmentSummary(resps);
    expect(summary.totalAssigned).toBe(resps.length);
    expect(summary.hasEscalationOwner).toBe(true);
  });
});

describe("resolveDocumentResponsibilityForWorkItem", () => {
  it("derives responsibilities from work item", () => {
    const items = buildDocumentWorkQueue([{ documentType: "receipt", documentId: "r-1", documentLabel: "R1", currentStatus: "draft", hasBlockingGuardIssues: true, complianceReady: true, chainReady: true, hasConsequenceFailures: false, missingAttachmentCodes: [], openReasonCodes: [], escalationCodes: [], followUpKinds: [], notificationTriggerCodes: [] }]);
    const resps = resolveDocumentResponsibilityForWorkItem(items[0]);
    expect(resps.length).toBeGreaterThan(0);
  });
});

describe("mapResponsibilitiesToViewModel", () => {
  it("maps to view model", () => {
    const resps = buildDocumentResponsibilities(makeCtx());
    const vms = mapResponsibilitiesToViewModel(resps);
    expect(vms.length).toBe(resps.length);
    expect(vms[0].kind).toBe("owner");
  });
});

describe("mapAssignmentSummaryToViewModel", () => {
  it("maps summary to view model", () => {
    const resps = buildDocumentResponsibilities(makeCtx());
    const summary = buildDocumentAssignmentSummary(resps);
    const vm = mapAssignmentSummaryToViewModel(summary);
    expect(vm.totalAssigned).toBe(summary.totalAssigned);
  });
});

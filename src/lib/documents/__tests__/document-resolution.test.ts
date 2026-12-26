import { describe, it, expect } from "vitest";
import { getApplicableResolutionPlaybooks, summarizePlaybookRecommendations } from "../document-resolution-playbooks";
import { buildDocumentResolutionPlan } from "../document-resolution-engine";
import { evaluateExceptionClosure, summarizeClosureDecisions } from "../document-exception-closure";
import { buildDocumentResolutionSummary } from "../document-resolution-summary";
import type { ResolutionBuildContext } from "../document-resolution-types";

function makeCtx(overrides: Partial<ResolutionBuildContext> = {}): ResolutionBuildContext {
  return { documentType: "receipt", documentId: "r-1", currentStatus: "draft", complianceReady: true, chainReady: true, hasBlockingIssues: false, hasConsequenceFailures: false, hasMissingAttachments: false, hasOpenFollowUps: false, hasEscalations: false, openIssueCount: 0, ...overrides };
}

describe("getApplicableResolutionPlaybooks", () => {
  it("returns empty for clean context", () => {
    expect(getApplicableResolutionPlaybooks(makeCtx())).toHaveLength(0);
  });

  it("returns attachment playbook when attachments missing", () => {
    const pbs = getApplicableResolutionPlaybooks(makeCtx({ hasMissingAttachments: true }));
    expect(pbs.some((p) => p.code === "fix_missing_attachment")).toBe(true);
  });

  it("returns compliance playbook when not compliant", () => {
    const pbs = getApplicableResolutionPlaybooks(makeCtx({ complianceReady: false }));
    expect(pbs.some((p) => p.code === "resolve_compliance_violation")).toBe(true);
  });

  it("returns escalation playbook when escalations exist", () => {
    const pbs = getApplicableResolutionPlaybooks(makeCtx({ hasEscalations: true }));
    expect(pbs.some((p) => p.code === "handle_escalation")).toBe(true);
  });
});

describe("summarizePlaybookRecommendations", () => {
  it("counts playbooks by priority", () => {
    const pbs = getApplicableResolutionPlaybooks(makeCtx({ hasEscalations: true, hasOpenFollowUps: true }));
    const summary = summarizePlaybookRecommendations(pbs);
    expect(summary.total).toBe(pbs.length);
  });
});

describe("buildDocumentResolutionPlan", () => {
  it("builds plan with playbooks", () => {
    const plan = buildDocumentResolutionPlan(makeCtx({ complianceReady: false }));
    expect(plan.playbooks.length).toBeGreaterThan(0);
    expect(plan.totalActions).toBeGreaterThan(0);
  });

  it("builds empty plan for clean context", () => {
    const plan = buildDocumentResolutionPlan(makeCtx());
    expect(plan.playbooks).toHaveLength(0);
    expect(plan.totalActions).toBe(0);
  });
});

describe("evaluateExceptionClosure", () => {
  it("resolves when no issues", () => {
    const closure = evaluateExceptionClosure(makeCtx());
    expect(closure.isResolved).toBe(true);
    expect(closure.code).toBe("auto_resolved");
  });

  it("stays open when issues exist", () => {
    const closure = evaluateExceptionClosure(makeCtx({ complianceReady: false, openIssueCount: 1 }));
    expect(closure.isResolved).toBe(false);
    expect(closure.code).toBe("still_open");
  });

  it("marks escalated when escalations exist", () => {
    const closure = evaluateExceptionClosure(makeCtx({ hasEscalations: true, openIssueCount: 1 }));
    expect(closure.code).toBe("escalated_further");
  });
});

describe("summarizeClosureDecisions", () => {
  it("counts resolved and open", () => {
    const decisions = [
      evaluateExceptionClosure(makeCtx()),
      evaluateExceptionClosure(makeCtx({ complianceReady: false, openIssueCount: 1 })),
    ];
    const summary = summarizeClosureDecisions(decisions);
    expect(summary.totalResolved).toBe(1);
    expect(summary.totalOpen).toBe(1);
  });
});

describe("buildDocumentResolutionSummary", () => {
  it("returns resolved outcome for clean context", () => {
    const summary = buildDocumentResolutionSummary(makeCtx());
    expect(summary.overallOutcome).toBe("resolved");
  });

  it("returns unresolved outcome with recommended actions", () => {
    const summary = buildDocumentResolutionSummary(makeCtx({ complianceReady: false, openIssueCount: 1 }));
    expect(summary.overallOutcome).toBe("unresolved");
  });

  it("returns escalated outcome when escalated", () => {
    const summary = buildDocumentResolutionSummary(makeCtx({ hasEscalations: true, openIssueCount: 1 }));
    expect(summary.overallOutcome).toBe("escalated");
  });
});

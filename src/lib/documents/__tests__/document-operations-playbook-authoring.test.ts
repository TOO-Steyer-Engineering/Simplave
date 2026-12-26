import { describe, it, expect } from "vitest";
import {
  validatePlaybookDraft,
  detectUnreachablePlaybookSteps,
  validatePlaybookEvidenceRequirements,
  validatePlaybookTransitions,
  summarizePlaybookDraftReadiness,
} from "../document-operations-playbook-authoring-engine";
import {
  simulatePlaybookDraft,
  summarizeSimulationResult,
  previewPlaybookEligibility,
} from "../document-operations-playbook-simulation";
import { mapDraftToFormViewModel, mapFindingsToValidationPanel, mapToReadinessBadge } from "../document-operations-playbook-authoring-view-model";
import type { OperationPlaybookDraft, OperationPlaybookDraftStep } from "../document-operations-playbook-authoring-types";

function makeDraft(partial: Partial<OperationPlaybookDraft> = {}): OperationPlaybookDraft {
  return {
    id: "d1",
    tenantId: "t1",
    basePlaybookId: null,
    code: "pb-1",
    name: "Playbook 1",
    status: "draft",
    scopeFilters: {},
    simulationDefaults: {},
    validationSummary: {},
    createdBy: null,
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

function makeStep(partial: Partial<OperationPlaybookDraftStep> = {}): OperationPlaybookDraftStep {
  return {
    id: "s1",
    tenantId: "t1",
    draftId: "d1",
    stepOrder: 1,
    actionType: "manual",
    requirementType: "mandatory",
    skippable: false,
    conditionalLogic: {},
    evidenceRequirements: {},
    transitionPayload: {},
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    ...partial,
  };
}

describe("document-operations-playbook-authoring-engine", () => {
  describe("validatePlaybookDraft", () => {
    it("returns critical when no steps", () => {
      const findings = validatePlaybookDraft(makeDraft(), []);
      expect(findings.some((f) => f.severity === "critical")).toBe(true);
    });

    it("returns empty when valid", () => {
      const findings = validatePlaybookDraft(makeDraft(), [makeStep()]);
      expect(findings.length).toBe(0);
    });
  });

  describe("detectUnreachablePlaybookSteps", () => {
    it("returns empty when all reachable", () => {
      const steps = [makeStep({ stepOrder: 1 })];
      expect(detectUnreachablePlaybookSteps(steps)).toHaveLength(0);
    });
  });

  describe("validatePlaybookTransitions", () => {
    it("returns empty when transitions valid", () => {
      const steps = [makeStep()];
      expect(validatePlaybookTransitions(steps)).toHaveLength(0);
    });
  });

  describe("summarizePlaybookDraftReadiness", () => {
    it("returns not ready when draft not validated", () => {
      const summary = summarizePlaybookDraftReadiness(makeDraft(), [makeStep()], []);
      expect(summary.readyForPublish).toBe(false);
    });
  });
});

describe("document-operations-playbook-simulation", () => {
  describe("simulatePlaybookDraft", () => {
    it("returns trace for steps", () => {
      const trace = simulatePlaybookDraft(makeDraft(), [makeStep()], { mode: "sample", contextPayload: {} });
      expect(trace).toHaveLength(1);
      expect(trace[0]!.outcome).toBe("eligible");
    });
  });

  describe("summarizeSimulationResult", () => {
    it("counts eligible and skipped", () => {
      const trace = [{ stepOrder: 1, actionType: "manual", outcome: "eligible" as const }];
      const out = summarizeSimulationResult(trace);
      expect(out.eligibleCount).toBe(1);
      expect(out.skippedCount).toBe(0);
    });
  });

  describe("previewPlaybookEligibility", () => {
    it("returns eligible when scope matches", () => {
      const out = previewPlaybookEligibility(makeDraft(), { mode: "sample", documentType: "invoice", contextPayload: {} });
      expect(out.eligible).toBe(true);
    });
  });
});

describe("document-operations-playbook-authoring-view-model", () => {
  it("maps draft to form view model", () => {
    const out = mapDraftToFormViewModel(makeDraft(), 3);
    expect(out.code).toBe("pb-1");
    expect(out.stepCount).toBe(3);
  });

  it("maps findings to validation panel", () => {
    const findings = [{ findingType: "x", message: "m", severity: "warning" as const }];
    const out = mapFindingsToValidationPanel(findings);
    expect(out.issueCount).toBe(1);
  });

  it("maps to readiness badge", () => {
    const summary = { draftId: "d1", stepCount: 1, eligibilityScope: "all", validationIssueCount: 0, readyForPublish: true };
    const out = mapToReadinessBadge(summary);
    expect(out.status).toBe("ready");
  });
});

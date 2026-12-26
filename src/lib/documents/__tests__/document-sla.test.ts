import { describe, it, expect } from "vitest";
import { resolveApplicableSlaRules, summarizeSlaPolicyCoverage } from "../document-sla-policy";
import { buildDocumentSlaEvaluation, buildSlaDueBucket } from "../document-sla-calculator";
import { evaluateDocumentSlaBreach, summarizeSlaBreaches, mapSlaBreachToOperationalPriority } from "../document-sla-breach";
import { mapDocumentSlaToViewModel, mapSlaBreachesToBadgeModel } from "../document-sla-view-model";
import type { DocumentSlaBuildContext } from "../document-sla-types";

function makeCtx(overrides: Partial<DocumentSlaBuildContext> = {}): DocumentSlaBuildContext {
  return { documentType: "receipt", documentId: "r1", severity: "high", priority: "high", createdAt: new Date(Date.now() - 3600000).toISOString(), acknowledgedAt: null, resolvedAt: null, snoozedUntil: null, currentStatus: "draft", ...overrides };
}

describe("resolveApplicableSlaRules", () => {
  it("returns rules matching severity", () => {
    const rules = resolveApplicableSlaRules(makeCtx({ severity: "critical" }));
    expect(rules.length).toBeGreaterThan(0);
    expect(rules.every((r) => r.severities.includes("critical"))).toBe(true);
  });

  it("returns empty for unknown severity", () => {
    expect(resolveApplicableSlaRules(makeCtx({ severity: "unknown" }))).toHaveLength(0);
  });
});

describe("summarizeSlaPolicyCoverage", () => {
  it("counts rules", () => {
    const coverage = summarizeSlaPolicyCoverage();
    expect(coverage.totalRules).toBe(8);
    expect(coverage.byTargetKind.response).toBe(4);
  });
});

describe("buildDocumentSlaEvaluation", () => {
  it("builds evaluation for high severity", () => {
    const eval_ = buildDocumentSlaEvaluation(makeCtx());
    expect(eval_.targets.length).toBeGreaterThan(0);
    expect(eval_.timer.state).toBeDefined();
  });

  it("marks completed when resolved", () => {
    const eval_ = buildDocumentSlaEvaluation(makeCtx({ resolvedAt: new Date().toISOString() }));
    expect(eval_.timer.state).toBe("completed");
  });
});

describe("buildSlaDueBucket", () => {
  it("returns overdue for past targets", () => {
    const targets = [{ ruleCode: "response_high" as const, targetKind: "response" as const, deadlineIso: new Date(Date.now() - 10000).toISOString(), targetHours: 8 }];
    expect(buildSlaDueBucket(targets)).toBe("overdue");
  });

  it("returns no_sla for empty targets", () => {
    expect(buildSlaDueBucket([])).toBe("no_sla");
  });
});

describe("evaluateDocumentSlaBreach", () => {
  it("detects breach", () => {
    const eval_ = buildDocumentSlaEvaluation(makeCtx({ createdAt: new Date(Date.now() - 999999999).toISOString() }));
    const breach = evaluateDocumentSlaBreach(eval_);
    expect(breach.isBreached || breach.breachState === "severely_breached" || breach.breachState === "completed").toBe(true);
  });
});

describe("summarizeSlaBreaches", () => {
  it("summarizes evaluations", () => {
    const evals = [buildDocumentSlaEvaluation(makeCtx()), buildDocumentSlaEvaluation(makeCtx({ resolvedAt: new Date().toISOString() }))];
    const summary = summarizeSlaBreaches(evals);
    expect(summary.totalEvaluated).toBe(2);
  });
});

describe("mapSlaBreachToOperationalPriority", () => {
  it("escalates priority for severe breach", () => {
    expect(mapSlaBreachToOperationalPriority("severely_breached", "medium")).toBe("critical");
  });

  it("keeps priority for non-breach", () => {
    expect(mapSlaBreachToOperationalPriority("completed", "low")).toBe("low");
  });
});

describe("mapDocumentSlaToViewModel", () => {
  it("maps evaluation to view model", () => {
    const eval_ = buildDocumentSlaEvaluation(makeCtx());
    const vm = mapDocumentSlaToViewModel(eval_);
    expect(vm.breachState).toBeDefined();
    expect(vm.targetCount).toBeGreaterThan(0);
  });
});

describe("mapSlaBreachesToBadgeModel", () => {
  it("returns destructive for breached", () => {
    expect(mapSlaBreachesToBadgeModel("breached").variant).toBe("destructive");
  });

  it("returns success for completed", () => {
    expect(mapSlaBreachesToBadgeModel("completed").variant).toBe("success");
  });
});

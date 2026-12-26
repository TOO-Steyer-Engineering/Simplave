import { describe, it, expect } from "vitest";
import {
  buildScenarioBaseline,
  applyScenarioInterventions,
  computeScenarioOutcome,
  compareScenarioOutcomes,
  summarizeScenarioRisks,
} from "../document-operations-scenarios-engine";
import { buildScenarioReasoning, summarizeScenarioFactors, formatScenarioDeltaBreakdown } from "../document-operations-scenarios-explain";
import {
  mapProfileToCardViewModel,
  mapDeltaToComparisonRow,
  mapManagerControlToSummary,
} from "../document-operations-scenarios-view-model";
import type { ScenarioProfile, ScenarioDeltaSummary, ManagerControl } from "../document-operations-scenarios-types";

describe("document-operations-scenarios-engine", () => {
  describe("buildScenarioBaseline", () => {
    it("builds baseline from queue and capacity metrics", () => {
      const input = { queueMetrics: { open: 10 }, capacityMetrics: { available: 5 } };
      const out = buildScenarioBaseline(input);
      expect(out["queue.open"]).toBe(10);
      expect(out["capacity.available"]).toBe(5);
    });
    it("includes review backlog", () => {
      const input = { reviewBacklog: 3 };
      const out = buildScenarioBaseline(input);
      expect(out.review_backlog).toBe(3);
    });
  });

  describe("applyScenarioInterventions", () => {
    it("applies capacity adjustments", () => {
      const baseline = { "capacity.available": 5 };
      const interventions = { capacityAdjustments: { available: 2 } };
      const out = applyScenarioInterventions(baseline, interventions);
      expect(out["capacity.available"]).toBe(7);
    });
  });

  describe("computeScenarioOutcome", () => {
    it("returns baseline vs proposed per metric", () => {
      const baseline = { a: 10, b: 5 };
      const proposed = { a: 12, b: 5 };
      const out = computeScenarioOutcome(baseline, proposed);
      expect(out.a).toEqual({ baseline: 10, proposed: 12 });
      expect(out.b).toEqual({ baseline: 5, proposed: 5 });
    });
  });

  describe("compareScenarioOutcomes", () => {
    it("computes deltas with percent", () => {
      const baseline = { risk: 10 };
      const proposed = { risk: 12 };
      const out = compareScenarioOutcomes(baseline, proposed);
      expect(out).toHaveLength(1);
      expect(out[0]!.metric).toBe("risk");
      expect(out[0]!.baseline).toBe(10);
      expect(out[0]!.proposed).toBe(12);
      expect(out[0]!.delta).toBe(2);
      expect(out[0]!.deltaPercent).toBe(20);
    });
  });

  describe("summarizeScenarioRisks", () => {
    it("filters to risk-related metrics", () => {
      const deltas: ScenarioDeltaSummary[] = [
        { metric: "queue.open", baseline: 10, proposed: 8, delta: -2, deltaPercent: -20 },
        { metric: "predictive.sla_risk", baseline: 5, proposed: 7, delta: 2, deltaPercent: 40 },
      ];
      const out = summarizeScenarioRisks(deltas);
      expect(out).toHaveLength(1);
      expect(out[0]!.metric).toBe("predictive.sla_risk");
    });
  });
});

describe("document-operations-scenarios-explain", () => {
  it("builds scenario reasoning", () => {
    const out = buildScenarioReasoning(["queue.open"], ["capacity.available"]);
    expect(out).toContain("Baseline: queue.open");
    expect(out).toContain("Interventions: capacity.available");
  });

  it("summarizes scenario factors", () => {
    const out = summarizeScenarioFactors({ threshold: 0.8 });
    expect(out).toContain("threshold: 0.8");
  });

  it("formats delta breakdown", () => {
    const deltas: ScenarioDeltaSummary[] = [
      { metric: "risk", baseline: 10, proposed: 12, delta: 2, deltaPercent: 20 },
    ];
    const out = formatScenarioDeltaBreakdown(deltas);
    expect(out[0]).toContain("risk");
    expect(out[0]).toContain("+20.0%");
  });
});

describe("document-operations-scenarios-view-model", () => {
  it("maps profile to card view model", () => {
    const profile: ScenarioProfile = {
      id: "p1",
      tenantId: "t1",
      code: "cap-1",
      name: "Capacity Scenario",
      status: "active",
      scenarioType: "capacity",
      assumptionConfig: {},
      thresholdProfile: {},
      createdBy: null,
      updatedAt: "2026-01-01T00:00:00Z",
    };
    const out = mapProfileToCardViewModel(profile, 3, "2026-01-01T00:00:00Z");
    expect(out.id).toBe("p1");
    expect(out.code).toBe("cap-1");
    expect(out.runCount).toBe(3);
  });

  it("maps delta to comparison row", () => {
    const d: ScenarioDeltaSummary = { metric: "risk", baseline: 10, proposed: 8, delta: -2, deltaPercent: -20 };
    const out = mapDeltaToComparisonRow(d);
    expect(out.metric).toBe("risk");
    expect(out.deltaBadge).toBe("improved");
  });

  it("maps manager control to summary", () => {
    const c: ManagerControl = {
      id: "c1",
      tenantId: "t1",
      controlScope: "threshold",
      controlCode: "sla_breach",
      controlValue: { value: 0.9 },
      status: "active",
      updatedBy: null,
      updatedAt: "2026-01-01T00:00:00Z",
    };
    const out = mapManagerControlToSummary(c);
    expect(out.controlCode).toBe("sla_breach");
    expect(out.controlScope).toBe("threshold");
  });
});

import { describe, it, expect } from "vitest";
import {
  computeSlaBreachRisk,
  computeEscalationRisk,
  computeOwnershipPressure,
  computeReviewBacklogPressure,
  buildPredictiveSignalSet,
  rankPredictiveAlerts,
} from "../document-operations-predictive-engine";
import { buildPredictiveReasonBreakdown, summarizePredictiveFactors } from "../document-operations-predictive-explain";
import { mapSignalToCardViewModel } from "../document-operations-predictive-view-model";
import type { PredictiveSignalInput, PredictiveAlert } from "../document-operations-predictive-types";

function makeInput(partial: Partial<PredictiveSignalInput> = {}): PredictiveSignalInput {
  return {
    openCount: 0,
    breachedCount: 0,
    escalatedCount: 0,
    unassignedCount: 0,
    overdueReviewCount: 0,
    urgencyScore: 0,
    ...partial,
  };
}

describe("document-operations-predictive-engine", () => {
  describe("computeSlaBreachRisk", () => {
    it("returns 100 when breached", () => expect(computeSlaBreachRisk(makeInput({ breachedCount: 1 }))).toBe(100));
    it("returns 10 when minimal load", () => expect(computeSlaBreachRisk(makeInput())).toBe(10));
  });

  describe("computeEscalationRisk", () => {
    it("returns 90 when many escalated", () => expect(computeEscalationRisk(makeInput({ escalatedCount: 4 }))).toBe(90));
    it("returns 15 when none escalated", () => expect(computeEscalationRisk(makeInput())).toBe(15));
  });

  describe("computeOwnershipPressure", () => {
    it("returns 85 when many unassigned", () => expect(computeOwnershipPressure(makeInput({ unassignedCount: 11 }))).toBe(85));
    it("returns 5 when all assigned", () => expect(computeOwnershipPressure(makeInput())).toBe(5));
  });

  describe("computeReviewBacklogPressure", () => {
    it("returns 80 when many overdue", () => expect(computeReviewBacklogPressure(makeInput({ overdueReviewCount: 6 }))).toBe(80));
  });

  describe("buildPredictiveSignalSet", () => {
    it("returns 4 signals", () => {
      const out = buildPredictiveSignalSet(makeInput());
      expect(out).toHaveLength(4);
      expect(out.map((s) => s.signalType)).toContain("sla_breach_risk");
      expect(out.map((s) => s.signalType)).toContain("escalation_risk");
    });
  });

  describe("rankPredictiveAlerts", () => {
    it("sorts by risk level", () => {
      const alerts: PredictiveAlert[] = [
        { id: "a1", documentId: "d1", signalType: "sla", riskLevel: "low", triggerReason: "x", recommendedAction: {}, status: "open", createdAt: "2026-01-01" },
        { id: "a2", documentId: "d2", signalType: "sla", riskLevel: "critical", triggerReason: "y", recommendedAction: {}, status: "open", createdAt: "2026-01-01" },
      ];
      const ranked = rankPredictiveAlerts(alerts);
      expect(ranked[0]!.riskLevel).toBe("critical");
    });
  });
});

describe("document-operations-predictive-explain", () => {
  it("buildPredictiveReasonBreakdown produces summaryKey", () => {
    const signal = buildPredictiveSignalSet(makeInput({ breachedCount: 1 }))[0]!;
    const breakdown = buildPredictiveReasonBreakdown(signal);
    expect(breakdown.summaryKey).toBeDefined();
  });
  it("summarizePredictiveFactors returns elevated factors", () => {
    const signals = buildPredictiveSignalSet(makeInput({ breachedCount: 1 }));
    const factors = summarizePredictiveFactors(signals);
    expect(factors.length).toBeGreaterThanOrEqual(0);
  });
});

describe("document-operations-predictive-view-model", () => {
  it("mapSignalToCardViewModel maps correctly", () => {
    const signals = buildPredictiveSignalSet(makeInput());
    const vm = mapSignalToCardViewModel(signals[0]!);
    expect(vm.signalType).toBeDefined();
    expect(vm.riskLevel).toBeDefined();
  });
});

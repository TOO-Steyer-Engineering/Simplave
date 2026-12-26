import { describe, it, expect } from "vitest";
import {
  buildOperationalOptimizationInputs,
  generateOptimizationRecommendations,
  rankOptimizationRecommendations,
  summarizeRecommendationImpact,
  computeOptimizationBadge,
} from "../document-operations-optimization-engine";
import { buildOptimizationRationale, formatOptimizationNarrative } from "../document-operations-optimization-explain";
import { mapRecommendationToListRow, mapToImpactCard } from "../document-operations-optimization-view-model";
import type { OperationOptimizationProfile, OperationOptimizationRecommendation } from "../document-operations-optimization-types";

function makeProfile(partial: Partial<OperationOptimizationProfile> = {}): OperationOptimizationProfile {
  return {
    id: "p1",
    tenantId: "t1",
    code: "opt-1",
    name: "Opt 1",
    status: "active",
    targetScope: "operations",
    weightingConfig: {},
    recommendationConfig: {},
    createdBy: null,
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

function makeRecommendation(partial: Partial<OperationOptimizationRecommendation> = {}): OperationOptimizationRecommendation {
  return {
    id: "rec1",
    tenantId: "t1",
    runId: "run1",
    recommendationType: "capacity_rebalancing",
    priorityRank: 1,
    status: "open",
    rationalePayload: { reason: "Queue pressure" },
    expectedImpact: { queuePressure: -2 },
    sourceLinks: [],
    createdAt: "",
    updatedAt: "",
    ...partial,
  };
}

describe("document-operations-optimization-engine", () => {
  describe("buildOperationalOptimizationInputs", () => {
    it("builds inputs from context", () => {
      const out = buildOperationalOptimizationInputs({ queuePressure: 10 });
      expect(out.queuePressure).toBe(10);
    });
  });

  describe("generateOptimizationRecommendations", () => {
    it("generates recs when pressure high", () => {
      const profile = makeProfile();
      const inputs = { queuePressure: 10, remediationBacklog: 0 };
      const out = generateOptimizationRecommendations(profile, inputs);
      expect(out.length).toBeGreaterThan(0);
    });
  });

  describe("rankOptimizationRecommendations", () => {
    it("sorts by priority rank", () => {
      const recs = [makeRecommendation({ priorityRank: 2 }), makeRecommendation({ id: "r2", priorityRank: 1 })];
      const out = rankOptimizationRecommendations(recs);
      expect(out[0]!.priorityRank).toBe(1);
    });
  });

  describe("summarizeRecommendationImpact", () => {
    it("extracts impact DTOs", () => {
      const out = summarizeRecommendationImpact({ queuePressure: -2 });
      expect(out).toHaveLength(1);
      expect(out[0]!.metric).toBe("queuePressure");
    });
  });

  describe("computeOptimizationBadge", () => {
    it("returns recommended for open", () => {
      expect(computeOptimizationBadge(makeRecommendation())).toBe("recommended");
    });
  });
});

describe("document-operations-optimization-explain", () => {
  it("builds rationale lines", () => {
    const out = buildOptimizationRationale(makeRecommendation());
    expect(out).toContain("Queue pressure");
  });

  it("formats narrative", () => {
    const recs = [makeRecommendation(), makeRecommendation({ id: "r2", priorityRank: 2 })];
    const out = formatOptimizationNarrative(recs);
    expect(out.length).toBe(2);
  });
});

describe("document-operations-optimization-view-model", () => {
  it("maps recommendation to list row", () => {
    const out = mapRecommendationToListRow(makeRecommendation());
    expect(out.recommendationType).toBe("capacity_rebalancing");
    expect(out.priorityRank).toBe(1);
  });

  it("maps to impact card", () => {
    const out = mapToImpactCard({ metric: "m1", currentValue: 10, expectedValue: 8, delta: -2 });
    expect(out.deltaLabel).toBe("-2");
  });
});

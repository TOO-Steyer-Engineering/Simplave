/**
 * P43r: Pure helpers for optimization input building, recommendation generation, ranking, impact summarization, and badge.
 */

import type {
  OperationOptimizationProfile,
  OperationOptimizationRecommendation,
  ExpectedImpactDto,
  OptimizationBadge,
} from "./document-operations-optimization-types";

export function buildOperationalOptimizationInputs(
  context: Record<string, unknown>
): Record<string, unknown> {
  return {
    queuePressure: context.queuePressure ?? 0,
    remediationBacklog: context.remediationBacklog ?? 0,
    controlFindingCount: context.controlFindingCount ?? 0,
    riskOpenCount: context.riskOpenCount ?? 0,
    ...context,
  };
}

export function generateOptimizationRecommendations(
  profile: OperationOptimizationProfile,
  inputs: Record<string, unknown>
): Array<{ recommendationType: string; priorityRank: number; rationalePayload: Record<string, unknown>; expectedImpact: Record<string, unknown> }> {
  const recs: Array<{ recommendationType: string; priorityRank: number; rationalePayload: Record<string, unknown>; expectedImpact: Record<string, unknown> }> = [];
  if ((inputs.queuePressure as number) > 5) {
    recs.push({
      recommendationType: "capacity_rebalancing",
      priorityRank: 1,
      rationalePayload: { reason: "Queue pressure above threshold" },
      expectedImpact: { queuePressure: -2 },
    });
  }
  if ((inputs.remediationBacklog as number) > 0) {
    recs.push({
      recommendationType: "remediation_sequencing",
      priorityRank: 2,
      rationalePayload: { reason: "Remediation backlog present" },
      expectedImpact: { backlogReduction: 1 },
    });
  }
  return recs;
}

export function rankOptimizationRecommendations(
  recommendations: OperationOptimizationRecommendation[]
): OperationOptimizationRecommendation[] {
  return [...recommendations].sort((a, b) => a.priorityRank - b.priorityRank);
}

export function summarizeRecommendationImpact(
  impact: Record<string, unknown>
): ExpectedImpactDto[] {
  const out: ExpectedImpactDto[] = [];
  for (const [k, v] of Object.entries(impact)) {
    if (typeof v === "number") {
      out.push({ metric: k, currentValue: 0, expectedValue: v, delta: v });
    }
  }
  return out;
}

export function computeOptimizationBadge(
  recommendation: OperationOptimizationRecommendation
): OptimizationBadge {
  if (recommendation.status === "dismissed") return "dismissed";
  if (recommendation.status === "reviewed" || recommendation.status === "accepted") return "reviewed";
  return "recommended";
}

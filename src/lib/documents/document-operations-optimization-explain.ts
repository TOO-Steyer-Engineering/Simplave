/**
 * P43r: Helpers for rationale building, driver summarization, and narrative formatting.
 */

import type { OperationOptimizationRecommendation } from "./document-operations-optimization-types";

export function buildOptimizationRationale(
  recommendation: OperationOptimizationRecommendation
): string[] {
  const payload = recommendation.rationalePayload as Record<string, unknown>;
  const reason = payload?.reason as string;
  return reason ? [reason] : [];
}

export function summarizeRecommendationDrivers(
  recommendations: OperationOptimizationRecommendation[]
): string[] {
  const types = new Set(recommendations.map((r) => r.recommendationType));
  return Array.from(types);
}

export function formatOptimizationNarrative(
  recommendations: OperationOptimizationRecommendation[]
): string[] {
  return recommendations.map((r) => ({
    type: r.recommendationType,
    rank: r.priorityRank,
  })).map((x) => `#${x.rank}: ${x.type}`);
}

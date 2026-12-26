/**
 * P43r: View models for recommendation lists, impact cards, rationale panels, and executive/manager summaries.
 */

import type { OperationOptimizationRecommendation, ExpectedImpactDto } from "./document-operations-optimization-types";
import { computeOptimizationBadge } from "./document-operations-optimization-engine";

export type RecommendationListRowViewModel = {
  id: string;
  recommendationType: string;
  priorityRank: number;
  status: string;
  badge: string;
};

export type ImpactCardViewModel = {
  metric: string;
  currentValue: number;
  expectedValue: number;
  deltaLabel: string;
};

export type RationalePanelViewModel = {
  lines: string[];
};

export function mapRecommendationToListRow(
  recommendation: OperationOptimizationRecommendation
): RecommendationListRowViewModel {
  return {
    id: recommendation.id,
    recommendationType: recommendation.recommendationType,
    priorityRank: recommendation.priorityRank,
    status: recommendation.status,
    badge: computeOptimizationBadge(recommendation),
  };
}

export function mapToImpactCard(impact: ExpectedImpactDto): ImpactCardViewModel {
  const sign = impact.delta >= 0 ? "+" : "";
  return {
    metric: impact.metric,
    currentValue: impact.currentValue,
    expectedValue: impact.expectedValue,
    deltaLabel: `${sign}${impact.delta}`,
  };
}

function buildRationaleLines(recommendation: OperationOptimizationRecommendation): string[] {
  const payload = recommendation.rationalePayload as Record<string, unknown>;
  const reason = payload?.reason as string;
  return reason ? [reason] : [];
}

export function mapToRationalePanel(recommendation: OperationOptimizationRecommendation): RationalePanelViewModel {
  return { lines: buildRationaleLines(recommendation) };
}

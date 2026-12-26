/**
 * P43r: Strict types for optimization profiles, run summaries, recommendation records, expected impact DTOs, and badges.
 */

export type OptimizationProfileStatus = "draft" | "active" | "archived";

export type RecommendationStatus = "open" | "reviewed" | "accepted" | "dismissed" | "applied_reference_only";

export type OperationOptimizationProfile = {
  id: string;
  tenantId: string;
  code: string;
  name: string;
  status: OptimizationProfileStatus;
  targetScope: string;
  weightingConfig: Record<string, unknown>;
  recommendationConfig: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationOptimizationRecommendation = {
  id: string;
  tenantId: string;
  runId: string;
  recommendationType: string;
  priorityRank: number;
  status: RecommendationStatus;
  rationalePayload: Record<string, unknown>;
  expectedImpact: Record<string, unknown>;
  sourceLinks: unknown[];
  createdAt: string;
  updatedAt: string;
};

export type ExpectedImpactDto = {
  metric: string;
  currentValue: number;
  expectedValue: number;
  delta: number;
};

export type OptimizationBadge = "recommended" | "reviewed" | "dismissed";

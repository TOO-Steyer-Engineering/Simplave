/**
 * OPS_LATER_HARDENING_01: View model for readiness cards, degraded-state notices,
 * and hardening summaries.
 */

import type { HardeningFinding, FallbackState, ProductionReadinessCheck } from "./document-operations-hardening-types";
import {
  summarizeRuntimeSafety,
  summarizeProductionReadiness,
} from "./document-operations-hardening";

export type ReadinessCardViewModel = {
  criticalCount: number;
  highCount: number;
  totalReviewed: number;
  gapCount: number;
};

export type DegradedStateNoticeViewModel = {
  workflowKey: string;
  condition: string;
  behavior: string;
};

export type HardeningSummaryViewModel = {
  readiness: ReadinessCardViewModel;
  degradedNotices: DegradedStateNoticeViewModel[];
  requiredFailures: string[];
};

export function mapToReadinessCard(findings: HardeningFinding[]): ReadinessCardViewModel {
  const s = summarizeRuntimeSafety(findings);
  return {
    criticalCount: s.criticalCount,
    highCount: s.highCount,
    totalReviewed: s.totalReviewed,
    gapCount: s.gaps.length,
  };
}

export function mapToDegradedNotices(fallbacks: FallbackState[]): DegradedStateNoticeViewModel[] {
  return fallbacks
    .filter((f) => f.userVisible)
    .map((f) => ({
      workflowKey: f.workflowKey,
      condition: f.degradedCondition,
      behavior: f.fallbackBehavior,
    }));
}

export function mapToHardeningSummary(
  findings: HardeningFinding[],
  fallbacks: FallbackState[],
  checks: ProductionReadinessCheck[]
): HardeningSummaryViewModel {
  const readiness = mapToReadinessCard(findings);
  const degradedNotices = mapToDegradedNotices(fallbacks);
  const { requiredFailures } = summarizeProductionReadiness(checks);
  return {
    readiness,
    degradedNotices,
    requiredFailures,
  };
}

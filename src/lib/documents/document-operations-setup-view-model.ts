/**
 * OPS_OPTIONAL_SETUP_03: View model for setup cards, step timelines,
 * package summaries, and admin guidance widgets.
 */

import type { SetupStep, RecommendationSummary, CompatibilityFinding } from "./document-operations-setup-types";
import {
  summarizeSetupReadiness,
  detectSetupBlockers,
  computeSetupBadge,
} from "./document-operations-setup-engine";

export type SetupCardViewModel = {
  completedCount: number;
  totalCount: number;
  blockedCount: number;
  badge: "not_started" | "in_progress" | "ready";
  blockers: string[];
};

export type StepTimelineViewModel = {
  steps: Array<{ id: string; stepKey: string; state: string; order: number }>;
};

export type PackageSummaryViewModel = {
  packageId: string;
  packageCode: string;
  packageName: string;
  matchScore: number;
  compatibility: CompatibilityFinding[];
};

export function mapToSetupCard(steps: SetupStep[]): SetupCardViewModel {
  const readiness = summarizeSetupReadiness(steps);
  const blockers = detectSetupBlockers(steps);
  return {
    completedCount: readiness.completedCount,
    totalCount: readiness.totalCount,
    blockedCount: readiness.blockedCount,
    badge: computeSetupBadge(readiness),
    blockers,
  };
}

export function mapToStepTimeline(steps: SetupStep[]): StepTimelineViewModel {
  return {
    steps: steps.map((s) => ({ id: s.id, stepKey: s.stepKey, state: s.state, order: s.order })),
  };
}

export function mapToPackageSummary(
  rec: RecommendationSummary,
  compatibility: CompatibilityFinding[]
): PackageSummaryViewModel {
  return {
    packageId: rec.packageId,
    packageCode: rec.packageCode,
    packageName: rec.packageName,
    matchScore: rec.matchScore,
    compatibility,
  };
}

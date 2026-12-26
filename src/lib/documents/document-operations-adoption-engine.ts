/**
 * P43w: Pure helpers for adoption state, onboarding progress, blocker detection, next-step resolution, and badges.
 * Reuses baselines, service profiles, controls, benchmarking, certification, and change-readiness posture.
 */

import type {
  OperationOnboardingProgram,
  OperationAdoptionMilestone,
  OperationAdoptionCheckpoint,
  AdoptionStateDto,
  AdoptionBlockerDto,
  AdoptionBadge,
} from "./document-operations-adoption-types";

export type AdoptionPostureInputs = {
  baselineImportCount?: number;
  certificationPass?: boolean;
  benchmarkScore?: number;
  controlFindingCount?: number;
  changePackageActiveCount?: number;
  serviceProfileActive?: boolean;
};

export function computeOperationalAdoptionState(
  milestones: OperationAdoptionMilestone[],
  checkpoints: OperationAdoptionCheckpoint[]
): AdoptionStateDto {
  const totalCount = milestones.length + checkpoints.length;
  const completedCount =
    milestones.filter((m) => m.status === "completed").length +
    checkpoints.filter((c) => c.checkpointStatus === "certified" || c.checkpointStatus === "ready").length;
  const blockedCount = milestones.filter((m) => m.status === "blocked").length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, blockedCount, progressPercent };
}

export function summarizeOnboardingProgress(
  program: OperationOnboardingProgram,
  state: AdoptionStateDto
): { progressPercent: number; completedCount: number; totalCount: number } {
  return {
    progressPercent: state.progressPercent,
    completedCount: state.completedCount,
    totalCount: state.totalCount,
  };
}

export function detectAdoptionBlockers(
  milestones: OperationAdoptionMilestone[],
  checkpoints: OperationAdoptionCheckpoint[],
  posture: AdoptionPostureInputs
): AdoptionBlockerDto[] {
  const blockers: AdoptionBlockerDto[] = [];
  for (const m of milestones.filter((x) => x.status === "blocked")) {
    blockers.push({ type: "milestone", message: `Milestone ${m.milestoneCode} is blocked`, milestoneCode: m.milestoneCode });
  }
  for (const c of checkpoints.filter((x) => x.checkpointStatus === "missing")) {
    blockers.push({ type: "checkpoint", message: `Checkpoint ${c.checkpointType} is missing` });
  }
  if (posture.controlFindingCount && posture.controlFindingCount > 5) {
    blockers.push({ type: "controls", message: "Too many control findings" });
  }
  if (posture.certificationPass === false && posture.benchmarkScore != null && posture.benchmarkScore < 60) {
    blockers.push({ type: "certification", message: "Certification not passed and benchmark below threshold" });
  }
  return blockers;
}

export function resolveRecommendedNextAdoptionSteps(
  milestones: OperationAdoptionMilestone[],
  checkpoints: OperationAdoptionCheckpoint[]
): string[] {
  const steps: string[] = [];
  const nextPending = milestones.find((m) => m.status === "pending" || m.status === "in_progress");
  if (nextPending) {
    steps.push(`Complete milestone: ${nextPending.milestoneCode}`);
  }
  const missingCheckpoints = checkpoints.filter((c) => c.checkpointStatus === "missing");
  for (const c of missingCheckpoints.slice(0, 3)) {
    steps.push(`Configure checkpoint: ${c.checkpointType}`);
  }
  if (steps.length === 0) {
    steps.push("All milestones and checkpoints complete");
  }
  return steps;
}

export function computeAdoptionBadge(
  state: AdoptionStateDto,
  blockers: AdoptionBlockerDto[]
): AdoptionBadge {
  if (blockers.length > 0) return "blocked";
  if (state.completedCount >= state.totalCount && state.totalCount > 0) return "completed";
  if (state.completedCount > 0) return "in_progress";
  return "not_started";
}

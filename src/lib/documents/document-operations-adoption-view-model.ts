/**
 * P43w: View models for program cards, milestone timelines, checkpoint summaries, and admin/executive progress widgets.
 */

import type {
  OperationOnboardingProgram,
  OperationAdoptionMilestone,
  OperationAdoptionCheckpoint,
  AdoptionStateDto,
  AdoptionBlockerDto,
} from "./document-operations-adoption-types";
import { computeAdoptionBadge } from "./document-operations-adoption-engine";

export type ProgramCardViewModel = {
  id: string;
  programCode: string;
  title: string;
  status: string;
  progressPercent: number;
  badge: string;
};

export type MilestoneTimelineViewModel = {
  milestones: Array<{ code: string; type: string; status: string; completedAt: string | null }>;
};

export type CheckpointSummaryViewModel = {
  checkpoints: Array<{ type: string; status: string }>;
};

export type AdoptionProgressWidgetViewModel = {
  progressPercent: number;
  completedCount: number;
  totalCount: number;
  blockedCount: number;
  nextSteps: string[];
  blockers: AdoptionBlockerDto[];
  badge: string;
};

export function mapToProgramCard(
  program: OperationOnboardingProgram,
  state: AdoptionStateDto,
  blockers: AdoptionBlockerDto[]
): ProgramCardViewModel {
  const badge = computeAdoptionBadge(state, blockers);
  return {
    id: program.id,
    programCode: program.programCode,
    title: program.title,
    status: program.status,
    progressPercent: state.progressPercent,
    badge,
  };
}

export function mapToMilestoneTimeline(milestones: OperationAdoptionMilestone[]): MilestoneTimelineViewModel {
  return {
    milestones: milestones
      .sort((a, b) => a.milestoneOrder - b.milestoneOrder)
      .map((m) => ({
        code: m.milestoneCode,
        type: m.milestoneType,
        status: m.status,
        completedAt: m.completedAt,
      })),
  };
}

export function mapToCheckpointSummary(checkpoints: OperationAdoptionCheckpoint[]): CheckpointSummaryViewModel {
  return {
    checkpoints: checkpoints.map((c) => ({ type: c.checkpointType, status: c.checkpointStatus })),
  };
}

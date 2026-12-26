/**
 * P43w: Strict types for onboarding programs, milestones, checkpoints, adoption states, blockers, and badges.
 */

export type OnboardingProgramStatus = "draft" | "active" | "completed" | "archived";

export type MilestoneStatus = "pending" | "in_progress" | "completed" | "blocked" | "skipped";

export type CheckpointStatus = "missing" | "partial" | "ready" | "certified";

export type OperationOnboardingProgram = {
  id: string;
  tenantId: string;
  programCode: string;
  title: string;
  status: OnboardingProgramStatus;
  scope: Record<string, unknown>;
  milestoneConfig: Record<string, unknown>;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OperationAdoptionMilestone = {
  id: string;
  tenantId: string;
  programId: string;
  milestoneOrder: number;
  milestoneCode: string;
  milestoneType: string;
  status: MilestoneStatus;
  requirementConfig: Record<string, unknown>;
  completedAt: string | null;
  updatedAt: string;
};

export type OperationAdoptionCheckpoint = {
  id: string;
  tenantId: string;
  programId: string;
  checkpointType: string;
  checkpointStatus: CheckpointStatus;
  sourceReference: Record<string, unknown>;
  summaryPayload: Record<string, unknown>;
  updatedAt: string;
};

export type AdoptionStateDto = {
  completedCount: number;
  totalCount: number;
  blockedCount: number;
  progressPercent: number;
};

export type AdoptionBlockerDto = {
  type: string;
  message: string;
  milestoneCode?: string;
};

export type AdoptionBadge = "not_started" | "in_progress" | "blocked" | "completed";

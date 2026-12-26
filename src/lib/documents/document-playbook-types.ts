/**
 * P42u: Type contract for operational playbooks and guided resolution flows.
 */

export type PlaybookStatus = "active" | "archived" | "draft";
export type PlaybookExecutionStatus = "active" | "completed" | "cancelled" | "blocked";
export type PlaybookStepStatus = "pending" | "in_progress" | "completed" | "skipped" | "blocked";
export type PlaybookActionType = "manual" | "confirmation" | "note_required" | "attachment_required" | "status_transition" | "review";
export type PlaybookRequirementType = "mandatory" | "optional" | "conditional";
export type PlaybookLaunchSource = "single" | "bulk";

export type OperationPlaybook = {
  id: string;
  tenantId: string;
  code: string;
  title: string;
  description: string | null;
  playbookStatus: PlaybookStatus;
  documentType: string | null;
  operationType: string | null;
  currentStage: string | null;
  currentStatus: string | null;
  complianceFlag: string | null;
  priorityBand: string | null;
  steps: OperationPlaybookStep[];
};

export type OperationPlaybookStep = {
  id: string;
  playbookId: string;
  stepOrder: number;
  title: string;
  description: string | null;
  actionType: PlaybookActionType;
  requirementType: PlaybookRequirementType;
  skippable: boolean;
  estimatedMinutes: number | null;
};

export type PlaybookExecution = {
  id: string;
  tenantId: string;
  playbookId: string;
  documentType: string;
  documentId: string;
  workItemKey: string | null;
  executionStatus: PlaybookExecutionStatus;
  launchedFrom: PlaybookLaunchSource;
  launchedBy: string | null;
  launchedByLabel: string | null;
  startedAt: string;
  completedAt: string | null;
  cancelledAt: string | null;
  dueAt: string | null;
};

export type PlaybookExecutionStep = {
  id: string;
  executionId: string;
  stepDefinitionId: string;
  stepOrder: number;
  stepStatus: PlaybookStepStatus;
  assigneeId: string | null;
  assigneeLabel: string | null;
  evidenceText: string | null;
  evidenceAttachmentId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  skippedAt: string | null;
  notes: string | null;
};

export type PlaybookEligibilityContext = {
  documentType: string;
  currentStage: string | null;
  currentStatus: string | null;
  complianceFlag: string | null;
  priorityBand: string | null;
};

export type PlaybookProgressSummary = {
  executionId: string;
  playbookTitle: string;
  totalSteps: number;
  completedSteps: number;
  skippedSteps: number;
  percentComplete: number;
  currentStepOrder: number | null;
  currentStepTitle: string | null;
  blockedReason: string | null;
  isOverdue: boolean;
  executionStatus: PlaybookExecutionStatus;
};

export type PlaybookMutationInput = {
  tenantId: string;
  actorId: string;
  actorLabel: string;
};

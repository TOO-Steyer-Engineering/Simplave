/**
 * P42u: Renderer-neutral view models for playbook library, execution, and progress.
 */

import type { OperationPlaybook, PlaybookExecution, PlaybookExecutionStep, PlaybookProgressSummary } from "./document-playbook-types";

export type PlaybookLibraryItemViewModel = {
  id: string;
  code: string;
  title: string;
  description: string | null;
  status: string;
  stepCount: number;
  scopeLabel: string | null;
};

export type PlaybookExecutionViewModel = {
  executionId: string;
  playbookTitle: string;
  executionStatus: string;
  launchedByLabel: string | null;
  startedAt: string;
  completedAt: string | null;
  progress: PlaybookProgressSummary;
  steps: PlaybookExecutionStepViewModel[];
};

export type PlaybookExecutionStepViewModel = {
  id: string;
  stepOrder: number;
  title: string;
  actionType: string;
  stepStatus: string;
  assigneeLabel: string | null;
  hasEvidence: boolean;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
};

export function mapPlaybookToLibraryViewModel(pb: OperationPlaybook): PlaybookLibraryItemViewModel {
  const scopeParts: string[] = [];
  if (pb.documentType) scopeParts.push(pb.documentType);
  if (pb.currentStage) scopeParts.push(pb.currentStage);
  if (pb.priorityBand) scopeParts.push(pb.priorityBand);
  return {
    id: pb.id, code: pb.code, title: pb.title, description: pb.description,
    status: pb.playbookStatus, stepCount: pb.steps.length,
    scopeLabel: scopeParts.length > 0 ? scopeParts.join(" / ") : null,
  };
}

export function mapPlaybookExecutionToViewModel(
  execution: PlaybookExecution, steps: PlaybookExecutionStep[],
  stepDefs: Array<{ id: string; title: string; actionType: string }>,
  progress: PlaybookProgressSummary,
): PlaybookExecutionViewModel {
  const sortedSteps = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);
  return {
    executionId: execution.id, playbookTitle: progress.playbookTitle,
    executionStatus: execution.executionStatus, launchedByLabel: execution.launchedByLabel,
    startedAt: execution.startedAt, completedAt: execution.completedAt, progress,
    steps: sortedSteps.map((s) => {
      const def = stepDefs.find((d) => d.id === s.stepDefinitionId);
      return {
        id: s.id, stepOrder: s.stepOrder, title: def?.title ?? `Step ${s.stepOrder}`,
        actionType: def?.actionType ?? "manual", stepStatus: s.stepStatus,
        assigneeLabel: s.assigneeLabel, hasEvidence: !!(s.evidenceText || s.evidenceAttachmentId),
        notes: s.notes, startedAt: s.startedAt, completedAt: s.completedAt,
      };
    }),
  };
}

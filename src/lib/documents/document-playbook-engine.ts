/**
 * P42u: Playbook eligibility, progress, step gating, and execution helpers.
 */

import type {
  OperationPlaybook, PlaybookExecution, PlaybookExecutionStep,
  PlaybookEligibilityContext, PlaybookProgressSummary, PlaybookStepStatus,
  PlaybookActionType, OperationPlaybookStep,
} from "./document-playbook-types";

export function resolveEligiblePlaybooks(playbooks: OperationPlaybook[], ctx: PlaybookEligibilityContext): OperationPlaybook[] {
  return playbooks.filter((pb) => {
    if (pb.playbookStatus !== "active") return false;
    if (pb.documentType && pb.documentType !== ctx.documentType) return false;
    if (pb.currentStage && pb.currentStage !== ctx.currentStage) return false;
    if (pb.currentStatus && pb.currentStatus !== ctx.currentStatus) return false;
    if (pb.complianceFlag && pb.complianceFlag !== ctx.complianceFlag) return false;
    if (pb.priorityBand && pb.priorityBand !== ctx.priorityBand) return false;
    return true;
  });
}

export function computePlaybookProgress(execution: PlaybookExecution, steps: PlaybookExecutionStep[], playbookTitle: string): PlaybookProgressSummary {
  const total = steps.length;
  const completed = steps.filter((s) => s.stepStatus === "completed").length;
  const skipped = steps.filter((s) => s.stepStatus === "skipped").length;
  const done = completed + skipped;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;

  const nextStep = getNextActionableStep(steps);
  const blockedStep = steps.find((s) => s.stepStatus === "blocked");
  const isOverdue = execution.dueAt ? new Date(execution.dueAt) < new Date() : false;

  return {
    executionId: execution.id,
    playbookTitle,
    totalSteps: total,
    completedSteps: completed,
    skippedSteps: skipped,
    percentComplete: percent,
    currentStepOrder: nextStep?.stepOrder ?? null,
    currentStepTitle: null,
    blockedReason: blockedStep ? `step_${blockedStep.stepOrder}_blocked` : null,
    isOverdue,
    executionStatus: execution.executionStatus,
  };
}

export function getNextActionableStep(steps: PlaybookExecutionStep[]): PlaybookExecutionStep | null {
  const sorted = [...steps].sort((a, b) => a.stepOrder - b.stepOrder);
  return sorted.find((s) => s.stepStatus === "pending" || s.stepStatus === "in_progress") ?? null;
}

export function canStartStep(step: PlaybookExecutionStep, allSteps: PlaybookExecutionStep[]): boolean {
  if (step.stepStatus !== "pending") return false;
  const priorSteps = allSteps.filter((s) => s.stepOrder < step.stepOrder);
  return priorSteps.every((s) => s.stepStatus === "completed" || s.stepStatus === "skipped");
}

export function canCompleteStep(step: PlaybookExecutionStep, stepDef: OperationPlaybookStep): { canComplete: boolean; missingEvidence: string | null } {
  if (step.stepStatus !== "in_progress") return { canComplete: false, missingEvidence: "step_not_started" };

  if (stepDef.actionType === "note_required" && !step.evidenceText?.trim()) {
    return { canComplete: false, missingEvidence: "note_required" };
  }
  if (stepDef.actionType === "attachment_required" && !step.evidenceAttachmentId) {
    return { canComplete: false, missingEvidence: "attachment_required" };
  }
  if (stepDef.actionType === "confirmation" && !step.evidenceText?.trim()) {
    return { canComplete: false, missingEvidence: "confirmation_required" };
  }
  return { canComplete: true, missingEvidence: null };
}

export function canSkipStep(step: PlaybookExecutionStep, stepDef: OperationPlaybookStep): boolean {
  if (step.stepStatus !== "pending" && step.stepStatus !== "in_progress") return false;
  return stepDef.skippable;
}

export function isExecutionFinishable(steps: PlaybookExecutionStep[], stepDefs: OperationPlaybookStep[]): boolean {
  return steps.every((s) => {
    if (s.stepStatus === "completed" || s.stepStatus === "skipped") return true;
    const def = stepDefs.find((d) => d.id === s.stepDefinitionId);
    return def?.requirementType === "optional";
  });
}

export function computeExecutionBadge(progress: PlaybookProgressSummary): { label: string; severity: "info" | "warn" | "ok" | "error" } {
  if (progress.executionStatus === "cancelled") return { label: "cancelled", severity: "info" };
  if (progress.executionStatus === "completed") return { label: "completed", severity: "ok" };
  if (progress.isOverdue) return { label: "overdue", severity: "error" };
  if (progress.blockedReason) return { label: "blocked", severity: "warn" };
  return { label: "in_progress", severity: "info" };
}

import {
  isAutoEvaluatedBlock,
  type WizardTask,
  type WizardTaskResolution,
} from "@/lib/setup-wizard-registry";
import type { SetupWizardProgress } from "./setup-wizard-progress";

export type WizardTaskStatus = "done" | "auto" | "manual" | "skipped";

export function buildWizardTaskResolution(
  progress: SetupWizardProgress,
  autoBlocks: Record<string, boolean>,
): WizardTaskResolution {
  return {
    completedTaskIds: new Set(progress.completedTaskIds),
    skippedTaskIds: new Set(progress.skippedTaskIds),
    autoBlocks,
  };
}

export function getWizardTaskStatus(
  task: WizardTask,
  resolution: WizardTaskResolution,
): WizardTaskStatus {
  if (resolution.skippedTaskIds.has(task.id)) return "skipped";
  if (resolution.completedTaskIds.has(task.id)) return "done";
  if (isAutoEvaluatedBlock(task.block_id) && resolution.autoBlocks[task.block_id]) {
    return "auto";
  }
  return "manual";
}

import {
  getFlatWizardTasks,
  isWizardTaskDone,
  type WizardTaskResolution,
} from "@/lib/setup-wizard-registry";

export type SetupWizardProgress = {
  completedTaskIds: string[];
  skippedTaskIds: string[];
};

export function normalizeSetupWizardProgress(raw: unknown): SetupWizardProgress {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const completed = Array.isArray(obj.completedTaskIds)
    ? obj.completedTaskIds.filter((x): x is string => typeof x === "string")
    : [];
  const skipped = Array.isArray(obj.skippedTaskIds)
    ? obj.skippedTaskIds.filter((x): x is string => typeof x === "string")
    : [];
  return {
    completedTaskIds: [...new Set(completed)],
    skippedTaskIds: [...new Set(skipped)],
  };
}

export function markTaskCompleted(
  progress: SetupWizardProgress,
  taskId: string,
): SetupWizardProgress {
  const skippedTaskIds = progress.skippedTaskIds.filter((id) => id !== taskId);
  const completedTaskIds = [...new Set([...progress.completedTaskIds, taskId])];
  return { completedTaskIds, skippedTaskIds };
}

export function markTaskSkipped(
  progress: SetupWizardProgress,
  taskId: string,
): SetupWizardProgress {
  const completedTaskIds = progress.completedTaskIds.filter((id) => id !== taskId);
  const skippedTaskIds = [...new Set([...progress.skippedTaskIds, taskId])];
  return { completedTaskIds, skippedTaskIds };
}

export function allRequiredTasksDone(
  progress: SetupWizardProgress,
  resolution: WizardTaskResolution,
): boolean {
  return getFlatWizardTasks()
    .filter((t) => t.required)
    .every((t) => isWizardTaskDone(t, resolution));
}

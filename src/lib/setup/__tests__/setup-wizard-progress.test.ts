import { describe, expect, it } from "vitest";
import {
  normalizeSetupWizardProgress,
  markTaskCompleted,
  markTaskSkipped,
  allRequiredTasksDone,
} from "../setup-wizard-progress";
import { getFlatWizardTasks } from "@/lib/setup-wizard-registry";

describe("setup-wizard-progress", () => {
  it("normalizes invalid input", () => {
    expect(normalizeSetupWizardProgress(null)).toEqual({
      completedTaskIds: [],
      skippedTaskIds: [],
    });
    expect(
      normalizeSetupWizardProgress({ completedTaskIds: ["a"], skippedTaskIds: ["b"] }),
    ).toEqual({ completedTaskIds: ["a"], skippedTaskIds: ["b"] });
  });

  it("mark completed / skipped dedupes", () => {
    let p = normalizeSetupWizardProgress(null);
    p = markTaskCompleted(p, "task_locale");
    p = markTaskCompleted(p, "task_locale");
    expect(p.completedTaskIds).toEqual(["task_locale"]);
    p = markTaskSkipped(p, "task_tax_ids");
    expect(p.skippedTaskIds).toEqual(["task_tax_ids"]);
  });

  it("allRequiredTasksDone", () => {
    const required = getFlatWizardTasks().filter((t) => t.required).map((t) => t.id);
    const progress = {
      completedTaskIds: required,
      skippedTaskIds: [],
    };
    expect(
      allRequiredTasksDone(progress, {
        completedTaskIds: new Set(required),
        skippedTaskIds: new Set(),
        autoBlocks: {},
      }),
    ).toBe(true);
  });
});

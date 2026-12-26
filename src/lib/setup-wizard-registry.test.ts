import { describe, expect, it } from "vitest";
import de from "@/i18n/messages/de";
import { createTranslator } from "@/i18n/server";
import {
  WIZARD_STEPS,
  getFlatWizardTasks,
  getFirstOpenWizardTaskId,
  getNextWizardTaskId,
  getPreviousWizardTaskId,
  getWizardEffortLabel,
  getWizardTaskById,
  getWizardTaskIndex,
  isAutoEvaluatedBlock,
  isWizardTaskDone,
} from "./setup-wizard-registry";

describe("labelKey i18n conventions", () => {
  it("steps and tasks use settings.setupWizard labelKey paths", () => {
    for (const step of WIZARD_STEPS) {
      expect(step.labelKey).toBe(`settings.setupWizard.steps.${step.id}`);
      for (const task of step.tasks) {
        expect(task.labelKey).toBe(`settings.setupWizard.tasks.${task.id}.label`);
      }
    }
  });

  it("all labelKeys resolve in de.ts", () => {
    const t = createTranslator(de);
    const unresolved: string[] = [];
    for (const step of WIZARD_STEPS) {
      if (t(step.labelKey) === step.labelKey) unresolved.push(step.labelKey);
      for (const task of step.tasks) {
        if (t(task.labelKey) === task.labelKey) unresolved.push(task.labelKey);
      }
    }
    expect(unresolved).toEqual([]);
  });
});

describe("Documents foundations: setup wizard", () => {
  it("step_documents_foundation points to /settings/modules/documents", () => {
    const step = WIZARD_STEPS.find((s) => s.id === "step_documents_foundation");
    expect(step).toBeDefined();
    expect(step?.routes).toEqual(["/settings/modules/documents"]);
    expect(step?.tasks).toHaveLength(1);
    expect(step?.tasks[0].route).toBe("/settings/modules/documents");
  });
});

describe("CAL: setup wizard addresses/locations consolidation", () => {
  it("step_company_addresses uses only /company/locations and one non-placeholder task", () => {
    const step = WIZARD_STEPS.find((s) => s.id === "step_company_addresses");
    expect(step).toBeDefined();
    expect(step?.routes).toEqual(["/company/locations"]);
    expect(step?.tasks).toHaveLength(1);
    expect(step?.tasks[0].id).toBe("task_company_addresses_locations");
    expect(step?.tasks[0].route).toBe("/company/locations");
    expect(step?.tasks[0].block_id).toBe("company_addresses_locations");
    expect(step?.tasks[0].placeholder_block).toBeUndefined();
  });
});

describe("getFlatWizardTasks", () => {
  it("liefert Tasks in Schritt-Reihenfolge", () => {
    const flat = getFlatWizardTasks();
    expect(flat.length).toBeGreaterThan(5);
    expect(flat[0].id).toBe("task_company_display_name_country");
    expect(flat.at(-1)?.id).toBe("task_templates_optional");
  });
});

describe("wizard navigation helpers", () => {
  it("getNextWizardTaskId / getPreviousWizardTaskId", () => {
    expect(getNextWizardTaskId("task_company_display_name_country")).toBe(
      "task_legal_entity_minimum",
    );
    expect(getPreviousWizardTaskId("task_legal_entity_minimum")).toBe(
      "task_company_display_name_country",
    );
    expect(getNextWizardTaskId("task_templates_optional")).toBeNull();
    expect(getPreviousWizardTaskId("task_company_display_name_country")).toBeNull();
  });

  it("getWizardTaskById / getWizardTaskIndex", () => {
    const task = getWizardTaskById("task_locale");
    expect(task?.block_id).toBe("app_locale");
    expect(getWizardTaskIndex("task_locale")).toBe(getFlatWizardTasks().findIndex((t) => t.id === "task_locale"));
    expect(getWizardTaskById("unknown")).toBeUndefined();
    expect(getWizardTaskIndex("unknown")).toBe(-1);
  });
});

describe("effort + auto blocks", () => {
  it("getWizardEffortLabel", () => {
    expect(getWizardEffortLabel(5)).toBe("short");
    expect(getWizardEffortLabel(10)).toBe("medium");
    expect(getWizardEffortLabel(20)).toBe("long");
  });
  it("isAutoEvaluatedBlock", () => {
    expect(isAutoEvaluatedBlock("bank_accounts")).toBe(true);
    expect(isAutoEvaluatedBlock("app_locale")).toBe(false);
  });
});

describe("wizard task resolution", () => {
  it("isWizardTaskDone: completed, skipped, auto block", () => {
    const task = getWizardTaskById("task_bank_account_minimum")!;
    const resolution = {
      completedTaskIds: new Set<string>(),
      skippedTaskIds: new Set<string>(),
      autoBlocks: { bank_accounts: true },
    };
    expect(isWizardTaskDone(task, resolution)).toBe(true);

    resolution.autoBlocks = { bank_accounts: false };
    resolution.completedTaskIds.add(task.id);
    expect(isWizardTaskDone(task, resolution)).toBe(true);

    resolution.completedTaskIds.clear();
    resolution.skippedTaskIds.add(task.id);
    expect(isWizardTaskDone(task, resolution)).toBe(true);
  });

  it("getFirstOpenWizardTaskId returns first incomplete task", () => {
    const flat = getFlatWizardTasks();
    const resolution = {
      completedTaskIds: new Set([flat[0].id, flat[1].id]),
      skippedTaskIds: new Set<string>(),
      autoBlocks: {},
    };
    expect(getFirstOpenWizardTaskId(resolution)).toBe(flat[2].id);
  });

  it("getFirstOpenWizardTaskId falls back to first task when all done", () => {
    const flat = getFlatWizardTasks();
    const resolution = {
      completedTaskIds: new Set(flat.map((t) => t.id)),
      skippedTaskIds: new Set<string>(),
      autoBlocks: {},
    };
    expect(getFirstOpenWizardTaskId(resolution)).toBe(flat[0].id);
  });
});

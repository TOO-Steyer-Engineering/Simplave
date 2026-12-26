import { describe, expect, it } from "vitest";
import { getWizardTaskById } from "@/lib/setup-wizard-registry";
import { buildWizardTaskResolution, getWizardTaskStatus } from "../setup-wizard-task-status";

describe("buildWizardTaskResolution", () => {
  it("builds sets from progress arrays", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: ["a"], skippedTaskIds: ["b"] },
      { bank_accounts: true },
    );
    expect(resolution.completedTaskIds.has("a")).toBe(true);
    expect(resolution.skippedTaskIds.has("b")).toBe(true);
    expect(resolution.autoBlocks.bank_accounts).toBe(true);
  });
});

describe("getWizardTaskStatus", () => {
  const bankTask = getWizardTaskById("task_bank_account_minimum")!;
  const localeTask = getWizardTaskById("task_locale")!;
  const taxTask = getWizardTaskById("task_tax_ids")!;

  it("returns skipped for skipped tasks", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: [], skippedTaskIds: [taxTask.id] },
      {},
    );
    expect(getWizardTaskStatus(taxTask, resolution)).toBe("skipped");
  });

  it("returns done for manually completed tasks", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: [localeTask.id], skippedTaskIds: [] },
      {},
    );
    expect(getWizardTaskStatus(localeTask, resolution)).toBe("done");
  });

  it("returns auto when block is auto-evaluated complete", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: [], skippedTaskIds: [] },
      { bank_accounts: true },
    );
    expect(getWizardTaskStatus(bankTask, resolution)).toBe("auto");
  });

  it("returns manual for open placeholder tasks", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: [], skippedTaskIds: [] },
      {},
    );
    expect(getWizardTaskStatus(localeTask, resolution)).toBe("manual");
  });

  it("prefers done over auto when both apply", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: [bankTask.id], skippedTaskIds: [] },
      { bank_accounts: true },
    );
    expect(getWizardTaskStatus(bankTask, resolution)).toBe("done");
  });

  it("prefers skipped over auto when both apply", () => {
    const resolution = buildWizardTaskResolution(
      { completedTaskIds: [], skippedTaskIds: [taxTask.id] },
      { company_tax_ids: true },
    );
    expect(getWizardTaskStatus(taxTask, resolution)).toBe("skipped");
  });
});

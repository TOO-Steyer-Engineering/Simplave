import { describe, expect, it } from "vitest";
import { validateMilestoneInput } from "@/lib/projects/project-milestone-input";

describe("validateMilestoneInput", () => {
  it("nimmt Titel und gültiges Datum an", () => {
    expect(validateMilestoneInput("Abnahme", "2026-09-30")).toBeNull();
  });

  it("weist leeren Titel zurück", () => {
    expect(validateMilestoneInput("  ", "2026-09-30")).toBe("TITLE_REQUIRED");
  });

  it("weist fehlende Fälligkeit zurück", () => {
    expect(validateMilestoneInput("Abnahme", "")).toBe("DUE_REQUIRED");
  });

  it("weist ungültiges Datum zurück", () => {
    expect(validateMilestoneInput("Abnahme", "2026-02-30")).toBe("INVALID_DATE");
  });
});

import { describe, expect, it } from "vitest";
import {
  employeeStatusI18nKey,
  normalizeEmployeeStatus,
} from "../employee-status";

describe("employee-status", () => {
  it("normalizes lowercase legacy values", () => {
    expect(normalizeEmployeeStatus("active")).toBe("ACTIVE");
    expect(normalizeEmployeeStatus("onboarding")).toBe("ONBOARDING");
  });

  it("falls back to ACTIVE for unknown values", () => {
    expect(normalizeEmployeeStatus("")).toBe("ACTIVE");
    expect(normalizeEmployeeStatus("unknown")).toBe("ACTIVE");
  });

  it("builds i18n keys for known statuses", () => {
    expect(employeeStatusI18nKey("ACTIVE")).toBe(
      "dashboard.personnel.hrCore.employees.status.ACTIVE",
    );
    expect(employeeStatusI18nKey("active")).toBe(
      "dashboard.personnel.hrCore.employees.status.ACTIVE",
    );
  });
});

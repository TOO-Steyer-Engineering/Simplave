import { describe, expect, it } from "vitest";
import { hasHrCoreManageRole, hasHrPlusStaffRole } from "../hr-roles";

describe("hasHrCoreManageRole", () => {
  it("erkennt admin, hr und office unabhängig von Großschreibung", () => {
    expect(hasHrCoreManageRole(["Admin"])).toBe(true);
    expect(hasHrCoreManageRole(["HR"])).toBe(true);
    expect(hasHrCoreManageRole(["office"])).toBe(true);
    expect(hasHrCoreManageRole(["IT/Admin"])).toBe(true);
  });

  it("lehnt Mitarbeiter ohne HR-Recht ab", () => {
    expect(hasHrCoreManageRole(["employee"])).toBe(false);
    expect(hasHrCoreManageRole([])).toBe(false);
  });
});

describe("hasHrPlusStaffRole", () => {
  it("lässt office nicht durch", () => {
    expect(hasHrPlusStaffRole(["office"])).toBe(false);
    expect(hasHrPlusStaffRole(["hr"])).toBe(true);
    expect(hasHrPlusStaffRole(["admin"])).toBe(true);
  });
});

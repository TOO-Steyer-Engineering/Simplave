import { describe, expect, it } from "vitest";
import {
  employeeDetailHref,
  employeeDetailTabFormId,
  isEmployeeDetailTab,
} from "../employee-detail-href";

describe("employeeDetailHref", () => {
  it("keeps the current tab in the URL", () => {
    expect(employeeDetailHref("abc", "pay")).toBe(
      "/dashboard/hr/hr-core-employees?employee=abc&tab=pay",
    );
  });

  it("falls back to core for unknown tabs", () => {
    expect(employeeDetailHref("abc", "unknown")).toBe(
      "/dashboard/hr/hr-core-employees?employee=abc",
    );
    expect(isEmployeeDetailTab("pay")).toBe(true);
    expect(isEmployeeDetailTab("nope")).toBe(false);
  });

  it("maps saveable tabs to form ids", () => {
    expect(employeeDetailTabFormId("core")).toBe("employee-detail-form-core");
    expect(employeeDetailTabFormId("documents")).toBeNull();
  });
});

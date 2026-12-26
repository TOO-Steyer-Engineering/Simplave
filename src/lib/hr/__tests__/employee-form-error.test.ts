import { describe, expect, it } from "vitest";
import { employeeFormErrorMessageKey } from "../employee-form-error";

describe("employeeFormErrorMessageKey", () => {
  it("maps duplicate personal numbers to the form i18n key", () => {
    expect(employeeFormErrorMessageKey("duplicate_employee_number")).toBe(
      "form.duplicateEmployeeNumber",
    );
  });

  it("leaves unknown codes to the caller", () => {
    expect(employeeFormErrorMessageKey("missing_name")).toBeNull();
    expect(employeeFormErrorMessageKey("")).toBeNull();
  });
});

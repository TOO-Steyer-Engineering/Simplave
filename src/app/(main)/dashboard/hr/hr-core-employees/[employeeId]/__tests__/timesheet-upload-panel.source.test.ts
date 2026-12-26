import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("HR timesheet upload panel wiring", () => {
  it("EmployeeDetailClient embeds TimesheetUploadPanel", () => {
    const src = readFileSync(
      "src/app/(main)/dashboard/hr/hr-core-employees/[employeeId]/EmployeeDetailClient.tsx",
      "utf8",
    );
    expect(src).toContain("TimesheetUploadPanel");
  });
});

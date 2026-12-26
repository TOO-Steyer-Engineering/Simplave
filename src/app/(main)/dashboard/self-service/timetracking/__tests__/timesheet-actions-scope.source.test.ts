import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("timesheet actions scope/paper", () => {
  const src = readFileSync(
    "src/app/(main)/dashboard/self-service/timetracking/actions.ts",
    "utf8",
  );
  it("exportiert Paper-Upload und Scope", () => {
    expect(src).toContain("uploadSignedTimesheetPaperAction");
    expect(src).toContain("scope_key");
    expect(src).toContain("mirrorTimesheetToPersonalakte");
  });
});

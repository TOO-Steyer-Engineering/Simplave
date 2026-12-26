/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/dashboard/self-service/timetracking");

describe("timetracking work-line booking", () => {
  it("reicht p_project_work_line_id in Manual-Dialog und Punch", () => {
    const manual = readFileSync(join(dir, "ManualTimeEntryDialog.tsx"), "utf8");
    const punch = readFileSync(join(dir, "PunchClockClient.tsx"), "utf8");
    expect(manual).toContain("p_project_work_line_id");
    expect(manual).toContain("manualEntry.workLine");
    expect(punch).toContain("p_project_work_line_id");
    expect(punch).toContain("${SP}.noWorkLine");
  });
});

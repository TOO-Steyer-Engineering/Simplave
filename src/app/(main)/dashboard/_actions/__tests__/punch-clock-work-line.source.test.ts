/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("punch-clock work line param", () => {
  it("reicht p_project_work_line_id an Switch und Manual", () => {
    const src = readFileSync(
      join(process.cwd(), "src/app/(main)/dashboard/_actions/punch-clock.ts"),
      "utf8",
    );
    expect(src).toContain("p_project_work_line_id");
    expect(src).toMatch(/punchSwitchSegment\([\s\S]*workLineId/);
  });
});

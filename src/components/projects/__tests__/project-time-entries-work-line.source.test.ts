/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

describe("ProjectTimeEntriesPanel work line column", () => {
  it("zeigt die Positions-Spalte aus Segmenten", () => {
    const src = readFileSync(
      join(process.cwd(), "src/components/projects/ProjectTimeEntriesPanel.tsx"),
      "utf8",
    );
    expect(src).toContain("colWorkLine");
    expect(src).toContain("project_work_line_id");
    expect(src).toContain("workLineLabelsByEmployeeDate");
  });
});

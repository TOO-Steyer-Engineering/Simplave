/** @vitest-environment node */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/components/projects/ProjectTimelineScaleHeader.tsx"),
  "utf8",
);

describe("ProjectTimelineScaleHeader", () => {
  it("nutzt die grobe Jahr-/Quartals-Achse statt nur Monatsnamen", () => {
    expect(src).toContain("buildTimelineScaleOverview");
    expect(src).toContain("overview.grain");
    expect(src).toContain("overview.years");
    expect(src).toContain("overview.quarters");
  });
});

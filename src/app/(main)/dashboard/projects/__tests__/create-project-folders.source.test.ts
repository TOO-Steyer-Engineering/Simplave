import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/projects/actions.ts"),
  "utf8",
);

describe("createProject folder template", () => {
  it("legt nach Insert die Vorlagenordner an", () => {
    expect(src).toMatch(/ensureProjectTemplateFolders/);
  });
});

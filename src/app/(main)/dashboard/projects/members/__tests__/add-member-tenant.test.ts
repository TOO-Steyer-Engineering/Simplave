import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/projects/members/actions.ts"),
  "utf8",
);

describe("addProjectMember tenant", () => {
  it("schreibt in den effektiven Mandanten, nicht profiles.tenant_id", () => {
    expect(src).toContain("resolveEffectiveTenantId");
    expect(src).not.toMatch(/\.from\("profiles"\)[\s\S]*select\("tenant_id"\)/);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const pageSrc = readFileSync(
  join(process.cwd(), "src/app/(main)/dashboard/projects/page.tsx"),
  "utf8",
);

describe("projects hub AI drafts tenant", () => {
  it("lädt Atlas-Entwürfe mit resolveEffectiveTenantId, nicht profiles.tenant_id", () => {
    expect(pageSrc).toContain('from "@/lib/server/request-context"');
    expect(pageSrc).toContain("resolveEffectiveTenantId");
    expect(pageSrc).toContain('getAiDraftViews(supabase, tenantId, "project_risk")');
    expect(pageSrc).not.toMatch(
      /\.from\("profiles"\)[\s\S]*select\("tenant_id"\)[\s\S]*AiProjectRiskPanel/,
    );
  });
});

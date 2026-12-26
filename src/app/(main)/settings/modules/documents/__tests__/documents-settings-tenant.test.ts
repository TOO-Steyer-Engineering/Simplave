import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const dir = join(process.cwd(), "src/app/(main)/settings/modules/documents");
const page = readFileSync(join(dir, "page.tsx"), "utf8");
const actions = readFileSync(join(dir, "actions.ts"), "utf8");

describe("documents settings tenant", () => {
  it("lädt tenant_settings für den effektiven Mandanten, nicht profiles.tenant_id", () => {
    expect(page).toContain("resolveEffectiveTenantId");
    expect(page).not.toMatch(/\.from\("profiles"\)[\s\S]*select\("tenant_id"\)/);
  });

  it("speichert tenant_settings für den effektiven Mandanten, nicht profiles.tenant_id", () => {
    expect(actions).toContain("resolveEffectiveTenantId");
    expect(actions).not.toMatch(/\.from\("profiles"\)[\s\S]*select\("tenant_id"\)/);
  });
});

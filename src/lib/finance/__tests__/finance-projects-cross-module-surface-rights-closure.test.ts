import { describe, expect, it } from "vitest";
import { FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_REGISTRY } from "@/lib/finance/finance-projects-cross-module-surface-rights-closure-scope";

describe("cross-module surface → role → rights closure (11)", () => {
  it("keeps a non-empty typed registry with evidence paths on every row", () => {
    expect(FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_REGISTRY.length).toBeGreaterThanOrEqual(10);
    for (const row of FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_REGISTRY) {
      expect(row.evidencePaths.length, row.id).toBeGreaterThan(0);
      expect(row.surfaceName.length).toBeGreaterThan(0);
      expect(row.routeOrPath.length).toBeGreaterThan(0);
    }
  });
});

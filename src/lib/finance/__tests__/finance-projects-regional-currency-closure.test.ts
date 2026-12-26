import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE_BLOCKS } from "@/lib/finance/finance-projects-regional-currency-closure-scope";

const ROOT = resolve(__dirname, "../../../..");

describe("finance + projects regional / currency closure (10)", () => {
  it("exposes a non-empty RC-10 registry", () => {
    expect(FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE_BLOCKS.length).toBeGreaterThan(0);
  });

  it("does not reintroduce silent EUR fallback for primary display currency on audited commercials surfaces", () => {
    const paths = [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx",
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectAdminDashboard.tsx",
      "src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx",
    ] as const;
    const forbidden = /\?\?\s*["']EUR["']/;
    for (const rel of paths) {
      const src = readFileSync(resolve(ROOT, rel), "utf8");
      expect(src, rel).not.toMatch(forbidden);
    }
  });

  it("ProjectFinanceTrackingOverview uses tenant default for KPI currency fallback", () => {
    const abs = resolve(
      ROOT,
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx"
    );
    const src = readFileSync(abs, "utf8");
    expect(src).toContain("invoices[0]?.currency_code ?? regionalSettings.defaultCurrencyCode");
  });

  it("ProjectAdminDashboard uses tenant default for KPI currency fallback", () => {
    const abs = resolve(
      ROOT,
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectAdminDashboard.tsx"
    );
    const src = readFileSync(abs, "utf8");
    expect(src).toContain("regionalSettings.defaultCurrencyCode");
    expect(src).not.toMatch(/\?\?\s*["']EUR["']/);
  });
});

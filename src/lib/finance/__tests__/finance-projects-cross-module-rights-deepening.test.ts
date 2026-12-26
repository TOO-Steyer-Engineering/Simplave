import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_REGISTRY } from "@/lib/finance/finance-projects-cross-module-rights-deepening-scope";

const ROOT = resolve(__dirname, "../../../..");

function src(rel: string): string {
  return readFileSync(resolve(ROOT, rel), "utf8");
}

describe("Post-Closure 11a — Cross-module rights deepening", () => {
  it("Registry deckt die drei JSON-Surface-Gruppen XRM-11A-01 … XRM-11A-03 ab", () => {
    const groups = new Set(FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_REGISTRY.map((r) => r.surfaceGroup));
    expect(groups.has("XRM-11A-01")).toBe(true);
    expect(groups.has("XRM-11A-02")).toBe(true);
    expect(groups.has("XRM-11A-03")).toBe(true);
    expect(FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING_REGISTRY.length).toBe(17);
  });

  describe("XRM-11A-01: Finance listen- und exportnahe Surfaces", () => {
    it.each([
      ["src/app/(main)/dashboard/finance/invoices/page.tsx", /requireFinanceRead/],
      ["src/app/(main)/dashboard/finance/customers/page.tsx", /requireFinanceRead/],
      ["src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx", /requireFinanceRead/],
      ["src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/page.tsx", /requireFinanceRead/],
    ] as const)("Seite %s nutzt Finance-Read-Guard", (rel, pat) => {
      expect(src(rel), rel).toMatch(pat);
    });

    it("Receivables-Alias leitet auf kanonische Plus-Route um", () => {
      const alias = src("src/app/(main)/dashboard/finance/receivables-analytics/page.tsx");
      expect(alias).toMatch(/redirect\(/);
      expect(alias).toContain("Routes.finance.receivablesAnalytics");
    });

    it("Kanonische Receivables-Analytics: Finance-Read und Finance-Plus-Addon", () => {
      const page = src("src/app/(main)/dashboard/finance/finance-plus-receivables-analytics/page.tsx");
      expect(page).toMatch(/requireFinanceRead/);
      expect(page).toMatch(/requireAddonAccess\(\s*["']finance_plus["']\s*\)/);
    });
  });

  describe("XRM-11A-02: Projects reports / Plus", () => {
    it("Reports-Hub nutzt requireProjectsRead", () => {
      const page = src("src/app/(main)/dashboard/projects/reports/page.tsx");
      expect(page).toMatch(/requireProjectsRead/);
    });

    it.each([
      "src/app/(main)/dashboard/projects/reports/status/page.tsx",
      "src/app/(main)/dashboard/projects/reports/milestones/page.tsx",
      "src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx",
    ])("Server-Report %s nutzt requireProjectsRead", (rel) => {
      expect(src(rel), rel).toMatch(/requireProjectsRead/);
    });

    // Projects+ ist entfallen — diese Reports gehören zur Standard-Lizenz und
    // dürfen kein Lizenz-Gate mehr tragen (nur noch projects.read über den Hub).
    it.each([
      "src/app/(main)/dashboard/projects/reports/kpi-cockpit/page.tsx",
      "src/app/(main)/dashboard/projects/reports/heatmaps/page.tsx",
      "src/app/(main)/dashboard/projects/reports/snapshots/page.tsx",
    ])("Report %s ist ohne Plus-Gate erreichbar", (rel) => {
      expect(src(rel), rel).not.toMatch(/ProjectsPlus/);
    });
  });

  describe("XRM-11A-03: Cross-module CTAs / Journeys", () => {
    it("Commercials verlinkt Budget-vs-Actual mit projectId", () => {
      const page = src("src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx");
      expect(page).toMatch(/requireProjectsRead/);
      expect(page).toContain("Routes.finance.budgetVsActual");
      expect(page).toContain("encodeURIComponent(projectId)");
    });

    it("Documents Hub verweist auf document-registry mit requireFinanceRead", () => {
      const hub = src("src/app/(main)/dashboard/finance/documents/page.tsx");
      expect(hub).toMatch(/requireFinanceRead/);
      expect(hub).toContain("Routes.finance.documentRegistry");
      const reg = src("src/app/(main)/dashboard/finance/document-registry/page.tsx");
      expect(reg).toMatch(/requireFinanceRead/);
    });

    it("Partners Hub verlinkt Kunden und Lieferanten", () => {
      const page = src("src/app/(main)/dashboard/finance/partners/page.tsx");
      expect(page).toMatch(/requireFinanceRead/);
      expect(page).toContain("Routes.finance.customers");
      expect(page).toContain("Routes.finance.vendors");
    });

    it("Rechnungs-Client enthält Export-Deep-Links unter invoices", () => {
      const client = src("src/app/(main)/dashboard/finance/invoices/FinanceInvoicesClient.tsx");
      expect(client).toContain("Routes.finance.invoices");
      expect(client).toContain("/export.csv");
    });

    it("Routes.receivablesAnalyticsAlias entspricht JSON-Kurzpfad", () => {
      expect(Routes.finance.receivablesAnalyticsAlias).toBe("/dashboard/finance/receivables-analytics");
    });
  });
});

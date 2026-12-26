import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { mapProjectPathToTab } from "@/lib/nav/arni-menu-ia";
import { PARTNER_L3_LEGACY_ROUTES } from "@/lib/nav/module-hub-tabs";
import { getShellHubDefinition } from "@/lib/navigation/shell-hub-definitions";
import { buildProjectAdminDeepLinks } from "@/lib/projects/project-admin-dashboard";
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
      // Kundenliste lebt im Partner-Hub (Tab "customers"); das Panel trägt den Guard.
      ["src/app/(main)/dashboard/finance/customers/FinanceCustomersListPanel.tsx", /requireFinanceRead/],
      ["src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx", /requireFinanceRead/],
      ["src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/page.tsx", /requireFinanceRead/],
    ] as const)("Seite %s nutzt Finance-Read-Guard", (rel, pat) => {
      expect(src(rel), rel).toMatch(pat);
    });

    it("Legacy-Kundenliste leitet in den Partner-Hub um", () => {
      const legacy = src("src/app/(main)/dashboard/finance/customers/page.tsx");
      expect(legacy).toMatch(/redirect\(/);
      expect(legacy).toContain('partnerCanonicalHref("customers")');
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
    it("Reports-Hub leitet auf den Status-Report um, der requireProjectsRead nutzt", () => {
      const page = src("src/app/(main)/dashboard/projects/reports/page.tsx");
      expect(page).toContain('redirectShellHubLanding("projects.reports")');
      expect(getShellHubDefinition("projects.reports")?.defaultRoute).toBe(Routes.projects.reportsStatus);
      expect(src("src/app/(main)/dashboard/projects/reports/status/page.tsx")).toMatch(/requireProjectsRead/);
    });

    it.each([
      "src/app/(main)/dashboard/projects/reports/status/page.tsx",
      "src/app/(main)/dashboard/projects/reports/milestones/page.tsx",
    ])("Server-Report %s nutzt requireProjectsRead", (rel) => {
      expect(src(rel), rel).toMatch(/requireProjectsRead/);
    });

    it("Budget vs. Ist leitet auf die Finanz-Seite um, die requireFinanceRead nutzt", () => {
      const alias = src("src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx");
      expect(alias).toMatch(/redirect\(\s*Routes\.finance\.budgetVsActual\s*\)/);
      expect(src("src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx")).toMatch(/requireFinanceRead/);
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
    it("Commercials (Projekt-Tab Admin) verlinkt Budget-vs-Actual mit projectId", () => {
      const projectId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
      const legacy = src("src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx");
      expect(legacy).toContain("legacyProjectPathToCanonical");
      expect(mapProjectPathToTab(`/dashboard/projects/${projectId}/commercials`, projectId)).toEqual({ tab: "admin" });

      const projectPage = src("src/app/(main)/dashboard/projects/[projectId]/page.tsx");
      expect(projectPage).toMatch(/async function AdminPanel[\s\S]*?requireProjectsRead[\s\S]*?<ProjectAdminDashboard/);

      const links = buildProjectAdminDeepLinks({ projectId, scenarioId: null, yearMonth: "2026-12" });
      expect(links.financeBvA.startsWith(`${Routes.finance.budgetVsActual}?`)).toBe(true);
      expect(new URL(links.financeBvA, "https://x.example").searchParams.get("projectId")).toBe(projectId);
    });

    it("Documents Hub verweist auf document-registry mit requireFinanceRead", () => {
      const hub = src("src/app/(main)/dashboard/finance/documents/page.tsx");
      expect(hub).toMatch(/requireFinanceRead/);
      expect(src("src/lib/finance/documents-hub-table-rows.ts")).toContain("Routes.finance.documentRegistry");
      const reg = src("src/app/(main)/dashboard/finance/document-registry/page.tsx");
      expect(reg).toMatch(/requireFinanceRead/);
    });

    it("Partners Hub zeigt Kunden und Lieferanten, jeweils mit requireFinanceRead", () => {
      const page = src("src/app/(main)/dashboard/finance/partners/page.tsx");
      expect(page).toContain("<FinanceCustomersListPanel");
      expect(page).toContain("<FinanceVendorsListPanel");
      expect(src("src/app/(main)/dashboard/finance/customers/FinanceCustomersListPanel.tsx")).toMatch(/requireFinanceRead/);
      expect(src("src/app/(main)/dashboard/finance/finance-core-vendors/FinanceVendorsListPanel.tsx")).toMatch(/requireFinanceRead/);
      expect(PARTNER_L3_LEGACY_ROUTES.customers).toBe(Routes.finance.customers);
      expect(PARTNER_L3_LEGACY_ROUTES.vendors).toBe(Routes.finance.vendors);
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

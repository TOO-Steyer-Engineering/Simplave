import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { mapProjectPathToTab } from "@/lib/nav/arni-menu-ia";
import { PARTNER_L3_LEGACY_ROUTES } from "@/lib/nav/module-hub-tabs";
import { buildProjectAdminDeepLinks } from "@/lib/projects/project-admin-dashboard";
import { FINANCE_PROJECTS_E2E_CORE_FLOWS_SMOKE_REGISTRY } from "@/lib/finance/finance-projects-end-to-end-core-flows-smoke-scope";

const ROOT = resolve(__dirname, "../../../..");

function src(rel: string): string {
  return readFileSync(resolve(ROOT, rel), "utf8");
}

describe("E2E core flows smoke (closure 12)", () => {
  it("registry lists all six JSON must_smoke_core_flows ids", () => {
    const ids = new Set(FINANCE_PROJECTS_E2E_CORE_FLOWS_SMOKE_REGISTRY.map((r) => r.flowId));
    expect(ids.has("SMOKE-FP-01")).toBe(true);
    expect(ids.has("SMOKE-FP-02")).toBe(true);
    expect(ids.has("SMOKE-FN-01")).toBe(true);
    expect(ids.has("SMOKE-FN-02")).toBe(true);
    expect(ids.has("SMOKE-EX-01")).toBe(true);
    expect(ids.has("SMOKE-CR-01")).toBe(true);
  });

  describe("SMOKE-FP-01: Projects Hub -> Commercials -> BvA / Budget-Forecast", () => {
    it("uses canonical routes for hub, commercials, BvA query and budget-forecast", () => {
      const projectId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
      expect(Routes.projects.root).toBe("/dashboard/projects");
      expect(Routes.projects.projectCommercials(projectId)).toBe(`/dashboard/projects/${projectId}/commercials`);
      expect(Routes.projects.projectCommercialsBudget(projectId)).toBe(
        `/dashboard/projects/${projectId}/commercials/budget-forecast`
      );
      const bva = `${Routes.finance.budgetVsActual}?projectId=${encodeURIComponent(projectId)}`;
      expect(bva).toContain("/dashboard/finance/budget-vs-actual");
      expect(bva).toContain("projectId=");

      // Commercials ist der Projekt-Tab "admin"; die Projektseite prüft projects.read.
      expect(mapProjectPathToTab(`/dashboard/projects/${projectId}/commercials`, projectId)).toEqual({ tab: "admin" });
      const projectPage = src("src/app/(main)/dashboard/projects/[projectId]/page.tsx");
      expect(projectPage).toMatch(/async function AdminPanel[\s\S]*?requireProjectsRead[\s\S]*?<ProjectAdminDashboard/);
      const links = buildProjectAdminDeepLinks({ projectId, scenarioId: null, yearMonth: "2026-12" });
      expect(links.financeBvA).toContain(`${Routes.finance.budgetVsActual}?`);
      expect(links.financeBvA).toContain(`projectId=${projectId}`);
      expect(links.budgetForecast).toBe(Routes.projects.projectCommercialsBudget(projectId));
    });
  });

  describe("SMOKE-FP-02: Project Work -> Abnahmen", () => {
    it("exposes abnahmen route with projects read guard", () => {
      const projectId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
      const path = `/dashboard/projects/${projectId}/work/abnahmen`;
      expect(path).toMatch(/\/work\/abnahmen$/);
      const legacy = src("src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx");
      expect(legacy).toContain("legacyProjectPathToCanonical");
      // Ziel ist die Projektseite; sie prüft projects.read vor jedem Tab.
      const projectPage = src("src/app/(main)/dashboard/projects/[projectId]/page.tsx");
      expect(projectPage).toMatch(/export default async function ProjectDetailPage[\s\S]*?requireProjectsRead/);
    });
  });

  describe("SMOKE-FN-01: Finance -> Documents Hub -> document paths", () => {
    it("maps hub tiles to Routes.finance document-family paths", () => {
      expect(src("src/app/(main)/dashboard/finance/documents/page.tsx")).toMatch(/requireFinanceRead/);
      // Kacheln/Zeilen des Hubs kommen aus documents-hub-table-rows.
      const page = src("src/lib/finance/documents-hub-table-rows.ts");
      expect(page).toContain("Routes.finance.documents");
      expect(page).toContain("/inbox");
      expect(page).toContain("Routes.finance.documentRegistry");
      expect(page).toContain("Routes.finance.expenseReceipts");
      expect(page).toContain("Routes.finance.receipts");
      expect(page).toContain("Routes.finance.paymentConfirmations");
      expect(page).toContain("Routes.finance.proformaInvoices");
      expect(page).toContain("Routes.finance.deliveryNotes");
      expect(Routes.finance.documentRegistry).toBe("/dashboard/finance/document-registry");
    });
  });

  describe("SMOKE-FN-02: Finance -> Partners -> Customers / Vendors", () => {
    it("links partners hub tiles to customers and vendors routes", () => {
      const page = src("src/app/(main)/dashboard/finance/partners/page.tsx");
      expect(page).toContain("<FinanceCustomersListPanel");
      expect(page).toContain("<FinanceVendorsListPanel");
      expect(src("src/app/(main)/dashboard/finance/customers/FinanceCustomersListPanel.tsx")).toMatch(/requireFinanceRead/);
      expect(src("src/app/(main)/dashboard/finance/finance-core-vendors/FinanceVendorsListPanel.tsx")).toMatch(/requireFinanceRead/);
      expect(PARTNER_L3_LEGACY_ROUTES.customers).toBe(Routes.finance.customers);
      expect(PARTNER_L3_LEGACY_ROUTES.vendors).toBe(Routes.finance.vendors);
      expect(Routes.finance.customers).toBe("/dashboard/finance/customers");
      expect(Routes.finance.vendors).toContain("finance-core-vendors");
    });
  });

  describe("SMOKE-EX-01: three critical export paths (Open Items, Payments, Projects CSV)", () => {
    const EXPORT_FILES = [
      "src/app/(main)/dashboard/finance/open-items/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/payments/export.csv/route.ts",
      "src/app/(main)/dashboard/projects/export.csv/route.ts",
    ] as const;

    it("gates each export GET with requireAnyPermissionOr403 and auth check", () => {
      for (const rel of EXPORT_FILES) {
        const body = src(rel);
        expect(body, rel).toMatch(/requireAnyPermissionOr403/);
        expect(body, rel).toMatch(/\.auth\.getUser\(\)/);
      }
    });
  });

  describe("SMOKE-CR-01: Commercials -> Finance Budget-vs-Actual", () => {
    it("keeps BvA deep-link with projectId and finance page gated", () => {
      const projectId = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
      const links = buildProjectAdminDeepLinks({ projectId, scenarioId: "s1", yearMonth: "2026-12" });
      const url = new URL(links.financeBvA, "https://x.example");
      expect(url.pathname).toBe(Routes.finance.budgetVsActual);
      expect(url.searchParams.get("projectId")).toBe(projectId);
      expect(src("src/lib/projects/project-admin-dashboard.ts")).toContain("Routes.finance.budgetVsActual");

      const bva = src("src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx");
      expect(bva).toMatch(/requireFinanceRead/);
    });
  });
});

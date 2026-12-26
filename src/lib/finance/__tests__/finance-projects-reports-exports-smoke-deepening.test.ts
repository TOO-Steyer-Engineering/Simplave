import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { Routes } from "@/lib/routes";
import { FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_REGISTRY } from "@/lib/finance/finance-projects-reports-exports-smoke-deepening-scope";

const ROOT = resolve(__dirname, "../../../..");

function src(rel: string): string {
  return readFileSync(resolve(ROOT, rel), "utf8");
}

describe("Post-Closure 03a — Reports/Exports smoke deepening", () => {
  it("registry covers alle JSON path_group ids RPT-03A-01 … RPT-03A-05", () => {
    const groups = new Set(FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_REGISTRY.map((r) => r.pathGroup));
    expect(groups.has("RPT-03A-01")).toBe(true);
    expect(groups.has("RPT-03A-02")).toBe(true);
    expect(groups.has("RPT-03A-03")).toBe(true);
    expect(groups.has("RPT-03A-04")).toBe(true);
    expect(groups.has("RPT-03A-05")).toBe(true);
  });

  describe("RPT-03A-01: Invoice list exports", () => {
    const files = [
      "src/app/(main)/dashboard/finance/invoices/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/invoices/export-excel.csv/route.ts",
      "src/app/(main)/dashboard/finance/invoices/items-export.csv/route.ts",
      "src/app/(main)/dashboard/finance/invoices/items-export-excel.csv/route.ts",
    ] as const;

    it("gates each GET with requireAnyPermissionOr403 and auth", () => {
      for (const rel of files) {
        const body = src(rel);
        expect(body, rel).toMatch(/requireAnyPermissionOr403/);
        expect(body, rel).toMatch(/\.auth\.getUser\(\)/);
      }
    });

    it("FinanceInvoicesClient verlinkt alle vier Export-Pfade unter Routes.finance.invoices", () => {
      const client = src("src/app/(main)/dashboard/finance/invoices/FinanceInvoicesClient.tsx");
      expect(client).toContain("Routes.finance.invoices");
      expect(client).toContain("/export.csv");
      expect(client).toContain("/export-excel.csv");
      expect(client).toContain("/items-export.csv");
      expect(client).toContain("/items-export-excel.csv");
    });
  });

  describe("RPT-03A-02: Customers exports", () => {
    const files = [
      "src/app/(main)/dashboard/finance/customers/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/customers/export-excel.csv/route.ts",
    ] as const;

    it("gates each GET with requireAnyPermissionOr403 and auth", () => {
      for (const rel of files) {
        const body = src(rel);
        expect(body, rel).toMatch(/requireAnyPermissionOr403/);
        expect(body, rel).toMatch(/\.auth\.getUser\(\)/);
      }
    });

    it("FinanceCustomersClient verlinkt beide Export-Pfade", () => {
      const client = src("src/app/(main)/dashboard/finance/customers/FinanceCustomersClient.tsx");
      expect(client).toContain("Routes.finance.customers");
      expect(client).toContain("/export.csv");
      expect(client).toContain("/export-excel.csv");
    });
  });

  describe("RPT-03A-03: Projects reports", () => {
    it("status, milestones pages nutzen requireProjectsRead; budget-vs-ist leitet auf geschützte Finanz-Seite", () => {
      for (const rel of [
        "src/app/(main)/dashboard/projects/reports/status/page.tsx",
        "src/app/(main)/dashboard/projects/reports/milestones/page.tsx",
      ]) {
        expect(src(rel), rel).toMatch(/requireProjectsRead/);
      }
      const alias = src("src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx");
      expect(alias).toMatch(/redirect\(\s*Routes\.finance\.budgetVsActual\s*\)/);
      expect(src("src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx")).toMatch(/requireFinanceRead/);
    });

    // Projects+ ist entfallen: kpi-cockpit, heatmaps und snapshots sind Standard.
    it("kpi-cockpit, heatmaps, snapshots tragen kein Plus-Gate mehr", () => {
      for (const rel of [
        "src/app/(main)/dashboard/projects/reports/heatmaps/page.tsx",
        "src/app/(main)/dashboard/projects/reports/kpi-cockpit/page.tsx",
        "src/app/(main)/dashboard/projects/reports/snapshots/page.tsx",
      ]) {
        expect(src(rel), rel).not.toMatch(/ProjectsPlus/);
      }
    });
  });

  describe("RPT-03A-04: Vendor run exports (produktiv unter finance-core-vendor-payment-runs)", () => {
    it("export.json und export.xml sind mit Finance-Permission und Session geschützt", () => {
      for (const rel of [
        "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.json/route.ts",
        "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.xml/route.ts",
      ]) {
        const body = src(rel);
        expect(body, rel).toMatch(/requireAnyPermissionOr403/);
        expect(body, rel).toMatch(/\.auth\.getUser\(\)/);
      }
    });

    it("Detail-Client verweist auf export.json und export.xml relativ zum Run", () => {
      const client = src(
        "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/VendorPaymentRunDetailClient.tsx"
      );
      expect(client).toContain("/export.json");
      expect(client).toContain("/export.xml");
      expect(client).toContain("Routes.finance.vendorPaymentRun");
    });

    it("Routes.vendorPaymentRun entspricht finance-core-Pfad (JSON-Abweichung vendor-payment-runs)", () => {
      expect(Routes.finance.vendorPaymentRuns).toBe("/dashboard/finance/finance-core-vendor-payment-runs");
      expect(Routes.finance.vendorPaymentRun("RUN1")).toBe(
        "/dashboard/finance/finance-core-vendor-payment-runs/RUN1"
      );
    });

    it("Post-03b: Alias-Routen vendor-payment-runs/.../export.{json,xml} leiten per 308 um", () => {
      const jsonAlias = src("src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.json/route.ts");
      expect(jsonAlias).toMatch(/NextResponse\.redirect/);
      expect(jsonAlias).toContain("Routes.finance.vendorPaymentRun");
      const xmlAlias = src("src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.xml/route.ts");
      expect(xmlAlias).toMatch(/NextResponse\.redirect/);
      expect(xmlAlias).toContain("Routes.finance.vendorPaymentRun");
    });
  });

  describe("RPT-03A-05: Invoice PDF export", () => {
    it("export.pdf route verlangt angemeldeten User und Finance-Permission wie CSV-Exporte", () => {
      const body = src("src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts");
      expect(body).toMatch(/\.auth\.getUser\(\)/);
      expect(body).toMatch(/requireAnyPermissionOr403/);
    });

    it("Rechnungsdetail-Seite bietet Link zu export.pdf", () => {
      const page = src("src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx");
      expect(page).toContain("/export.pdf");
      expect(page).toContain("Routes.finance.invoice");
    });
  });
});

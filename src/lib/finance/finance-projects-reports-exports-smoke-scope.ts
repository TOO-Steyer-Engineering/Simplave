/**
 * Closure 03/13 — Smoke-Scope: kritische Reports- und Export-Pfade (Evidence + Priorität).
 * Quelle: `finance_projects_closure_03_of_13_smoke_matrix_reports_exports.json` (SMK-03-03).
 * Audit-/Closure-Prep only.
 */

export type SmokeCriticality = "kritisch" | "hoch" | "mittel" | "niedrig";

export type SmokeStatus =
  | "nachgewiesen"
  | "teilweise nachgewiesen"
  | "nur route vorhanden"
  | "nur page vorhanden"
  | "lokal pruefbar"
  | "remote/betrieblich noetig"
  | "offen"
  | "nicht im Abschlussscope";

export type SmokeRisk = "niedrig" | "mittel" | "hoch" | "kritisch";

export type ReportsExportsSmokeRow = {
  readonly surfaceName: string;
  readonly area: string;
  readonly routeOrPath: string;
  readonly surfaceType: "route.ts" | "page.tsx";
  readonly criticality: SmokeCriticality;
  readonly priorityRank: number;
  readonly evidencePaths: readonly string[];
};

/**
 * Priorität 1 = höchste kritische Smoke-Reihenfolge (JSON: nachvollziehbare Begründung).
 * Vollständige Matrix-Spalten in `FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_MATRIX.md`.
 */
export const FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_ROWS: readonly ReportsExportsSmokeRow[] = [
  {
    surfaceName: "Open Items CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/open-items/export.csv",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 1,
    evidencePaths: [
      "src/app/(main)/dashboard/finance/open-items/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/open-items/page.tsx",
    ],
  },
  {
    surfaceName: "Open Items Bulk Export POST",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/open-items/bulk-export",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 2,
    evidencePaths: [
      "src/app/(main)/dashboard/finance/open-items/bulk-export/route.ts",
      "src/app/(main)/dashboard/finance/open-items/FinanceOpenItemsClient.tsx",
    ],
  },
  {
    surfaceName: "Payments CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/payments/export.csv",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 3,
    evidencePaths: ["src/app/(main)/dashboard/finance/payments/export.csv/route.ts", "src/app/(main)/dashboard/finance/payments/page.tsx"],
  },
  {
    surfaceName: "Payments Excel-CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/payments/export-excel.csv",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 4,
    evidencePaths: ["src/app/(main)/dashboard/finance/payments/export-excel.csv/route.ts", "src/app/(main)/dashboard/finance/payments/page.tsx"],
  },
  {
    surfaceName: "Accounts Payable CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/finance-core-accounts-payable/export.csv",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 5,
    evidencePaths: [
      "src/app/(main)/dashboard/finance/finance-core-accounts-payable/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx",
    ],
  },
  {
    surfaceName: "Invoices CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/invoices/export.csv",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 6,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/export.csv/route.ts", "src/app/(main)/dashboard/finance/invoices/page.tsx"],
  },
  {
    surfaceName: "Invoices Excel-CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/invoices/export-excel.csv",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 7,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/export-excel.csv/route.ts"],
  },
  {
    surfaceName: "Invoice Items CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/invoices/items-export.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 8,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/items-export.csv/route.ts"],
  },
  {
    surfaceName: "Invoice Items Excel-CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/invoices/items-export-excel.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 9,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/items-export-excel.csv/route.ts"],
  },
  {
    surfaceName: "Customers CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/customers/export.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 10,
    evidencePaths: ["src/app/(main)/dashboard/finance/customers/export.csv/route.ts"],
  },
  {
    surfaceName: "Customers Excel-CSV Export",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/customers/export-excel.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 11,
    evidencePaths: ["src/app/(main)/dashboard/finance/customers/export-excel.csv/route.ts"],
  },
  {
    surfaceName: "Receivables Plus Analytics CSV",
    area: "Finance CSV-Exporte",
    routeOrPath: "/dashboard/finance/finance-plus-receivables-analytics/export.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 12,
    evidencePaths: [
      "src/app/(main)/dashboard/finance/finance-plus-receivables-analytics/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/finance-plus-receivables-analytics/page.tsx",
    ],
  },
  {
    surfaceName: "Invoice PDF Export",
    area: "Finance PDF-Exporte",
    routeOrPath: "/dashboard/finance/invoices/[invoiceId]/export.pdf",
    surfaceType: "route.ts",
    criticality: "kritisch",
    priorityRank: 13,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts", "src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx"],
  },
  {
    surfaceName: "Invoice Mailto Redirect",
    area: "Finance (Deep-Link)",
    routeOrPath: "/dashboard/finance/invoices/[invoiceId]/mailto",
    surfaceType: "route.ts",
    criticality: "mittel",
    priorityRank: 14,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/[invoiceId]/mailto/route.ts"],
  },
  {
    surfaceName: "Vendor Payment Run JSON Export",
    area: "Finance technische Exporte",
    routeOrPath: "/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.json",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 15,
    evidencePaths: ["src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.json/route.ts"],
  },
  {
    surfaceName: "Vendor Payment Run XML Export",
    area: "Finance technische Exporte",
    routeOrPath: "/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.xml",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 16,
    evidencePaths: ["src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/[runId]/export.xml/route.ts"],
  },
  {
    surfaceName: "Projects Liste CSV",
    area: "Projects CSV-Exporte",
    routeOrPath: "/dashboard/projects/export.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 17,
    evidencePaths: ["src/app/(main)/dashboard/projects/export.csv/route.ts", "src/app/(main)/dashboard/projects/list/ProjectsListClient.tsx"],
  },
  {
    surfaceName: "Projects Liste Excel-CSV",
    area: "Projects CSV-Exporte",
    routeOrPath: "/dashboard/projects/export-excel.csv",
    surfaceType: "route.ts",
    criticality: "hoch",
    priorityRank: 18,
    evidencePaths: ["src/app/(main)/dashboard/projects/export-excel.csv/route.ts"],
  },
  {
    surfaceName: "Reports Hub",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports",
    surfaceType: "page.tsx",
    criticality: "hoch",
    priorityRank: 19,
    evidencePaths: [
      "src/app/(main)/dashboard/projects/reports/page.tsx",
      "src/app/(main)/dashboard/projects/reports/ReportsClient.tsx",
    ],
  },
  {
    surfaceName: "Report Status",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports/status",
    surfaceType: "page.tsx",
    criticality: "hoch",
    priorityRank: 20,
    evidencePaths: ["src/app/(main)/dashboard/projects/reports/status/page.tsx"],
  },
  {
    surfaceName: "Report Meilensteine",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports/milestones",
    surfaceType: "page.tsx",
    criticality: "mittel",
    priorityRank: 21,
    evidencePaths: ["src/app/(main)/dashboard/projects/reports/milestones/page.tsx"],
  },
  {
    surfaceName: "Report Budget vs Ist",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports/budget-vs-ist",
    surfaceType: "page.tsx",
    criticality: "hoch",
    priorityRank: 22,
    evidencePaths: ["src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx"],
  },
  {
    surfaceName: "Report KPI-Cockpit (Plus)",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports/kpi-cockpit",
    surfaceType: "page.tsx",
    criticality: "mittel",
    priorityRank: 23,
    evidencePaths: ["src/app/(main)/dashboard/projects/reports/kpi-cockpit/page.tsx"],
  },
  {
    surfaceName: "Report Heatmaps (Plus)",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports/heatmaps",
    surfaceType: "page.tsx",
    criticality: "mittel",
    priorityRank: 24,
    evidencePaths: ["src/app/(main)/dashboard/projects/reports/heatmaps/page.tsx"],
  },
  {
    surfaceName: "Report Snapshots (Plus)",
    area: "Projects Reports",
    routeOrPath: "/dashboard/projects/reports/snapshots",
    surfaceType: "page.tsx",
    criticality: "mittel",
    priorityRank: 25,
    evidencePaths: ["src/app/(main)/dashboard/projects/reports/snapshots/page.tsx"],
  },
];

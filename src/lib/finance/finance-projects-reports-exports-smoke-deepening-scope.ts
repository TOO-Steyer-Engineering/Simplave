/**
 * Post-Closure 03a — vertiefte Reports-/Export-Pfade (Evidence, Ergebnis, Einstufung).
 * Quelle: `finance_projects_postclosure_03a_reports_exports_smoke_deepening.json`.
 */

export type SmokeDeepeningResult =
  | "passed"
  | "partial"
  | "failed"
  | "not_executed_due_to_missing_runtime_precondition";

export type SmokeDeepeningRegistryRow = {
  readonly pathGroup: string;
  readonly routeOrSurface: string;
  readonly entryPointStatus: string;
  readonly executionMode: string;
  readonly result: SmokeDeepeningResult;
  readonly blocker: string | null;
  readonly fixApplied: string | null;
  readonly evidence: string;
  readonly nextAction: string | null;
  readonly notes: string | null;
};

/**
 * Ein Eintrag pro vertiefter Oberfläche/Pfad (Matrix-Spalten siehe Deliverable RPT-03A-02).
 * Produktive Vendor-Run-URLs: `Routes.finance.vendorPaymentRun` → `/dashboard/finance/finance-core-vendor-payment-runs/...`
 * (JSON-Zieltext „vendor-payment-runs“ ohne Präfix finance-core — Abweichung in `notes`).
 */
export const FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_DEEPENING_REGISTRY: readonly SmokeDeepeningRegistryRow[] = [
  {
    pathGroup: "RPT-03A-01",
    routeOrSurface: "/dashboard/finance/invoices/export.csv",
    entryPointStatus: "list_toolbar_links",
    executionMode: "vitest_static_route_guard + UI CTA",
    result: "passed",
    blocker: null,
    fixApplied: "FinanceInvoicesClient: vier Export-Links unter finance.invoices.list.*",
    evidence:
      "src/app/(main)/dashboard/finance/invoices/export.csv/route.ts; src/app/(main)/dashboard/finance/invoices/FinanceInvoicesClient.tsx",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-01",
    routeOrSurface: "/dashboard/finance/invoices/export-excel.csv",
    entryPointStatus: "list_toolbar_links",
    executionMode: "vitest_static_route_guard + UI CTA",
    result: "passed",
    blocker: null,
    fixApplied: "FinanceInvoicesClient",
    evidence: "src/app/(main)/dashboard/finance/invoices/export-excel.csv/route.ts",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-01",
    routeOrSurface: "/dashboard/finance/invoices/items-export.csv",
    entryPointStatus: "list_toolbar_links",
    executionMode: "vitest_static_route_guard + UI CTA",
    result: "passed",
    blocker: null,
    fixApplied: "FinanceInvoicesClient",
    evidence: "src/app/(main)/dashboard/finance/invoices/items-export.csv/route.ts",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-01",
    routeOrSurface: "/dashboard/finance/invoices/items-export-excel.csv",
    entryPointStatus: "list_toolbar_links",
    executionMode: "vitest_static_route_guard + UI CTA",
    result: "passed",
    blocker: null,
    fixApplied: "FinanceInvoicesClient",
    evidence: "src/app/(main)/dashboard/finance/invoices/items-export-excel.csv/route.ts",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-02",
    routeOrSurface: "/dashboard/finance/customers/export.csv",
    entryPointStatus: "list_exports_panel",
    executionMode: "vitest_static_route_guard + UI CTA",
    result: "passed",
    blocker: null,
    fixApplied: "FinanceCustomersClient: zwei Export-Links unter finance.customers.*",
    evidence:
      "src/app/(main)/dashboard/finance/customers/export.csv/route.ts; src/app/(main)/dashboard/finance/customers/FinanceCustomersClient.tsx",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-02",
    routeOrSurface: "/dashboard/finance/customers/export-excel.csv",
    entryPointStatus: "list_exports_panel",
    executionMode: "vitest_static_route_guard + UI CTA",
    result: "passed",
    blocker: null,
    fixApplied: "FinanceCustomersClient",
    evidence: "src/app/(main)/dashboard/finance/customers/export-excel.csv/route.ts",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-03",
    routeOrSurface: "/dashboard/projects/reports/status",
    entryPointStatus: "nav_reports_hub",
    executionMode: "vitest_static_page_guard",
    result: "passed",
    blocker: null,
    fixApplied: "budget-vs-ist/page.tsx: requireProjectsRead ergänzt (Lücke zu anderen Report-Seiten)",
    evidence: "src/app/(main)/dashboard/projects/reports/status/page.tsx",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-03",
    routeOrSurface: "/dashboard/projects/reports/milestones",
    entryPointStatus: "nav_reports_hub",
    executionMode: "vitest_static_page_guard",
    result: "passed",
    blocker: null,
    fixApplied: null,
    evidence: "src/app/(main)/dashboard/projects/reports/milestones/page.tsx",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-03",
    routeOrSurface: "/dashboard/projects/reports/budget-vs-ist",
    entryPointStatus: "nav_reports_hub",
    executionMode: "vitest_static_page_guard",
    result: "passed",
    blocker: null,
    fixApplied: "requireProjectsRead + Login-Redirect wie übrige Server-Reportseiten",
    evidence: "src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-03",
    routeOrSurface: "/dashboard/projects/reports/kpi-cockpit",
    entryPointStatus: "nav_reports_hub",
    executionMode: "vitest_static_route_guard",
    result: "passed",
    blocker: null,
    fixApplied: null,
    evidence: "src/app/(main)/dashboard/projects/reports/kpi-cockpit/page.tsx",
    nextAction: null,
    notes: "Standard-Lizenz: Plus-Layout-Gate entfernt, Zugriff über projects.read am Reports-Hub.",
  },
  {
    pathGroup: "RPT-03A-03",
    routeOrSurface: "/dashboard/projects/reports/heatmaps",
    entryPointStatus: "nav_reports_hub",
    executionMode: "vitest_static_route_guard",
    result: "passed",
    blocker: null,
    fixApplied: null,
    evidence: "src/app/(main)/dashboard/projects/reports/heatmaps/page.tsx",
    nextAction: null,
    notes: "Standard-Lizenz: Plus-Layout-Gate entfernt.",
  },
  {
    pathGroup: "RPT-03A-03",
    routeOrSurface: "/dashboard/projects/reports/snapshots",
    entryPointStatus: "nav_reports_hub",
    executionMode: "vitest_static_route_guard",
    result: "passed",
    blocker: null,
    fixApplied: null,
    evidence: "src/app/(main)/dashboard/projects/reports/snapshots/page.tsx",
    nextAction: null,
    notes: "Standard-Lizenz: Plus-Layout-Gate entfernt.",
  },
  {
    pathGroup: "RPT-03A-04",
    routeOrSurface: "/dashboard/finance/vendor-payment-runs/[runId]/export.json",
    entryPointStatus: "alias_route_308_plus_detail_client_links",
    executionMode: "vitest_static_route_guard + Post-03b-Alias-Handler",
    result: "passed",
    blocker: null,
    fixApplied:
      "Post-Closure 03b: `vendor-payment-runs/[runId]/export.json/route.ts` → 308 auf finance-core; kanonische route.ts unverändert",
    evidence:
      "src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.json/route.ts; finance-core-vendor-payment-runs/.../export.json/route.ts; VendorPaymentRunDetailClient.tsx",
    nextAction: null,
    notes: "Siehe auch `finance-projects-reports-exports-remaining-gaps-closure-scope.ts` (RPT-03B-01).",
  },
  {
    pathGroup: "RPT-03A-04",
    routeOrSurface: "/dashboard/finance/vendor-payment-runs/[runId]/export.xml",
    entryPointStatus: "alias_route_308_plus_detail_client_links",
    executionMode: "vitest_static_route_guard + Post-03b-Alias-Handler",
    result: "passed",
    blocker: null,
    fixApplied: "Post-Closure 03b: `vendor-payment-runs/[runId]/export.xml/route.ts` → 308 auf finance-core",
    evidence: "src/app/(main)/dashboard/finance/vendor-payment-runs/[runId]/export.xml/route.ts; finance-core-…/export.xml/route.ts",
    nextAction: null,
    notes: null,
  },
  {
    pathGroup: "RPT-03A-05",
    routeOrSurface: "/dashboard/finance/invoices/[invoiceId]/export.pdf",
    entryPointStatus: "invoice_detail_header_link",
    executionMode: "vitest_static_route_body + UI CTA + Post-03b-Permission-Gate",
    result: "passed",
    blocker: null,
    fixApplied: "Post-Closure 03b: `requireAnyPermissionOr403` in export.pdf/route.ts; Detail-Link aus 03a",
    evidence:
      "src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts; src/app/(main)/dashboard/finance/invoices/[invoiceId]/page.tsx",
    nextAction: null,
    notes: "Siehe `finance-projects-reports-exports-remaining-gaps-closure-scope.ts` (RPT-03B-02).",
  },
] as const;

/**
 * Master Completion Audit — typisierte Scope-/Modul-Registry (Evidence-Pfade).
 * Bezug: `finance_projects_master_completion_audit.json` (MPA-03).
 * Keine Laufzeit-Logik; nur Dokumentation der geprüften Oberflächen für Audits/CI-Referenz.
 */

export type AuditEvidenceKind = "route" | "lib" | "test" | "doc" | "api" | "settings";

export type FinanceProjectsAuditModule = {
  /** Stabiler Schlüssel */
  id: string;
  /** Anzeigename */
  name: string;
  /** Bucket laut JSON `module_buckets_to_assess` */
  bucket: string;
  /** Kurzbeschreibung der geprüften Primärquellen */
  primarySources: string[];
  evidence: Array<{
    kind: AuditEvidenceKind;
    /** Repo-pfade relativ zum Projektroot */
    path: string;
    note?: string;
  }>;
};

export const FINANCE_PROJECTS_MASTER_AUDIT_MODULES: readonly FinanceProjectsAuditModule[] = [
  {
    id: "finance-steering-a1-a12d",
    name: "Finance Steering (Single-View, Presets, Alerts, Workflow, Delivery, Ops)",
    bucket: "Finance Steering (A1-A12d inkl. Ops/Go-Live-Remote-Doku)",
    primarySources: [
      "src/lib/finance/finance-steering-*.ts",
      "src/lib/finance/finance-management-layer-*.ts",
      "src/lib/finance/finance-trend-comparison-*.ts",
    ],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/steering/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/central-steering/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/trend-comparison/page.tsx" },
      { kind: "lib", path: "src/lib/finance/finance-core-nav.ts", note: "FINANCE_NAV_TREE_CORE_ORDER" },
      { kind: "settings", path: "src/app/(main)/dashboard/settings/finance/steering-ops/page.tsx" },
      { kind: "api", path: "src/app/api/finance/steering/external-delivery/outbox/route.ts" },
      { kind: "doc", path: "docs/finance/FINANCE_STEERING_BASIC_SPEC.md" },
      { kind: "doc", path: "docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md" },
      { kind: "test", path: "src/lib/finance/__tests__/", note: "85 Dateien (Stand Audit)" },
    ],
  },
  {
    id: "finance-overview-ia",
    name: "Finance Overview / IA / Vertical Tree",
    bucket: "Finance Overview / Finance IA / Handoffs",
    primarySources: ["FinanceSectionTree", "Routes.finance", "layout pathPrefix"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/FinanceSectionTree.tsx" },
      { kind: "lib", path: "src/lib/routes.ts", note: "Routes.finance" },
      { kind: "doc", path: "docs/finance/FINANCE_PROJECTS_ROUTE_PAGE_INVENTORY_AUDIT.md" },
      { kind: "test", path: "src/lib/finance/__tests__/finance-core-nav.test.ts" },
    ],
  },
  {
    id: "finance-receivables-open-dunning",
    name: "Receivables, Open Items, Dunning, Reporting",
    bucket: "Receivables / Open Items / Dunning / Collections-nahe Flüsse",
    primarySources: ["open-items-*, receivables-*, dunning-* Libs/Services"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/open-items/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/receivables-reporting/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/finance-core-dunning/page.tsx" },
      { kind: "test", path: "src/lib/finance/__tests__/open-items-farw3-aggregates.test.ts" },
      { kind: "test", path: "src/lib/finance/__tests__/receivables-dunning-coherence.test.ts" },
    ],
  },
  {
    id: "finance-ap-vendor-runs",
    name: "AP, Liabilities Steering, Vendor Payment Runs",
    bucket: "Liabilities / AP / Vendor Payment Runs / Auszahlungspfade",
    primarySources: ["accounts-payable-service", "ap-liabilities-steering-*"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/ap-liabilities-steering/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/page.tsx" },
      { kind: "test", path: "src/lib/finance/__tests__/accounts-payable-service.test.ts" },
      { kind: "test", path: "src/lib/finance/__tests__/ap-liabilities-steering-service.test.ts" },
    ],
  },
  {
    id: "finance-payments-confirmations",
    name: "Payments, Payment Confirmations, Employee Payment Runs",
    bucket: "Payments / Payment Confirmations / Inbound/Outbound Geldbewegungen",
    primarySources: ["payments pages", "FEPR libs"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/payments/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/finance-core-payment-confirmations/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/employee-payment-runs/page.tsx" },
      { kind: "test", path: "src/lib/finance/__tests__/finance-payment-write.test.ts" },
      { kind: "test", path: "src/lib/finance/__tests__/employee-payment-run-workflow.test.ts" },
    ],
  },
  {
    id: "finance-expense-documents",
    name: "Expense Receipts, Finance Documents, Document Registry",
    bucket: "Expense Receipts / Finance Documents / Dokumentketten",
    primarySources: ["documents/* pages", "expense receipts CRUD"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/finance-core-expense-receipts/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/documents/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/finance/document-registry/page.tsx" },
    ],
  },
  {
    id: "projects-hub-reports",
    name: "Projects Hub, Reports, Portfolio, Compliance Shell",
    bucket: "Project Detailseiten / Projekt-Dashboards / Projektgrafiken",
    primarySources: ["ProjectsHubClient", "reports/*"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/projects/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/ProjectsHubClient.tsx" },
      { kind: "lib", path: "src/lib/projects/projects-dashboard-hub-kpis.ts" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx" },
    ],
  },
  {
    id: "project-finance-commercials",
    name: "Project Commercials — Finance Read Model, Hours Forecast, BvA",
    bucket: "Project Finance / Projektbezogene Finance-Auswertungen",
    primarySources: [
      "project-finance-read-model.ts",
      "project-hours-forecast-commercials-read-model.ts",
    ],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx" },
      { kind: "lib", path: "src/lib/projects/project-finance-read-model.ts" },
      { kind: "lib", path: "src/lib/projects/project-hours-forecast-commercials-read-model.ts" },
      { kind: "test", path: "src/lib/projects/__tests__/project-finance-read-model.test.ts" },
      { kind: "test", path: "src/lib/projects/__tests__/project-hours-forecast-hours-monetary-resolution.test.ts" },
    ],
  },
  {
    id: "project-hours-forecast-layer",
    name: "Project Hours / Monetary Forecast (PCAF/PCAR)",
    bucket: "Project Hours Forecast / monetäre Stunden / Forecast-Layer",
    primarySources: ["project-cost-forecast-*", "budget-forecast UI"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/plan/forecast/page.tsx" },
      { kind: "test", path: "src/lib/projects/__tests__/project-cost-forecast-hours-based-forecast-calculation.test.ts" },
      { kind: "doc", path: "docs/finance/FPTRM1_PROJECTS_FINANCE_TRACKING_READ_MODEL_FOUNDATION.md" },
    ],
  },
  {
    id: "exports-pdf-viewer",
    name: "Exports / PDF / CSV unter Finance-Dashboard",
    bucket: "Exports / Reports / PDF-/Viewer-/Dokumentenpfade soweit Finance/Projects-relevant",
    primarySources: ["route.ts Handler unter dashboard/finance"],
    evidence: [
      { kind: "route", path: "src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/export.csv/route.ts" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/export-excel.csv/route.ts" },
    ],
  },
  {
    id: "workflow-notifications-delivery",
    name: "Notifications, Workflow, External Delivery, Diagnostics",
    bucket: "Notifications / Workflow / Assignment / Delivery / Diagnostics",
    primarySources: ["finance-steering-notification-*", "workflow actions", "A12a outbox"],
    evidence: [
      { kind: "lib", path: "src/lib/finance/finance-steering-notification-model.ts" },
      { kind: "lib", path: "src/lib/finance/finance-steering-a12d-release-readiness.ts" },
      { kind: "api", path: "src/app/api/finance/steering/external-delivery/digest/route.ts" },
    ],
  },
  {
    id: "cross-permissions",
    name: "Cross-Module Permissions (Finance.read, Projects.read, finance.manage)",
    bucket: "Cross-module permissions / roles / routing / visibility",
    primarySources: ["requirePermission", "RLS in Migrationen"],
    evidence: [
      { kind: "lib", path: "src/lib/permissions/requirePermission.ts" },
      { kind: "route", path: "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx", note: "requireProjectsRead" },
    ],
  },
] as const;

export type FinanceProjectsAuditModuleId = (typeof FINANCE_PROJECTS_MASTER_AUDIT_MODULES)[number]["id"];

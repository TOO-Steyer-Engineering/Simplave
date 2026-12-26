/**
 * Closure 04/13 — Hochprioritäts-Kill-List: Registry (Entscheidung + Evidence + Handoff).
 * Quelle: `finance_projects_closure_04_of_13_kill_list_high_priority_cleanup.json` (KLC-04-03).
 */

export type KillListHighPriorityDecision =
  | "delete_now"
  | "merge_now"
  | "repair_now"
  | "defer_with_label"
  | "needs_product_decision";

export type KillListProblemType =
  | "orphan_file"
  | "placeholder_surface"
  | "thin_surface"
  | "missing_entry_point"
  | "coverage_gap_with_cleanup_impact"
  | "irrefuehrender_stub"
  | "duplicate_route_artifact";

export type KillListHighPriorityItem = {
  readonly id: string;
  readonly item: string;
  readonly pathOrSurface: string;
  readonly problemType: KillListProblemType;
  readonly decision: KillListHighPriorityDecision;
  readonly handoffTarget: string;
  readonly evidencePaths: readonly string[];
  readonly priorityRank: number;
};

/**
 * Konsolidiert aus: FINANCE_PROJECTS_MASTER_KILL_LIST.md,
 * FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md,
 * FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_GAPS_AND_FIXLIST.md,
 * FINANCE_PROJECTS_MASTER_GAPS_AND_NEXT_STEPS.md sowie JSON `must_cover_items`.
 */
export const FINANCE_PROJECTS_KILL_LIST_HIGH_PRIORITY_ITEMS: readonly KillListHighPriorityItem[] = [
  {
    id: "abnahmen-page-2",
    item: "Duplikat-Datei Abnahmen (kein Next-Segment; Next nutzt nur page.tsx)",
    pathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx",
    problemType: "duplicate_route_artifact",
    decision: "delete_now",
    handoffTarget: "Genehmigter Code-PR (kein unautorisierter Change in Closure 04)",
    evidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx",
      "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
      "docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md",
    ],
    priorityRank: 1,
  },
  {
    id: "abnahmen-placeholder",
    item: "Abnahmen-Oberfläche nur Coming-Soon",
    pathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
    problemType: "placeholder_surface",
    decision: "needs_product_decision",
    handoffTarget: "Closure 05 von 13",
    evidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
      "docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md",
    ],
    priorityRank: 2,
  },
  {
    id: "finance-partners-stub",
    item: "Finance Partners-Stubseite",
    pathOrSurface: "src/app/(main)/dashboard/finance/partners/page.tsx",
    problemType: "thin_surface",
    decision: "needs_product_decision",
    handoffTarget: "Closure 09 von 13 (laut project_closure_overview) / IA-Doku",
    evidencePaths: [
      "src/app/(main)/dashboard/finance/partners/page.tsx",
      "docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md",
    ],
    priorityRank: 3,
  },
  {
    id: "invoice-export-missing-ui",
    item: "Rechnungslisten-Export ohne nachgewiesenen UI-Einstieg",
    pathOrSurface: "/dashboard/finance/invoices/export.csv (und verwandte invoice export routes)",
    problemType: "missing_entry_point",
    decision: "repair_now",
    handoffTarget: "Genehmigter UI-PR nach IA-Entscheid",
    evidencePaths: [
      "docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_GAPS_AND_FIXLIST.md",
      "src/app/(main)/dashboard/finance/invoices/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/invoices/FinanceInvoicesClient.tsx",
    ],
    priorityRank: 4,
  },
  {
    id: "customers-export-missing-ui",
    item: "Kunden-Export ohne in Closure 03 verifizierten Listen-Link",
    pathOrSurface: "/dashboard/finance/customers/export.csv",
    problemType: "missing_entry_point",
    decision: "repair_now",
    handoffTarget: "Genehmigter UI-PR",
    evidencePaths: [
      "docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_GAPS_AND_FIXLIST.md",
      "src/app/(main)/dashboard/finance/customers/export.csv/route.ts",
    ],
    priorityRank: 5,
  },
  {
    id: "rls-matrix-debt",
    item: "RLS-/Policy-Gesamtnachweis",
    pathOrSurface: "database/migrations/*.sql (Querschnitt)",
    problemType: "coverage_gap_with_cleanup_impact",
    decision: "defer_with_label",
    handoffTarget: "Fortsetzung Closure 01 / eigener Nachweis-Track",
    evidencePaths: ["docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md", "docs/finance/FINANCE_PROJECTS_RLS_GAPS_AND_FIXLIST.md"],
    priorityRank: 6,
  },
  {
    id: "steering-delivery-ops",
    item: "Steering-Delivery Betriebsnachweis",
    pathOrSurface: "external-delivery API + Env/Cron",
    problemType: "coverage_gap_with_cleanup_impact",
    decision: "defer_with_label",
    handoffTarget: "Closure 02 Artefakte / Betrieb",
    evidencePaths: ["docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md", "docs/finance/FINANCE_STEERING_DELIVERY_GO_LIVE_CLOSURE.md"],
    priorityRank: 7,
  },
  {
    id: "reports-exports-smoke-execution",
    item: "Reports/Exports ohne ausgeführten Smoke",
    pathOrSurface: "projects/reports/**; diverse Finance export route.ts",
    problemType: "coverage_gap_with_cleanup_impact",
    decision: "defer_with_label",
    handoffTarget: "Umsetzung Smoke-Katalog aus Closure 03",
    evidencePaths: ["docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_GAPS_AND_FIXLIST.md"],
    priorityRank: 8,
  },
  {
    id: "push-stub-steering",
    item: "Push-Kanal Steering (Stub)",
    pathOrSurface: "A12c / finance-steering delivery push paths",
    problemType: "irrefuehrender_stub",
    decision: "defer_with_label",
    handoffTarget: "Doku A12c; nicht Teil Hochprioritäts-Datei-Cleanup",
    evidencePaths: ["docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md", "docs/finance/FINANCE_STEERING_A12C_CHANNELS.md"],
    priorityRank: 9,
  },
  {
    id: "forecast-ist-parallel",
    item: "Parallele Forecast-/Ist-Bausteine ohne dokumentierte Single-KPI-Wahrheit",
    pathOrSurface: "ProjectBudgetVsActualCard / Forecast-Karten / Plan-Forecast",
    problemType: "coverage_gap_with_cleanup_impact",
    decision: "needs_product_decision",
    handoffTarget: "Closure 06 von 13",
    evidencePaths: ["docs/finance/FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md"],
    priorityRank: 10,
  },
];

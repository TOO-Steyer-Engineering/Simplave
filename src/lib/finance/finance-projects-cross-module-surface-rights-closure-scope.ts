/**
 * Closure 11/13 — Cross-Module Surface → Rolle → Rechte: typisierte Registry (XRM-11-03).
 * Quelle: `finance_projects_closure_11_of_13_cross_module_surface_role_rights_mapping.json`.
 * Ergänzt Closure 01 (RLS-/Policy-Matrix) um die Kette UI/Route → Server-Guard → Datenkontext — keine zweite Policy-Wahrheit.
 */

export type XrmClosureReadiness = "high" | "medium" | "low";

export type XrmDecisionVocab =
  | "close_now"
  | "execute_now"
  | "stabilize_now"
  | "confirm_as_stable"
  | "defer_with_scope_label"
  | "needs_product_decision"
  | "not_in_current_scope";

export type CrossModuleSurfaceRightsRegistryEntry = {
  readonly id: string;
  /** Entspricht Matrix-Spalte `surface_name` */
  readonly surfaceName: string;
  /** Entspricht `module_area` */
  readonly moduleArea: "finance" | "projects" | "cross";
  /** Entspricht `route_or_path` */
  readonly routeOrPath: string;
  readonly closureReadiness: XrmClosureReadiness;
  readonly decision: XrmDecisionVocab;
  readonly evidencePaths: readonly string[];
  readonly alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md" | "FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md" | "n/a";
};

/**
 * Zentrale Querschnitts-Surfaces (JSON `must_analyze_existing_building_blocks` — konsolidiert, nicht jede der 130+ Pages).
 */
export const FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_REGISTRY: readonly CrossModuleSurfaceRightsRegistryEntry[] =
  [
    {
      id: "finance-root-overview",
      surfaceName: "Finance Hub / Übersicht (Steering-Einstieg)",
      moduleArea: "finance",
      routeOrPath: "/dashboard/finance",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/finance/page.tsx", "src/lib/permissions/requirePermission.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-steering-single-view",
      surfaceName: "Finance Steering Single View",
      moduleArea: "finance",
      routeOrPath: "/dashboard/finance/steering",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/finance/steering/page.tsx", "src/lib/permissions/requirePermission.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-documents-hub",
      surfaceName: "Finance Documents Hub",
      moduleArea: "finance",
      routeOrPath: "/dashboard/finance/documents",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/finance/documents/page.tsx", "src/lib/routes.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-partners-hub",
      surfaceName: "Finance Partners Hub",
      moduleArea: "finance",
      routeOrPath: "/dashboard/finance/partners",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/finance/partners/page.tsx", "src/lib/routes.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-open-items-export",
      surfaceName: "Open Items Liste + CSV-Export",
      moduleArea: "finance",
      routeOrPath: "/dashboard/finance/open-items + /dashboard/finance/open-items/export.csv",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: [
        "src/app/(main)/dashboard/finance/open-items/page.tsx",
        "src/app/(main)/dashboard/finance/open-items/export.csv/route.ts",
        "src/lib/permissions/requirePermission.ts",
      ],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-budget-vs-actual",
      surfaceName: "Budget vs. Actual (Finance, Deep-Link aus Projects)",
      moduleArea: "cross",
      routeOrPath: "/dashboard/finance/budget-vs-actual",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: [
        "src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx",
        "src/lib/routes.ts",
        "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx",
      ],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-payments-csv-export",
      surfaceName: "Finance Payments CSV Export",
      moduleArea: "finance",
      routeOrPath: "/dashboard/finance/payments/export.csv",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/finance/payments/export.csv/route.ts", "src/lib/permissions/requirePermission.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "finance-section-tree-nav",
      surfaceName: "Finance Section Tree (Navigation)",
      moduleArea: "finance",
      routeOrPath: "src/app/(main)/dashboard/finance/FinanceSectionTree.tsx",
      closureReadiness: "medium",
      decision: "stabilize_now",
      evidencePaths: ["src/app/(main)/dashboard/finance/FinanceSectionTree.tsx", "src/app/(main)/layout.tsx"],
      alignsWithClosure01Doc: "n/a",
    },
    {
      id: "projects-hub-root",
      surfaceName: "Projects Hub (Root)",
      moduleArea: "projects",
      routeOrPath: "/dashboard/projects",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/projects/page.tsx", "src/lib/permissions/requirePermission.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "projects-commercials",
      surfaceName: "Project Commercials (FPTRM1 + Forecast)",
      moduleArea: "projects",
      routeOrPath: "/dashboard/projects/[projectId]/commercials",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: [
        "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx",
        "src/lib/projects/project-finance-read-model.ts",
      ],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md",
    },
    {
      id: "projects-abnahmen",
      surfaceName: "Projekt Abnahmen (Workbench)",
      moduleArea: "projects",
      routeOrPath: "/dashboard/projects/[projectId]/work/abnahmen",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "guard-require-finance-read",
      surfaceName: "Server-Guard requireFinanceRead (finance.read|write|manage)",
      moduleArea: "finance",
      routeOrPath: "lib (alle Aufrufer in Registry-Zeilen)",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/lib/permissions/requirePermission.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "guard-require-projects-read",
      surfaceName: "Server-Guard requireProjectsRead (projects.read|write|manage)",
      moduleArea: "projects",
      routeOrPath: "lib (alle Aufrufer in Registry-Zeilen)",
      closureReadiness: "high",
      decision: "confirm_as_stable",
      evidencePaths: ["src/lib/permissions/requirePermission.ts"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
    {
      id: "full-finance-projects-page-coverage",
      surfaceName: "Alle übrigen Finance-/Projects-page.tsx",
      moduleArea: "cross",
      routeOrPath: "src/app/(main)/dashboard/finance/**/page.tsx; src/app/(main)/dashboard/projects/**/page.tsx",
      closureReadiness: "low",
      decision: "defer_with_scope_label",
      evidencePaths: ["docs/finance/FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md"],
      alignsWithClosure01Doc: "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
    },
  ];

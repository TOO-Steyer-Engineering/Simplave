/**
 * Closure 12/13 — End-to-End Kernflüsse Smoke: typisierte Registry (E2E-12-03).
 * Quelle: `finance_projects_closure_12_of_13_end_to_end_core_flows_smoke.json`.
 * Ergebnisse beziehen sich auf den ausgeführten Vitest-Modus (siehe `finance-projects-end-to-end-core-flows-smoke.test.ts` + Smoke-Doku).
 */

export type E2eSmokeResultVocab =
  | "passed"
  | "partial"
  | "failed"
  | "not_executed_due_to_missing_runtime_precondition";

export type E2eCoreFlowSmokeRegistryEntry = {
  readonly flowId: string;
  readonly name: string;
  readonly goal: string;
  /** Ergebnis nach `result_vocab` — dokumentiert für Closure 12/13 */
  readonly documentedResult: E2eSmokeResultVocab;
  readonly executionMode: string;
  readonly evidencePaths: readonly string[];
  readonly closureNote: string;
};

export const FINANCE_PROJECTS_E2E_CORE_FLOWS_SMOKE_REGISTRY: readonly E2eCoreFlowSmokeRegistryEntry[] = [
  {
    flowId: "SMOKE-FP-01",
    name: "Projects Hub -> Project Commercials -> Budget-vs-Actual / Budget-Forecast",
    goal: "Kern-Journey für Project Commercials inkl. Leitlogik und Links (Closures 06/07).",
    documentedResult: "passed",
    executionMode: "vitest — Routen-/Href-Vertrag + Page-Guard-Stichprobe",
    evidencePaths: [
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
      "src/lib/routes.ts",
      "src/app/(main)/dashboard/projects/page.tsx",
      "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx",
    ],
    closureNote: "Kein Live-Browser; Verträge und Guards im Repo nachweisbar.",
  },
  {
    flowId: "SMOKE-FP-02",
    name: "Project Work -> Abnahmen",
    goal: "Abnahmen-Oberfläche im Projektkontext erreichbar (Closure 05).",
    documentedResult: "passed",
    executionMode: "vitest — Route + requireProjectsRead",
    evidencePaths: [
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
      "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
    ],
    closureNote: "Workbench lädt über Read-Model; kein UI-Driver-Lauf.",
  },
  {
    flowId: "SMOKE-FN-01",
    name: "Finance Hub -> Documents Hub -> zentrale Dokumentenpfade",
    goal: "Documents-Hub und dokumentennahe Einstiege belastbar (Closure 08).",
    documentedResult: "passed",
    executionMode: "vitest — Hub-Kacheln vs. Routes.finance",
    evidencePaths: [
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
      "src/app/(main)/dashboard/finance/documents/page.tsx",
      "src/lib/routes.ts",
    ],
    closureNote: "Detailseiten nicht einzeln per HTTP gerufen.",
  },
  {
    flowId: "SMOKE-FN-02",
    name: "Finance Hub -> Partners Hub -> Kunden / Lieferanten",
    goal: "Partners-Stabilisierung navigierbar (Closure 09).",
    documentedResult: "passed",
    executionMode: "vitest — Kachel-Hrefs + requireFinanceRead",
    evidencePaths: [
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
      "src/app/(main)/dashboard/finance/partners/page.tsx",
    ],
    closureNote: "Kunden-/Lieferanten-Listen nicht serverseitig gerendert im Test.",
  },
  {
    flowId: "SMOKE-EX-01",
    name: "Mindestens drei kritische Exportpfade",
    goal: "Open Items CSV, Payments CSV, Projects CSV — Auth-Gate im Export-Handler.",
    documentedResult: "passed",
    executionMode: "vitest — statische Prüfung requireAnyPermissionOr403 in route.ts",
    evidencePaths: [
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
      "src/app/(main)/dashboard/finance/open-items/export.csv/route.ts",
      "src/app/(main)/dashboard/finance/payments/export.csv/route.ts",
      "src/app/(main)/dashboard/projects/export.csv/route.ts",
    ],
    closureNote: "Kein Download gegen echte Supabase-Instanz in diesem Lauf.",
  },
  {
    flowId: "SMOKE-CR-01",
    name: "Cross-Modul-Flow Commercials -> Finance Budget-vs-Actual",
    goal: "Journey mit erwarteten Parametern und Ziel-Guard (Closure 11).",
    documentedResult: "passed",
    executionMode: "vitest — Quell-Link + Ziel-route + requireFinanceRead auf BvA-Page",
    evidencePaths: [
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
      "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx",
      "src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx",
    ],
    closureNote: "End-to-End Session über zwei Module ohne Browser nicht simuliert.",
  },
];

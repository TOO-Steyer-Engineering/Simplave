/**
 * Closure 13/13 — Final Done Claim: typisierte Registry (FDC-13-03).
 * Quelle: `finance_projects_closure_13_of_13_final_done_claim.json`.
 * Nur Konsolidierung — keine neue Produktlogik.
 */

export type DoneClaimStatusVocab =
  | "done"
  | "mostly_done"
  | "done_with_operational_limit"
  | "bounded_later_scope"
  | "not_done";

export type FinalDoneClaimRegistryEntry = {
  readonly closureBlockNr: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
  readonly blockTitle: string;
  readonly statusNow: DoneClaimStatusVocab;
  /** Kurz: welche Artefakte den Status tragen */
  readonly evidenceBasis: string;
  /** Ob der Block im **definierten Closure-Sinn** als „fertig“ ausgesagt werden darf */
  readonly canBeClaimedAsDoneInScope: boolean;
  /** Explizite Claim-Grenze / Einschränkung */
  readonly claimBoundary: string;
  readonly primaryEvidencePaths: readonly string[];
};

export const FINANCE_PROJECTS_FINAL_DONE_CLAIM_REGISTRY: readonly FinalDoneClaimRegistryEntry[] = [
  {
    closureBlockNr: 1,
    blockTitle: "RLS-/Policy-Matrix (01)",
    statusNow: "mostly_done",
    evidenceBasis: "Matrix + Gaplist + typisierte Registry; vollständige Page-Fläche nicht Zeile für Zeile geschlossen.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "„Fertig“ = dokumentierter Nachweis für kritische Pfade + konservatives Restlabel in Audit §8 — nicht jede Finance-/Projects-Page.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md",
      "docs/finance/FINANCE_PROJECTS_RLS_POLICY_MATRIX_TABLE.md",
      "docs/finance/FINANCE_PROJECTS_RLS_GAPS_AND_FIXLIST.md",
      "src/lib/finance/finance-projects-rls-policy-audit-scope.ts",
    ],
  },
  {
    closureBlockNr: 2,
    blockTitle: "Finance-Steering-Delivery Go-Live (02)",
    statusNow: "done_with_operational_limit",
    evidenceBasis: "Go-Live-/Runbook-/Check-Matrix-Artefakte im Repo.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Betrieb/Remote-Ausrichtung und Cron/Secrets bleiben deploymentspezifisch (siehe Go-Live-Gaps/Remote-Alignment).",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_STEERING_DELIVERY_GO_LIVE_CLOSURE.md",
      "docs/finance/FINANCE_STEERING_GO_LIVE_RUNBOOK.md",
      "docs/finance/FINANCE_STEERING_DELIVERY_GO_LIVE_CHECK_MATRIX.md",
    ],
  },
  {
    closureBlockNr: 3,
    blockTitle: "Smoke-Matrix Reports/Exports (03)",
    statusNow: "mostly_done",
    evidenceBasis: "Smoke-Audit, Matrix, Gaplist + `finance-projects-reports-exports-smoke-scope.ts`.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Priorisierte Export-/Report-Oberflächen — nicht jeder CSV-Pfad einzeln E2E in Closure 03.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_AUDIT.md",
      "docs/finance/FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_MATRIX.md",
      "src/lib/finance/finance-projects-reports-exports-smoke-scope.ts",
    ],
  },
  {
    closureBlockNr: 4,
    blockTitle: "Kill-List Hochpriorität (04)",
    statusNow: "mostly_done",
    evidenceBasis: "Entscheidungs-/Action-Artefakte; technische Bereinigung entscheidungsseitig erledigt laut Overview.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "„Ultra“-Master-Gaps können separat weiterlaufen — nicht Teil dieses Done-Claims.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_KILL_LIST_HIGH_PRIORITY_CLOSURE.md",
      "docs/finance/FINANCE_PROJECTS_KILL_LIST_HIGH_PRIORITY_DECISION_MATRIX.md",
      "src/lib/finance/finance-projects-kill-list-high-priority-scope.ts",
    ],
  },
  {
    closureBlockNr: 5,
    blockTitle: "Abnahmen erste Umsetzung (05)",
    statusNow: "done",
    evidenceBasis: "Summary + Route + Read-Model/Workbench laut Closure-05-Doku.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Scope = erste reale Leseworkbench im Projektkontext — keine vollständige Abnahme-Produktlinie.",
    primaryEvidencePaths: ["docs/finance/FINANCE_PROJECTS_ABNAHMEN_CLOSURE_05_SUMMARY.md"],
  },
  {
    closureBlockNr: 6,
    blockTitle: "Forecast-vs-Ist Zielbild (06)",
    statusNow: "mostly_done",
    evidenceBasis: "Zielmodell + Matrix + Bridge — getrennte kanonische Antwortstränge dokumentiert.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Keine zusammengelegte Single-KPI-Wahrheit über alle Stränge — bewusst getrennt.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_FORECAST_VS_ACTUAL_TARGET_MODEL.md",
      "docs/finance/FINANCE_PROJECTS_FORECAST_VS_ACTUAL_DECISION_MATRIX.md",
      "docs/finance/FINANCE_PROJECTS_FORECAST_VS_ACTUAL_IMPLEMENTATION_BRIDGE.md",
      "src/lib/finance/finance-projects-forecast-vs-actual-target-model-scope.ts",
    ],
  },
  {
    closureBlockNr: 7,
    blockTitle: "Commercials IA-/Klarstellung (07)",
    statusNow: "done",
    evidenceBasis: "IA-Closure-Summary + umgesetzte UI-/Copy-Stränge.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Scope = dokumentierte Commercials-/Overview-Klarstellungen laut Summary.",
    primaryEvidencePaths: ["docs/finance/FINANCE_PROJECTS_COMMERCIALS_IA_CLOSURE_07_SUMMARY.md"],
  },
  {
    closureBlockNr: 8,
    blockTitle: "Documents / Viewer / Registry (08)",
    statusNow: "done",
    evidenceBasis: "Hub + Registry + Doku + DVR-Scope.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Viewer = dezentral auf Detailseiten; kein globaler Finance-Viewer als Produktpflicht.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_CLOSURE.md",
      "docs/finance/FINANCE_PROJECTS_DOCUMENTS_VIEWER_REGISTRY_CLOSURE_SUMMARY.md",
      "src/lib/finance/finance-projects-documents-viewer-registry-closure-scope.ts",
    ],
  },
  {
    closureBlockNr: 9,
    blockTitle: "Finance Partners Stub (09)",
    statusNow: "done",
    evidenceBasis: "Hub-Seite + i18n + FPT-Registry/Summaries.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Partners = Hub v1 — keine neue globale Partner-Domäne.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_FINANCE_PARTNERS_CLOSURE.md",
      "docs/finance/FINANCE_PROJECTS_FINANCE_PARTNERS_CLOSURE_SUMMARY.md",
      "src/lib/finance/finance-projects-finance-partners-closure-scope.ts",
    ],
  },
  {
    closureBlockNr: 10,
    blockTitle: "Regional / Currency Hardening (10)",
    statusNow: "done",
    evidenceBasis: "Tenant-Default statt stiller EUR-Fallbacks + i18n + RC-Registry/Tests.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Nicht: globale FX-/Multi-Currency-Produkttiefe.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE.md",
      "docs/finance/FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE_SUMMARY.md",
      "src/lib/finance/finance-projects-regional-currency-closure-scope.ts",
    ],
  },
  {
    closureBlockNr: 11,
    blockTitle: "Cross-Module Surface → Rechte (11)",
    statusNow: "mostly_done",
    evidenceBasis: "Matrix + Registry + Vitest auf Kernketten; nicht jede Page.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "„Fertig“ = Kern-Surfaces + Export-Gates dokumentiert — volle Page-Menge explizit später.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_CLOSURE.md",
      "docs/finance/FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_CLOSURE_SUMMARY.md",
      "src/lib/finance/finance-projects-cross-module-surface-rights-closure-scope.ts",
    ],
  },
  {
    closureBlockNr: 12,
    blockTitle: "End-to-End Core Flows Smoke (12)",
    statusNow: "done_with_operational_limit",
    evidenceBasis: "Vitest-Smoke-Vertrag für 6 Kernflüsse — alle `passed`.",
    canBeClaimedAsDoneInScope: true,
    claimBoundary: "Kein Pflicht-Vollbrowser-E2E gegen Production in diesem Block; optional Staging/Playwright.",
    primaryEvidencePaths: [
      "docs/finance/FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE.md",
      "docs/finance/FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE_SUMMARY.md",
      "src/lib/finance/finance-projects-end-to-end-core-flows-smoke-scope.ts",
      "src/lib/finance/__tests__/finance-projects-end-to-end-core-flows-smoke.test.ts",
    ],
  },
];

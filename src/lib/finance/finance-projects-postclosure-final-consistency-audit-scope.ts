/**
 * Post-Closure — Final Consistency Audit (FCA): typisierte Registry der gegengeprüften Rest-/Risikopfadgruppen.
 * Quelle: `finance_projects_postclosure_final_consistency_audit.json` (Deliverable FCA-03).
 * Konsolidierung vorhandener Closure-Artefakte — keine zweite fachliche Wahrheit neben den Quellen.
 */

export type FinalConsistencyCriticality = "kritisch" | "wichtig" | "optional" | "unkritisch";

export type FinalConsistencyRiskType =
  | "fachlich"
  | "rechte_rls"
  | "export_runtime"
  | "cross_module"
  | "operational"
  | "ux_semantics"
  | "none_material";

export type FinalConsistencyAuditRegistryRow = {
  readonly pathGroup: string;
  readonly examplePaths: string;
  readonly area: string;
  readonly currentClosureStatus: string;
  readonly riskType: FinalConsistencyRiskType;
  readonly criticality: FinalConsistencyCriticality;
  readonly whyRelevant: string;
  readonly alreadyCoveredBy: string;
  readonly remainingGap: string;
  readonly recommendation: string;
  readonly claimImpact: string;
  readonly notes: string | null;
};

/**
 * Gegenprüfung entlang der JSON-`audit_focus_areas` A–E; Zeilen = konsolidierte Rest-/Risikogruppen (keine Vollinventur).
 */
export const FINANCE_PROJECTS_POSTCLOSURE_FINAL_CONSISTENCY_AUDIT_REGISTRY: readonly FinalConsistencyAuditRegistryRow[] = [
  {
    pathGroup: "A",
    examplePaths:
      "Gesamtheit `**/dashboard/finance/**/page.tsx`, `**/dashboard/projects/**/page.tsx` (laut Master-Ultra-Messzahl: 82 + 55)",
    area: "Restfläche nicht voll inventarisierter Pages",
    currentClosureStatus:
      "FDC-13: 01 + 11 als `bounded_later_scope` / `mostly_done` für vollständige Page→Policy-Zuordnung; nicht `not_done`",
    riskType: "rechte_rls",
    criticality: "wichtig",
    whyRelevant:
      "Ohne flächendeckende Zuordnung können einzelne Seiten fälschlich als „RLS-gesichert“ interpretiert werden (Ultra-/Kill-List-Argumentation).",
    alreadyCoveredBy:
      "FINANCE_PROJECTS_RLS_POLICY_MATRIX_AUDIT.md, FINANCE_PROJECTS_RLS_GAPS_AND_FIXLIST.md, finance-projects-rls-policy-audit-scope.ts; FDC-Registry Block 01",
    remainingGap: "Vollständige Page→Policy-Matrix für alle Pages weiterhin offen (explizit benannt).",
    recommendation:
      "Nur bei Ultra-/Compliance-Anspruch nachziehen; für 13er-Done-Claim weiterhin konservativ begrenzt lassen.",
    claimImpact: "Blockiert nicht den begrenzten FDC-13-Claim; relevant für „Ultra-close_now“.",
    notes: "Messzahlen aus FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md.",
  },
  {
    pathGroup: "B",
    examplePaths:
      "Finance/Projects `**/route.ts` (Exporte, Actions), z. B. zusätzliche Exporte außerhalb der in 03/03a/03b vertieften Liste",
    area: "Actions / route.ts / Exportpfade außerhalb der Kernsmokes",
    currentClosureStatus: "FDC-13 Block 03 `mostly_done`; 03a/03b vertiefen priorisierte Pfade + Aliase + PDF-Gate",
    riskType: "export_runtime",
    criticality: "wichtig",
    whyRelevant: "HTTP-/Browser-Download mit Session bleibt umgebungsabhängig (03b dokumentiert).",
    alreadyCoveredBy:
      "FINANCE_PROJECTS_REPORTS_EXPORTS_SMOKE_AUDIT.md, SMOKE_MATRIX, SMOKE_DEEPENING*.md, REMAINING_GAPS_CLOSURE.md; finance-projects-reports-exports-*-scope.ts",
    remainingGap: "Nicht jeder Exportpfad einzeln als Live-E2E belegt.",
    recommendation: "Weitere Pfade nur priorisiert smoke-nah ergänzen (wie 03a/03b).",
    claimImpact: "Für FDC-13 akzeptabel begrenzt; für „jeden Export live“ nicht.",
    notes: null,
  },
  {
    pathGroup: "B",
    examplePaths: "Steering External Delivery API + Cron-Pfade",
    area: "Betrieb nahe route handlers / APIs",
    currentClosureStatus: "FDC-13 Block 02 `done_with_operational_limit`",
    riskType: "operational",
    criticality: "kritisch",
    whyRelevant:
      "Kill-List Ultra: produktiver Mail/Digest/Cron-Fluss ohne belegte Remote-Umgebung würde einen unstützten Produktions-Claim erlauben.",
    alreadyCoveredBy:
      "FINANCE_STEERING_DELIVERY_GO_LIVE_CLOSURE.md / RUNBOOK / CHECK_MATRIX (genannt in finance-projects-final-done-claim-scope Block 02); MASTER_KILL_LIST_ULTRA Zeile Steering-Delivery",
    remainingGap: "Deployment-spezifische Secrets, Cron, Monitoring, Incident-Playbooks.",
    recommendation: "Go-Live-Checklisten in Zielumgebung abarbeiten; nicht im Repo allein schließbar.",
    claimImpact: "Kritisch für undisguised „Production live“-Aussage; im FDC-Sinn operational begrenzt.",
    notes: null,
  },
  {
    pathGroup: "C",
    examplePaths:
      "Weitere Finance↔Projects-Sprünge jenseits der in Cross-Module-11/11a dokumentierten Kernjourneys (z. B. weitere Deep-Links aus Projects-Hub-KPIs)",
    area: "Cross-module Zugriffssprünge",
    currentClosureStatus: "FDC-13 Block 11 `mostly_done`; 11a erweitert dokumentierte Fläche",
    riskType: "cross_module",
    criticality: "optional",
    whyRelevant: "Jeder neue Sprung braucht Quell- und Ziel-Guard-Klarstellung.",
    alreadyCoveredBy:
      "FINANCE_PROJECTS_CROSS_MODULE_SURFACE_RIGHTS_CLOSURE.md, MATRIX; FINANCE_PROJECTS_CROSS_MODULE_RIGHTS_DEEPENING.md; finance-projects-cross-module-rights-deepening-scope.ts",
    remainingGap: "Nicht jeder denkbare Sprung einzeln tabelliert.",
    recommendation: "Neue Sprünge nach gleichem Muster dokumentieren, wenn sie produktkritisch werden.",
    claimImpact: "Gering für den aktuellen 13er-Claim; wichtig bei neuen Features.",
    notes: null,
  },
  {
    pathGroup: "C",
    examplePaths:
      "Ist / Abrechnung / Forecast-vs-Ist (parallele Bausteine laut Master-Ultra-Zeile)",
    area: "Fachliche Zielbild-Kohärenz",
    currentClosureStatus: "FDC-13 Block 06 `mostly_done`; Ultra: `needs_product_decision`",
    riskType: "fachlich",
    criticality: "wichtig",
    whyRelevant: "Mehrere KPI-/Ist-Stränge ohne dokumentierte Single-KPI-Wahrheit können Missverständnisse erzeugen.",
    alreadyCoveredBy: "FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md; MASTER_KILL_LIST_ULTRA (parallele Bausteine)",
    remainingGap: "Produktentscheid „Einheit vs. bewusst getrennt“.",
    recommendation: "Produkt/PMO: Zielbild schärfen oder Navigation/Labels explizit als parallel kennzeichnen.",
    claimImpact: "Beeinflusst Ultra-Done-Readiness; FDC-13 bleibt mit mostly_done transparent.",
    notes: null,
  },
  {
    pathGroup: "A",
    examplePaths: "`projects/.../work/abnahmen/page.tsx` (Kill-List: Platzhalter)",
    area: "UX vs. Navigations-Erwartung",
    currentClosureStatus: "Kill-List: `exclude_from_done_claim`+repair; FDC-05 `done` im ersten definierten Scope (Abnahmen-Route) — Gegenprüfung: Platzhalter-Inhalt vs. „done“-Wortlaut",
    riskType: "ux_semantics",
    criticality: "wichtig",
    whyRelevant: "Navigations-Eintrag kann „fertigen“ Workspace suggerieren (Kill-List-Begründung).",
    alreadyCoveredBy: "FINANCE_PROJECTS_MASTER_KILL_LIST_ULTRA.md; FDC-05 Zeile in FINAL_DONE_CLAIM.md",
    remainingGap: "Platzhalter bleibt bis zur Produktentscheidung/Implementierung.",
    recommendation: "Entweder implementieren, Nav-Eintrag begrenzen, oder explizit aus Done-Claim-Aussagen zu Abnahmen-„Produktreife“ ausnehmen.",
    claimImpact: "Wichtig für ehrliche Nutzerkommunikation; siehe Claim-Grenze FDC §2.",
    notes: "Kill-List-Eintrag `page 2.tsx` im aktuellen Repo-Stand nicht gefunden (vermutlich bereits bereinigt).",
  },
  {
    pathGroup: "D",
    examplePaths: "Staging-/Playwright-Smokes, Production-Browser-E2E",
    area: "Betriebs- und Go-Live-Restgrenzen",
    currentClosureStatus: "FDC-13 Block 12 `done_with_operational_limit`; `bounded_operational_limitations` für optionale Browser-Smokes",
    riskType: "operational",
    criticality: "optional",
    whyRelevant: "Erhöht Vertrauen, ist aber nicht Teil des Vitest-Pflichtvertrags von Block 12.",
    alreadyCoveredBy: "FINANCE_PROJECTS_END_TO_END_CORE_FLOWS_SMOKE.md, MATRIX, finance-projects-end-to-end-core-flows-smoke-scope.ts",
    remainingGap: "Kein verpflichtender Playwright-Katalog im Closure-12-Pflichtumfang.",
    recommendation: "In CI/Umgebung optional nachziehen.",
    claimImpact: "Unkritisch für den dokumentierten FDC-13-Claim.",
    notes: null,
  },
  {
    pathGroup: "E",
    examplePaths: "Ultra-Audit „close_now = 0“ für Module in MASTER_CLOSE_OR_CUT_MATRIX",
    area: "Kritikalitätsklassifikation / Ultra vs. FDC",
    currentClosureStatus: "Ultra-Matrix: `done_claim_zaehlt_mit = true` für 0 Module; FDC-13 dennoch „Ja“ im begrenzten Closure-Sinn",
    riskType: "none_material",
    criticality: "unkritisch",
    whyRelevant: "Zwei verschiedene Strengen — Missverständnis würde falsche externe Kommunikation erzeugen.",
    alreadyCoveredBy:
      "FINANCE_PROJECTS_MASTER_CLOSE_OR_CUT_MATRIX.md; FINANCE_PROJECTS_FINAL_DONE_CLAIM.md §2 Claim-Grenze; finance-projects-final-done-claim-scope.ts",
    remainingGap: "Externe Leser müssen Ultra vs. 13er-Claim unterscheiden.",
    recommendation: "Kommunikation immer mit Claim-Grenze (FDC §2) koppeln.",
    claimImpact: "Formal unkritisch, solange Grenze mitgesagt wird.",
    notes: null,
  },
] as const;

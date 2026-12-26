/**
 * Closure 06/13 — Forecast vs. Actual: typisierte Baustein-Registry (Zielbild + Evidence).
 * Quelle: `finance_projects_closure_06_of_13_forecast_vs_actual_target_model.json` (FVA-06-03).
 * Hinweis: Keine fachliche Neuerfindung — Einstufung leitet sich aus Repo-Pfaden und bestehenden Modul-Kommentaren ab.
 */

export type FvaDecisionVocab =
  | "canonical_core_view"
  | "supporting_view"
  | "keep_split"
  | "partial_unify"
  | "later_unify"
  | "not_a_core_truth";

export type FvaCanonicalOrSupporting = "canonical_core_view" | "supporting_view" | "not_a_core_truth";

export type FvaKeepSplitOrUnify = "keep_split" | "partial_unify" | "later_unify";

export type ForecastVsActualBuildingBlock = {
  readonly id: string;
  readonly buildingBlock: string;
  readonly repoPathOrSurface: string;
  readonly currentRole: string;
  readonly currentDataBasis: string;
  readonly currentUserMeaning: string;
  readonly targetRole: string;
  readonly canonicalOrSupporting: FvaCanonicalOrSupporting;
  readonly keepSplitOrUnify: FvaKeepSplitOrUnify;
  readonly decision: FvaDecisionVocab;
  readonly rationale: string;
  readonly followUpAction: string;
  readonly evidencePaths: readonly string[];
};

/**
 * Konsolidiert gemäß JSON `must_analyze_existing_building_blocks` und zugehöriger Surfaces.
 */
export const FINANCE_PROJECTS_FORECAST_VS_ACTUAL_BUILDING_BLOCKS: readonly ForecastVsActualBuildingBlock[] = [
  {
    id: "fbas1-bva-card",
    buildingBlock: "ProjectBudgetVsActualCard (FBAS1 Projekt-Rollup)",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectBudgetVsActualCard.tsx",
    currentRole: "Projekt-Kurzrollup Plan (FPBF) vs. Ist-Umsatz aus Ausgangsrechnungen (kanonische FBAS1-Ist-Familie invoice)",
    currentDataBasis:
      "`loadProjectBudgetVsActualRollup` / `plan-budget-lines` + `finance_invoices` gemäß Kommentar in `budget-vs-actual-service.ts` (keine Vermischung mit anderen Ist-Familien ohne Modus)",
    currentUserMeaning: "Schnell prüfen, ob geplanter Umsatz/Rechnungs-Ist pro Währung auseinanderläuft; Link in Finance-BvA",
    targetRole: "Unverändert: Leit-Kurzansicht für monetären Plan-vs.-Rechnungs-Ist auf Projekt-Commercials",
    canonicalOrSupporting: "canonical_core_view",
    keepSplitOrUnify: "keep_split",
    decision: "canonical_core_view",
    rationale:
      "Klar abgegrenzte Datenbasis (FPBF vs. invoice revenue); eigener Modus-Stack in FBAS-Doku — nicht identisch mit Stunden-Forecast",
    followUpAction: "Nächster Block: IA-Beschriftung/Intro auf Commercials, dass diese Karte **nur** die FBAS1-Rechnungs-Ist-Familie meint",
    evidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectBudgetVsActualCard.tsx",
      "src/lib/finance/budget-vs-actual-service.ts",
    ],
  },
  {
    id: "fbas1-service",
    buildingBlock: "budget-vs-actual-service (FBAS1/FBCP1/FBVC1/FBEP1)",
    repoPathOrSurface: "src/lib/finance/budget-vs-actual-service.ts",
    currentRole: "Serverseitige Rollups getrennte Ist-Familien; Projektbezug",
    currentDataBasis: "Finance-Tabellen je Modus; siehe Dateikopf-Kommentare",
    currentUserMeaning: "Maschinenraum für BvA-Karten und Finance-Seite",
    targetRole: "Bleibt kanonische Implementierung für BvA-Ist-Quellen",
    canonicalOrSupporting: "supporting_view",
    keepSplitOrUnify: "keep_split",
    decision: "supporting_view",
    rationale: "Kein Endnutzer-Widget, aber tragende Logik für die monetäre Kernansicht",
    followUpAction: "Kein Zusammenlegen mit Stunden-Read-Models ohne neues Modus-Design (Doku FBAX2/FCMB1)",
    evidencePaths: ["src/lib/finance/budget-vs-actual-service.ts"],
  },
  {
    id: "plca1-hours-card",
    buildingBlock: "ProjectHoursForecastCommercialsCard (PLCA1 P5/P6)",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx",
    currentRole: "Aufgelöste Planstunden, Zellen-Metriken, monetarisierte Stunden-Forecast-Anzeige im gleichen Zeitraum wie Budget/Forecast-Input",
    currentDataBasis:
      "`loadProjectHoursForecastCommercialsSnapshot` → `project-cost-forecast-input-read-model` / PCAF P4 + P6",
    currentUserMeaning: "Kapazitäts-/Kostenseite des Zuordnungs-Forecasts sehen, inkl. Warnungen (uncovered, mismatch)",
    targetRole: "Unverändert: Leit-Kurzansicht für **Stunden- und Zuordnungs-Forecast** inkl. optionaler Monetarisierung",
    canonicalOrSupporting: "canonical_core_view",
    keepSplitOrUnify: "keep_split",
    decision: "canonical_core_view",
    rationale:
      "Andere Aussageebene als Rechnungsumsatz-Ist: Planning-Assignments vs. Tarife/FX, nicht Rechnungsbuch",
    followUpAction: "Nächster Block: gleiche IA-Klarstellung; Verweis auf `commercials/budget-forecast` als Tiefgang",
    evidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx",
      "src/lib/projects/project-hours-forecast-commercials-read-model.ts",
    ],
  },
  {
    id: "plca1-read-model",
    buildingBlock: "project-hours-forecast-commercials-read-model",
    repoPathOrSurface: "src/lib/projects/project-hours-forecast-commercials-read-model.ts",
    currentRole: "Snapshot-Bauer für Commercials-Karte; PCAF-Kontraktkopplung",
    currentDataBasis: "`loadProjectCostForecastFoundation`, `loadProjectCostForecastInputContext`, FX, P4-Mismatch-Gate",
    currentUserMeaning: "Indirekt — liefert Daten für Karte/Overview",
    targetRole: "Support-Modul der Stunden-Kernansicht",
    canonicalOrSupporting: "supporting_view",
    keepSplitOrUnify: "keep_split",
    decision: "supporting_view",
    rationale: "Technische Schicht; keine eigenständige Produktaussage",
    followUpAction: "Bei Konsolidierungs-UI nur Typen/Props anfassen, keine Zusammenlegung mit FPTRM1 ohne Spec",
    evidencePaths: ["src/lib/projects/project-hours-forecast-commercials-read-model.ts"],
  },
  {
    id: "fptrm1-finance-read-model",
    buildingBlock: "project-finance-read-model (FPTRM1)",
    repoPathOrSurface: "src/lib/projects/project-finance-read-model.ts",
    currentRole: "Projektbezogene Rechnungen + KPIs + Freigaben",
    currentDataBasis: "`finance_invoices` + Projektachsen-Freigabe laut Dateikopf",
    currentUserMeaning: "Operative Finanzlage / Liste — nicht Forecast-vs-Plan-Rahmen",
    targetRole: "Kanonische Rechnungs-/Forderungs-Sicht auf Projektebene (getrennt von BvA-Rollup und Stundenforecast)",
    canonicalOrSupporting: "supporting_view",
    keepSplitOrUnify: "keep_split",
    decision: "supporting_view",
    rationale:
      "Beantwortet „welche Rechnungen / Freigaben“ — nicht die aggregierte Plan-vs.-Ist-Frage und nicht Stundenforecast",
    followUpAction: "Overview-Texte prüfen, dass keine implizite „Forecast-vs-Ist“-Behauptung entsteht",
    evidencePaths: ["src/lib/projects/project-finance-read-model.ts"],
  },
  {
    id: "pf-tracking-overview",
    buildingBlock: "ProjectFinanceTrackingOverview",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx",
    currentRole: "Rechnungsliste + KPIs; optional Einbindung hours_monetary aus Snapshot",
    currentDataBasis: "FPTRM1 + optional `hoursForecastSnapshot.hours_monetary_forecast`",
    currentUserMeaning: "End-to-End-Tracking; Stunden-Monetärblock als ergänzende Zeile",
    targetRole: "Integrations-Oberfläche mit klar getrennten Untersektionen",
    canonicalOrSupporting: "supporting_view",
    keepSplitOrUnify: "keep_split",
    decision: "partial_unify",
    rationale: "Zeigt mehrere Kanons nebeneinander — erlaubte „Nebeneinander“, aber keine numerische Single-KPI",
    followUpAction: "IA: visuelle Trennung/Überschriften zwischen Rechnungs-Kern und Stunden-Monetär-Spiegel",
    evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx"],
  },
  {
    id: "commercials-page",
    buildingBlock: "Commercials page",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx",
    currentRole: "Orchestriert Karten in fester Reihenfolge",
    currentDataBasis: "Mehrere Loader parallel",
    currentUserMeaning: "Einstieg Projekt-Commercials",
    targetRole: "Container mit erklärbarer Reihenfolge der **Stränge**",
    canonicalOrSupporting: "supporting_view",
    keepSplitOrUnify: "keep_split",
    decision: "keep_split",
    rationale: "Die Seite darf nicht als eine verschmolzene Wahrheit gelesen werden",
    followUpAction: "Kurze einleitende Copy / Abschnittsmarker (nächster Umsetzungsblock)",
    evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx"],
  },
  {
    id: "budget-forecast-page",
    buildingBlock: "commercials/budget-forecast/page.tsx",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx",
    currentRole: "Tiefer PCAF-/Kostenforecast-Arbeitsbereich",
    currentDataBasis: "Mehrere project-cost-forecast-* und PCAR1-UI",
    currentUserMeaning: "Forecast- und Monetarisierungs-Detailkonfiguration",
    targetRole: "Detail-Leitseite für Stunden-/Kosten-Forecast-Strang",
    canonicalOrSupporting: "canonical_core_view",
    keepSplitOrUnify: "keep_split",
    decision: "canonical_core_view",
    rationale: "Tiefenansicht bleibt eigenständig; nicht mit BvA-Seite vereinheitlichen",
    followUpAction: "Optional später: Querverweise mit Disclaimer zu BvA (later_unify auf Navigationsebene)",
    evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx"],
  },
  {
    id: "fpbf-plan-budget-card",
    buildingBlock: "ProjectPlanBudgetFoundationCard (FPBF1)",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectPlanBudgetFoundationCard.tsx",
    currentRole: "Summe kanonischer Planzeilen aus Finance, read-only",
    currentDataBasis: "`aggregatePlanBudgetByProject` / Szenario",
    currentUserMeaning: "Plan-Budget-Hook vor BvA und Forecast",
    targetRole: "Support: Planbasis für BvA und für Kontext zum Forecast",
    canonicalOrSupporting: "supporting_view",
    keepSplitOrUnify: "keep_split",
    decision: "supporting_view",
    rationale: "Plan-Summe, keine Ist-Stunden",
    followUpAction: "In IA-Klarstellung als „Planbasis (Finance)“ benennen",
    evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectPlanBudgetFoundationCard.tsx"],
  },
  {
    id: "finance-bva-surface",
    buildingBlock: "Finance Budget vs. Actual Seite",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx (und zugehörige Client/Filter)",
    currentRole: "Mandantenweite BvA-Tiefe inkl. Modus-Familien",
    currentDataBasis: "FBAS1 + erweiterte Familien laut Finance-Doku",
    currentUserMeaning: "Analytische Tiefe und Moduswahl",
    targetRole: "Systemweite Leitfläche für monetäre Plan-vs.-Ist",
    canonicalOrSupporting: "canonical_core_view",
    keepSplitOrUnify: "keep_split",
    decision: "canonical_core_view",
    rationale: "Projekt-Karte linkt hierher — kanonische Vertiefung",
    followUpAction: "Projekt-Deep-Link-Parameter in Smoke/IA prüfen (bereits genutzt in ProjectBudgetVsActualCard)",
    evidencePaths: [
      "src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx",
      "src/lib/finance/budget-vs-actual-service.ts",
    ],
  },
];

/** Kurzfassung der Zieldefinition — konsistent mit FVA-06-01/02/04. */
export const FINANCE_PROJECTS_FORECAST_VS_ACTUAL_TARGET_DEFINITION =
  "Zwei kanonische Antwortstränge ohne eine zusammengelegte Single-KPI: (1) monetärer Plan vs. Rechnungs-Ist (FBAS1/FPBF) über ProjectBudgetVsActualCard und Finance-BvA; (2) Stunden-/Zuordnungs-Forecast inkl. optionaler Monetarisierung (PLCA1/PCAF) über ProjectHoursForecastCommercialsCard und budget-forecast. FPTRM1 bleibt kanonische Rechnungs-/Freigaben-Sicht, nicht Forecast-vs-Ist." as const;

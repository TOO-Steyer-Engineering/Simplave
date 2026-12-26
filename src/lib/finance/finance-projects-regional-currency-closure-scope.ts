/**
 * Closure 10/13 — Regional / Currency Hardening: typisierte Baustein-Registry.
 * Quelle: `finance_projects_closure_10_of_13_regional_currency_hardening.json` (RC-10-03).
 */

export type Rc10ClosureReadiness = "high" | "medium" | "low";

export type Rc10DecisionVocab =
  | "close_now"
  | "execute_now"
  | "stabilize_now"
  | "confirm_as_stable"
  | "defer_with_scope_label"
  | "needs_product_decision"
  | "not_in_current_scope";

export type Rc10IssueTypeVocab =
  | "formatting_consistency"
  | "currency_fallback"
  | "regional_copy_clarity"
  | "display_semantics"
  | "fx_context_hint"
  | "scope_confirmation";

export type RegionalCurrencyClosureBuildingBlock = {
  readonly id: string;
  readonly buildingBlock: string;
  readonly repoPathOrSurface: string;
  readonly issueType: Rc10IssueTypeVocab;
  readonly currentState: string;
  readonly closureReadiness: Rc10ClosureReadiness;
  readonly decision: Rc10DecisionVocab;
  readonly repoAction: string;
  readonly rationale: string;
  readonly notes: string;
};

export const FINANCE_PROJECTS_REGIONAL_CURRENCY_CLOSURE_BLOCKS: readonly RegionalCurrencyClosureBuildingBlock[] = [
  {
    id: "project-finance-tracking-overview-kpi-currency",
    buildingBlock: "ProjectFinanceTrackingOverview — KPI-Anzeigewährung ohne Rechnung",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx",
    issueType: "currency_fallback",
    currentState:
      "Vor RC-10: `primaryCurrency = invoices[0]?.currency_code ?? \"EUR\"` — stiller ISO-Fallback, nicht Tenant-`defaultCurrencyCode`.",
    closureReadiness: "high",
    decision: "stabilize_now",
    repoAction:
      "Fallback auf `regionalSettings.defaultCurrencyCode`; bei `invoices.length === 0` sichtbarer i18n-Hinweis `projectFinanceTracking.kpis.displayCurrencyWhenNoInvoices`.",
    rationale:
      "Entspricht dem dokumentierten Audit-Befund (FINANCE_PROJECTS_MASTER_COMPLETION_AUDIT.md): EUR-Hardcode für leere Rechnungslisten; keine neue Architektur.",
    notes: "Weiterhin keine Multi-Currency-Gesamtsumme über Rechnungen hinweg behauptet.",
  },
  {
    id: "budget-forecast-primary-currency",
    buildingBlock: "Commercials Budget/Forecast — Primärwährung für Stunden-Monetarisierung",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx",
    issueType: "currency_fallback",
    currentState: 'Vor RC-10: `?? "EUR"` parallel zur Overview-Logik.',
    closureReadiness: "high",
    decision: "stabilize_now",
    repoAction: "Primärwährung aus `regionalSettings.defaultCurrencyCode`, wenn keine Rechnung im Foundation-Finance-Context.",
    rationale: "Gleicher UX-Vertrag wie Overview; `loadEffectiveRegionalSettings` war bereits auf der Seite verfügbar.",
    notes: "FX-/PCAR1-Logik unverändert; nur Anzeige-/Basis-ISO-Quelle für fehlende Rechnung.",
  },
  {
    id: "project-hours-forecast-commercials-card",
    buildingBlock: "ProjectHoursForecastCommercialsCard",
    repoPathOrSurface: "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx",
    issueType: "scope_confirmation",
    currentState: "Nutzt durchgängig `formatCurrencyRegional` mit Read-Model-`primary_currency_code`; kein stiller EUR-Literal-Fallback in dieser Komponente.",
    closureReadiness: "high",
    decision: "confirm_as_stable",
    repoAction: "Keine Änderung in RC-10.",
    rationale: "JSON: ausreichend stabile Flächen explizit bestätigen statt künstliche Arbeit.",
    notes: "i18n enthält bereits FX-/Multi-Currency-Hinweise (`hoursForecastCardMonetaryMultiCurrencyNote`).",
  },
  {
    id: "format-currency-regional-core",
    buildingBlock: "formatCurrencyRegional / EffectiveRegionalSettings",
    repoPathOrSurface: "src/lib/regional/format.ts, loadEffectiveRegionalSettings",
    issueType: "display_semantics",
    currentState: "Zentraler Vertrag: optionale Dokumentwährung, sonst Tenant-Default; letzter ISO-Fallback nur in Loader-Typen (siehe REPO_CURRENCY_LITERAL_AUDIT.md).",
    closureReadiness: "high",
    decision: "confirm_as_stable",
    repoAction: "Keine Änderung in RC-10.",
    rationale: "Keine neue Währungsarchitektur; RC-10 baut darauf auf.",
    notes: "RC-10 fokussiert auf die zwei identifizierten Commercials-Pfade mit `?? \"EUR\"`.",
  },
  {
    id: "global-fx-engine-scope",
    buildingBlock: "FX-Engine / Multi-Currency-Tiefe (Tenant-Szenarien, gemischte Portfolios)",
    repoPathOrSurface: "n/a (Produkt-Backlog)",
    issueType: "fx_context_hint",
    currentState: "Teilweise dokumentiert als spätere Vertiefung (Master-Audits, PLCA1 P7b).",
    closureReadiness: "low",
    decision: "defer_with_scope_label",
    repoAction: "Nicht Teil von Closure 10.",
    rationale: "JSON hard_rules: keine globale Rechenlogik-Umschreibung, keine neue FX-Engine.",
    notes: "FX-Hinweise in UI bleiben; keine zusätzliche Engine in diesem Block.",
  },
];

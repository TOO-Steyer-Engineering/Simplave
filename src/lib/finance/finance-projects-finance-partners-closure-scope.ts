/**
 * Closure 09/13 — Finance Partners Stub: typisierte Baustein-Registry.
 * Quelle: `finance_projects_closure_09_of_13_finance_partners_stub_resolution.json` (FPT-09-03).
 */

export type FptClosureReadiness = "high" | "medium" | "low";

export type FptExecuteNowOrLater = "execute_now" | "later";

export type FptDecisionVocab =
  | "close_now"
  | "execute_now"
  | "stabilize_now"
  | "redirect_now"
  | "defer_with_scope_label"
  | "needs_product_decision"
  | "not_in_current_scope";

export type FinancePartnersClosureBuildingBlock = {
  readonly id: string;
  readonly buildingBlock: string;
  readonly repoPathOrSurface: string;
  readonly currentState: string;
  readonly currentUserValue: string;
  readonly closureReadiness: FptClosureReadiness;
  readonly executeNowOrLater: FptExecuteNowOrLater;
  readonly decision: FptDecisionVocab;
  readonly rationale: string;
  readonly repoAction: string;
  readonly evidencePaths: readonly string[];
};

export const FINANCE_PARTNERS_CLOSURE_BUILDING_BLOCKS: readonly FinancePartnersClosureBuildingBlock[] = [
  {
    id: "finance-partners-hub-page",
    buildingBlock: "Finance Partners Route (`/dashboard/finance/partners`)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/partners/page.tsx",
    currentState:
      "Vor Closure 09 nur Kurzbeschreibung (`groupDescs`); ohne Gate, ohne CTAs, ohne Einordnung als Hub.",
    currentUserValue: "Einstieg aus Navigation wirkte semantisch leer bzw. wie Stub.",
    closureReadiness: "high",
    executeNowOrLater: "execute_now",
    decision: "stabilize_now",
    rationale:
      "Kleiner ehrlicher Hub passt zu Finance-Hub-Muster (vgl. Documents) ohne neue Partner-Domäne oder Migration.",
    repoAction:
      "Seite mit `requireFinanceRead`, Callout, Badge „Hub v1“, Kacheln zu Kunden/Lieferanten (`Routes.finance.*`), Hinweis zur Sidebar; i18n `finance.partnersHub.*`.",
    evidencePaths: [
      "src/app/(main)/dashboard/finance/partners/page.tsx",
      "src/i18n/messages/en.ts",
      "src/lib/routes.ts",
    ],
  },
  {
    id: "finance-section-tree-partners",
    buildingBlock: "Finance Section Tree — Gruppe „Partners“",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/FinanceSectionTree.tsx",
    currentState: "Partners-Gruppe verlinkt partners, customers, vendors konsistent.",
    currentUserValue: "Sidebar-Navigation zu Stammdaten-Einstiegen.",
    closureReadiness: "high",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Keine strukturelle Änderung nötig; Hub-Seite spiegelt dieselbe Logik.",
    repoAction: "Unverändert in diesem Block.",
    evidencePaths: ["src/app/(main)/dashboard/finance/FinanceSectionTree.tsx"],
  },
  {
    id: "finance-customers-surface",
    buildingBlock: "Kunden (Finance)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/customers/",
    currentState: "Eigene operative Finance-Oberfläche für Kundenstammdaten.",
    currentUserValue: "Hauptarbeitsfläche Kunden; kanonischer Einstieg.",
    closureReadiness: "high",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Nicht Ziel von Closure 09; vom Partners-Hub nur verlinkt.",
    repoAction: "Keine Änderung in diesem Block.",
    evidencePaths: ["src/lib/routes.ts"],
  },
  {
    id: "finance-vendors-surface",
    buildingBlock: "Lieferanten (Finance Core Vendors)",
    repoPathOrSurface: "src/app/(main)/dashboard/finance/finance-core-vendors/",
    currentState: "Eigene operative Finance-Oberfläche für Lieferanten.",
    currentUserValue: "Hauptarbeitsfläche Lieferanten; kanonischer Einstieg.",
    closureReadiness: "high",
    executeNowOrLater: "later",
    decision: "close_now",
    rationale: "Nicht Ziel von Closure 09; vom Partners-Hub nur verlinkt.",
    repoAction: "Keine Änderung in diesem Block.",
    evidencePaths: ["src/lib/routes.ts"],
  },
  {
    id: "redirect-alternative",
    buildingBlock: "Alternative: Redirect partners → customers (nicht gewählt)",
    repoPathOrSurface: "n/a (Entscheidungsoption)",
    currentState: "Im JSON als ehrliche Option genannt.",
    currentUserValue: "Würde Stub eliminieren, verwischt aber „Partners“-Semantik vs. Kunden-only.",
    closureReadiness: "medium",
    executeNowOrLater: "later",
    decision: "not_in_current_scope",
    rationale:
      "Repo erlaubt belastbaren kleinen Hub mit Links zu beiden Stammdatenflächen; Redirect nicht nötig.",
    repoAction: "Nicht umgesetzt.",
    evidencePaths: ["docs/finance/FINANCE_PROJECTS_FINANCE_PARTNERS_DECISION_MATRIX.md"],
  },
];

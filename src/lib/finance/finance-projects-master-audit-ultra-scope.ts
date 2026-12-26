/**
 * Ultra v3 Master Audit — Scope-, Evidence- und Close-or-Cut-Registry.
 * Quelle: `finance_projects_master_completion_audit_ultra_v3.json` (MUA-05).
 * Keine Laufzeitlogik.
 */

export type UltraTrafficLight = "gruen" | "gelb" | "rot" | "grau";

export type UltraCloseOrCut =
  | "close_now"
  | "close_after_fix"
  | "cut_from_done_claim"
  | "cut_or_merge"
  | "defer_explicitly"
  | "needs_product_decision";

export type UltraKillKlassifikation =
  | "delete_candidate"
  | "merge_candidate"
  | "repair_before_close"
  | "exclude_from_done_claim"
  | "defer_explicitly"
  | "needs_decision";

export type UltraModuleBucket =
  | "Finance Steering (A1-A12d inkl. Ops und Remote-Readiness-Doku)"
  | "Finance Overview / IA / Dashboard-Handoffs"
  | "Receivables / Open Items / Dunning / Collections"
  | "Liabilities / AP / Vendor Payment Runs / Auszahlungspfade"
  | "Payments / Payment Confirmations / Geldbewegungen"
  | "Expense Receipts / Finance Documents / Dokumentketten"
  | "Project Finance"
  | "Project Hours Forecast / monetarisierte Stunden / FX-Vertrag"
  | "Ist-Stunden / Abrechnung / Forecast-vs-Ist"
  | "Project Dashboards / Projektgrafiken / Projekt-Detailseiten"
  | "Reports / Exports / PDF / Viewer / Dokumentdarstellung"
  | "Notifications / Workflow / Assignment / Delivery / Diagnostics"
  | "Cross-module permissions / routing / visibility / deep links"
  | "Gemeinsame Integrationen zwischen Finance und Projects";

export type UltraAuditRow = {
  modul: UltraModuleBucket;
  ampel: UltraTrafficLight;
  closeOrCut: UltraCloseOrCut;
  /** JSON-Regel: nur true bei close_now */
  doneClaimZaehltMit: boolean;
  evidencePaths: readonly string[];
  begruendungKurz: string;
};

/**
 * Ultra Close-or-Cut: Kein Modul-Bucket erfüllt gleichzeitig
 * fachliche Vollständigkeit + UI + kanonische Datenquelle + Rechtekonsistenz (RLS nachgewiesen)
 * + belastbaren Qualitätsnachweis + Go-Live — daher doneClaimZaehltMit durchgängig false.
 */
export const FINANCE_PROJECTS_ULTRA_AUDIT_ROWS: readonly UltraAuditRow[] = [
  {
    modul: "Finance Steering (A1-A12d inkl. Ops und Remote-Readiness-Doku)",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: [
      "src/app/(main)/dashboard/finance/steering/page.tsx",
      "src/lib/finance/__tests__/",
      "src/app/api/finance/steering/external-delivery/outbox/route.ts",
      "src/app/api/finance/steering/external-delivery/digest/route.ts",
      "docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md",
    ],
    begruendungKurz: "Repo stark; RLS-Matrix + Remote Go-Live Delivery fehlen.",
  },
  {
    modul: "Finance Overview / IA / Dashboard-Handoffs",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: [
      "src/app/(main)/dashboard/finance/page.tsx",
      "src/app/(main)/dashboard/finance/FinanceSectionTree.tsx",
      "src/lib/finance/finance-core-nav.ts",
    ],
    begruendungKurz: "IA-SoT ja; eingebettete KPI-Datenhärte nicht flächendeckend belegt.",
  },
  {
    modul: "Receivables / Open Items / Dunning / Collections",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/finance/open-items/page.tsx", "src/lib/finance/__tests__/open-items-farw3-aggregates.test.ts"],
    begruendungKurz: "Tests stichprobenartig; RLS/Smoke nicht geschlossen.",
  },
  {
    modul: "Liabilities / AP / Vendor Payment Runs / Auszahlungspfade",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx", "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/page.tsx"],
    begruendungKurz: "Operative Fläche groß ohne Gesamtnachweis.",
  },
  {
    modul: "Payments / Payment Confirmations / Geldbewegungen",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/finance/payments/page.tsx", "src/app/(main)/dashboard/finance/finance-core-payment-confirmations/page.tsx"],
    begruendungKurz: "Wie AP; kein Done ohne RLS/Smoke.",
  },
  {
    modul: "Expense Receipts / Finance Documents / Dokumentketten",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/finance/documents/page.tsx", "src/app/(main)/dashboard/finance/document-registry/page.tsx"],
    begruendungKurz: "Viewer/Ketten heterogen.",
  },
  {
    modul: "Project Finance",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx", "src/lib/projects/project-finance-read-model.ts"],
    begruendungKurz: "Read-Model + Tests; EUR-Fallback + RLS offen.",
  },
  {
    modul: "Project Hours Forecast / monetarisierte Stunden / FX-Vertrag",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx",
      "src/lib/projects/project-hours-forecast-commercials-read-model.ts",
    ],
    begruendungKurz: "Sichtbar + regional; Tenant/Szenario-Grenzen nicht Ultra-geschlossen.",
  },
  {
    modul: "Ist-Stunden / Abrechnung / Forecast-vs-Ist",
    ampel: "gelb",
    closeOrCut: "needs_product_decision",
    doneClaimZaehltMit: false,
    evidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectBudgetVsActualCard.tsx",
      "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
    ],
    begruendungKurz: "Parallele UI-Wahrheiten + Abnahmen-Platzhalter → Produktentscheid + Reparatur nötig.",
  },
  {
    modul: "Project Dashboards / Projektgrafiken / Projekt-Detailseiten",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/projects/[projectId]/page.tsx", "src/app/(main)/dashboard/projects/ProjectsHubClient.tsx"],
    begruendungKurz: "Breit; Testdichte geringer als Finance-Lib.",
  },
  {
    modul: "Reports / Exports / PDF / Viewer / Dokumentdarstellung",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts", "src/app/(main)/dashboard/projects/reports/"],
    begruendungKurz: "Routen da; produktive Nutzbarkeit ohne Smoke nicht belegt.",
  },
  {
    modul: "Notifications / Workflow / Assignment / Delivery / Diagnostics",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/lib/finance/finance-steering-a11a-external-delivery.ts", "src/app/(main)/dashboard/settings/finance/steering-ops/page.tsx"],
    begruendungKurz: "Code stark; Betrieb/Remote nicht belegt.",
  },
  {
    modul: "Cross-module permissions / routing / visibility / deep links",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/lib/permissions/requirePermission.ts", "src/lib/routes.ts", "database/migrations/"],
    begruendungKurz: "Gates sichtbar; RLS-Gesamtnachweis fehlt.",
  },
  {
    modul: "Gemeinsame Integrationen zwischen Finance und Projects",
    ampel: "gelb",
    closeOrCut: "close_after_fix",
    doneClaimZaehltMit: false,
    evidencePaths: ["src/lib/projects/project-finance-read-model.ts", "src/lib/projects/projects-dashboard-hub-kpis.ts"],
    begruendungKurz: "Kanonische Verknüpfungen teilweise; kein Ultra-Closed ohne Querschnitt-RLS/Smoke.",
  },
];

/** Push und ähnliche explizit späteren Kanäle — nicht gegen Abschluss gewichtet. */
export const FINANCE_PROJECTS_ULTRA_DEFER_EXPLICIT: readonly { label: string; evidence: string }[] = [
  { label: "Push (Steering A12c)", evidence: "docs/finance/FINANCE_STEERING_A12C_CHANNELS.md" },
];

export type UltraKillListEntry = {
  item: string;
  pfad: string;
  typ: string;
  problem: string;
  warum_fuer_done_claim_gefaehrlich: string;
  klassifikation: UltraKillKlassifikation;
  empfohlene_entscheidung: string;
};

export const FINANCE_PROJECTS_ULTRA_KILL_LIST_SEED: readonly UltraKillListEntry[] = [
  {
    item: "Abnahmen duplicate page file",
    pfad: "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx",
    typ: "orphan_route_file",
    problem: "Kein gültiger Next.js page segment name.",
    warum_fuer_done_claim_gefaehrlich: "Erzeugt Schein von zweiter Implementierung; verwässert Integritätsnarrativ.",
    klassifikation: "delete_candidate",
    empfohlene_entscheidung: "Löschen oder mergen nach Diff (Implementierung außerhalb Audit).",
  },
  {
    item: "Abnahmen nur Coming-Soon",
    pfad: "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
    typ: "placeholder_surface",
    problem: "Keine Fachfunktion, nur Platzhalter.",
    warum_fuer_done_claim_gefaehrlich: "Navigation suggeriert fertigen Workspace-Teil.",
    klassifikation: "exclude_from_done_claim",
    empfohlene_entscheidung: "repair_before_close: fachlich implementieren oder aus Navigation bis Release entfernen.",
  },
  {
    item: "Finance Partners minimal page",
    pfad: "src/app/(main)/dashboard/finance/partners/page.tsx",
    typ: "thin_hub",
    problem: "Nahezu nur beschreibender Text.",
    warum_fuer_done_claim_gefaehrlich: "Kann als vollwertiger Einstieg missverstanden werden.",
    klassifikation: "needs_decision",
    empfohlene_entscheidung: "IA: ausbauen, redirecten oder explizit als Stub labeln.",
  },
];

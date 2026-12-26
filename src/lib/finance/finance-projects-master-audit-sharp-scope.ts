/**
 * Sharp v2 Master Audit — typisierte Scope-/Evidence-Registry.
 * Quelle: `finance_projects_master_completion_audit_sharp_v2.json` (MSA-04).
 * Keine Laufzeitlogik.
 */

export type SharpTrafficLight = "gruen" | "gelb" | "rot" | "grau";

export type SharpKillListEinstufung =
  | "delete_candidate"
  | "merge_candidate"
  | "repair_before_close"
  | "keep_but_later"
  | "needs_decision";

export type SharpAuditModuleBucket =
  | "Finance Steering (A1-A12d inkl. Ops/Remote-Go-Live)"
  | "Finance Overview / IA / Handoffs"
  | "Receivables / Open Items / Dunning / Collections"
  | "Liabilities / AP / Vendor Payment Runs"
  | "Payments / Payment Confirmations / Geldbewegungen"
  | "Expense Receipts / Dokumentketten / Finance Documents"
  | "Project Finance"
  | "Project Hours Forecast / monetarisierte Stunden"
  | "Ist-Stunden / Abrechnung / Forecast-vs-Ist"
  | "Project Dashboards / Projektgrafiken / Projektdetailseiten"
  | "Reports / Exports / PDF / Viewer / Dokumentdarstellung"
  | "Notifications / Workflow / Assignment / Delivery / Diagnostics"
  | "Cross-module permissions / routing / visibility / deep links";

export type SharpAuditModuleRecord = {
  bucket: SharpAuditModuleBucket;
  /** Gesamt-Ampel laut Sharp-Regeln (kein Grün ohne belastbare rechte_rls + keine schwere Go-Live-Lücke) */
  ampel: SharpTrafficLight;
  primaryEvidencePaths: readonly string[];
  /** Kurzbegründung Ampel */
  ampelBegruendung: string;
};

/** Modul-Landkarte mit Pflicht-Ampel (MSA-02 Detail in Markdown). */
export const FINANCE_PROJECTS_SHARP_AUDIT_MODULES: readonly SharpAuditModuleRecord[] = [
  {
    bucket: "Finance Steering (A1-A12d inkl. Ops/Remote-Go-Live)",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/steering/page.tsx",
      "src/lib/finance/finance-steering-single-view-snapshot.ts",
      "src/app/api/finance/steering/external-delivery/outbox/route.ts",
      "src/app/api/finance/steering/external-delivery/digest/route.ts",
      "src/app/(main)/dashboard/settings/finance/steering-ops/page.tsx",
      "src/lib/finance/__tests__/",
      "docs/finance/FINANCE_STEERING_GO_LIVE_REMOTE_ALIGNMENT.md",
    ],
    ampelBegruendung:
      "Repo: stark integriert + viele Tests; RLS nicht matrix-verifiziert; Go-Live Delivery remote/ops-offen → nicht grün.",
  },
  {
    bucket: "Finance Overview / IA / Handoffs",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/page.tsx",
      "src/app/(main)/dashboard/finance/FinanceSectionTree.tsx",
      "src/lib/finance/finance-core-nav.ts",
      "src/lib/routes.ts",
    ],
    ampelBegruendung: "IA-SoT und Tree nachweisbar; KPI-Einbettung ohne vollständige Per-Surface-Datenaudit → gelb.",
  },
  {
    bucket: "Receivables / Open Items / Dunning / Collections",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/open-items/page.tsx",
      "src/app/(main)/dashboard/finance/receivables-reporting/page.tsx",
      "src/app/(main)/dashboard/finance/finance-core-dunning/page.tsx",
      "src/lib/finance/__tests__/open-items-farw3-aggregates.test.ts",
    ],
    ampelBegruendung: "Breite UI + Lib-Tests; Collections-Tiefe/RLS nicht geschlossen → gelb.",
  },
  {
    bucket: "Liabilities / AP / Vendor Payment Runs",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/finance-core-accounts-payable/page.tsx",
      "src/app/(main)/dashboard/finance/ap-liabilities-steering/page.tsx",
      "src/app/(main)/dashboard/finance/finance-core-vendor-payment-runs/page.tsx",
    ],
    ampelBegruendung: "Routen + Services + Tests stichprobenartig; kein RLS-Gesamtnachweis → gelb.",
  },
  {
    bucket: "Payments / Payment Confirmations / Geldbewegungen",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/payments/page.tsx",
      "src/app/(main)/dashboard/finance/finance-core-payment-confirmations/page.tsx",
      "src/app/(main)/dashboard/finance/employee-payment-runs/page.tsx",
    ],
    ampelBegruendung: "Operative Fläche groß; Go-Live/RLS wie oben → gelb.",
  },
  {
    bucket: "Expense Receipts / Dokumentketten / Finance Documents",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/finance-core-expense-receipts/page.tsx",
      "src/app/(main)/dashboard/finance/documents/page.tsx",
      "src/app/(main)/dashboard/finance/document-registry/page.tsx",
    ],
    ampelBegruendung: "Viele Surfaces; Viewer/Ketten nicht flächendeckend auditiert → gelb.",
  },
  {
    bucket: "Project Finance",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/page.tsx",
      "src/lib/projects/project-finance-read-model.ts",
      "src/lib/projects/__tests__/project-finance-read-model.test.ts",
    ],
    ampelBegruendung: "Read-Model + UI + Tests; EUR-Fallback ohne Rechnungen + RLS offen → gelb.",
  },
  {
    bucket: "Project Hours Forecast / monetarisierte Stunden",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx",
      "src/lib/projects/project-hours-forecast-commercials-read-model.ts",
      "src/lib/projects/__tests__/project-cost-forecast-hours-based-forecast-calculation.test.ts",
    ],
    ampelBegruendung: "Kanonische Loader + Regionalformat; Szenario-/Tenant-Kanten nicht vollständig im Audit geschlossen → gelb.",
  },
  {
    bucket: "Ist-Stunden / Abrechnung / Forecast-vs-Ist",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectBudgetVsActualCard.tsx",
      "src/app/(main)/dashboard/projects/[projectId]/plan/forecast/page.tsx",
    ],
    ampelBegruendung: "Mehrere Karten/Seiten; keine eine zusammengeführte KPI-Wahrheit dokumentiert — bewusst parallel → Integrationshärte gelb.",
  },
  {
    bucket: "Project Dashboards / Projektgrafiken / Projektdetailseiten",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/projects/[projectId]/page.tsx",
      "src/app/(main)/dashboard/projects/ProjectsHubClient.tsx",
    ],
    ampelBegruendung: "Workspace breit; Testdichte << Finance-Steering → gelb.",
  },
  {
    bucket: "Reports / Exports / PDF / Viewer / Dokumentdarstellung",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts",
      "src/app/(main)/dashboard/projects/reports/",
      "src/app/(main)/dashboard/projects/[projectId]/export.csv/route.ts",
    ],
    ampelBegruendung: "Exporte vorhanden; Reports ohne gleichwertige Test/Smoke-Dichte; produktive Viewer-Kette nicht geschlossen → gelb.",
  },
  {
    bucket: "Notifications / Workflow / Assignment / Delivery / Diagnostics",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/lib/finance/finance-steering-notification-model.ts",
      "src/lib/finance/finance-steering-a12d-release-readiness.ts",
      "src/lib/finance/finance-steering-a11a-external-delivery.ts",
    ],
    ampelBegruendung: "Code + Tests stark; Betrieb/Cron/Remote = kritische Lücke → gelb (Push grau separat in Matrix).",
  },
  {
    bucket: "Cross-module permissions / routing / visibility / deep links",
    ampel: "gelb",
    primaryEvidencePaths: [
      "src/lib/permissions/requirePermission.ts",
      "src/lib/routes.ts",
      "database/migrations/",
    ],
    ampelBegruendung: "Server-Gates sichtbar; RLS-Gesamtmatrix fehlt → gelb.",
  },
] as const;

export type SharpKillListItem = {
  item: string;
  pfad: string;
  typ: string;
  problem: string;
  warum_problematisch: string;
  einstufung: SharpKillListEinstufung;
  empfohlene_folgeaktion: string;
};

/** Kuratierte Kill-List (vollständige Begründung: MSA-03). */
export const FINANCE_PROJECTS_SHARP_KILL_LIST_SEED: readonly SharpKillListItem[] = [
  {
    item: "Duplikat-Page-Datei Abnahmen",
    pfad: "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page 2.tsx",
    typ: "route_file_duplicate",
    problem: "Dateiname `page 2.tsx` ist kein gültiger Next.js-App-Router-Entry.",
    warum_problematisch: "Verwirrung, Merge-Risiko, kein produktiver Routing-Wert; nahezu identischer Inhalt zu page.tsx.",
    einstufung: "delete_candidate",
    empfohlene_folgeaktion: "Inhalt diffen; bei Parität löschen oder in page.tsx konsolidieren (außerhalb Audit-Implementierung).",
  },
  {
    item: "Abnahmen-Oberfläche nur Platzhalter",
    pfad: "src/app/(main)/dashboard/projects/[projectId]/work/abnahmen/page.tsx",
    typ: "half_finished_ui",
    problem: "Zeigt ausschließlich `common.comingSoon` ohne Fachfunktion.",
    warum_problematisch: "Route ist aus Navigation erreichbar, liefert keine Ist-/Forecast-/Abrechnungslogik — trifft Kill-Regel halbfertige UI.",
    einstufung: "repair_before_close",
    empfohlene_folgeaktion: "Fachlich definieren: echte Datenquelle + Rechte oder Route aus Navigation bis zur Fertigstellung ausblenden.",
  },
  {
    item: "Push-Kanal Steering-Delivery",
    pfad: "src/lib/finance/ (A12c Push-Pfade, s. Doku FINANCE_STEERING_A12C_CHANNELS.md)",
    typ: "stubbed_channel",
    problem: "Kein produktiver Push-Provider laut Projektstand.",
    warum_problematisch: "Erwartungsmanagement: nicht als produktiver Abschluss verkaufen.",
    einstufung: "keep_but_later",
    empfohlene_folgeaktion: "In Release-Notes/Specs explizit grau halten bis Provider-Entscheid.",
  },
];

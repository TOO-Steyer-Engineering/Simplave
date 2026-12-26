/**
 * Post-Closure 03b — Schließung der in 03a benannten Restpunkte (Vendor-Pfad, PDF-Permission, Smoke).
 * Quelle: `finance_projects_postclosure_03b_reports_exports_remaining_gaps_closure.json`.
 */

export type RemainingGapsClosureResult =
  | "passed"
  | "partial"
  | "failed"
  | "not_executed_due_to_missing_runtime_precondition";

export type RemainingGapsClosureRegistryRow = {
  readonly gapId: string;
  readonly target: string;
  readonly executionMode: string;
  readonly result: RemainingGapsClosureResult;
  readonly fixApplied: string | null;
  readonly evidence: string;
  readonly limitation: string | null;
  readonly nextAction: string | null;
  /** Einordnung für Abschlussbericht (kein separates JSON-Schema). */
  readonly closureTierNote: string;
};

export const FINANCE_PROJECTS_REPORTS_EXPORTS_REMAINING_GAPS_CLOSURE_REGISTRY: readonly RemainingGapsClosureRegistryRow[] = [
  {
    gapId: "RPT-03B-01",
    target:
      "Harmonisierung Vendor-Run-Pfadbezeichnung: `/dashboard/finance/vendor-payment-runs/...` ↔ kanonisch `finance-core-vendor-payment-runs`",
    executionMode: "HTTP-308-Alias-Routen + `Routes.finance.vendorPaymentRunsAlias` / `vendorPaymentRunAlias`",
    result: "passed",
    fixApplied:
      "Neue App-Routen: `vendor-payment-runs/page.tsx`, `[runId]/page.tsx`, `[runId]/export.json|export.xml/route.ts` mit Redirect auf kanonische URLs",
    evidence:
      "src/app/(main)/dashboard/finance/vendor-payment-runs/**; src/lib/routes.ts (vendorPaymentRunsAlias, vendorPaymentRunAlias)",
    limitation: null,
    nextAction: null,
    closureTierNote: "Benennungs-Lücke aus 03a geschlossen (Alias aktiv).",
  },
  {
    gapId: "RPT-03B-02",
    target: "Invoice-PDF-Route: Permission-Parität zu CSV-Exporten (`requireAnyPermissionOr403` finance.read|write|manage)",
    executionMode: "Repo-Fix in export.pdf/route.ts + statischer Vitest-Nachweis",
    result: "passed",
    fixApplied: "Nach erfolgreicher Session-Prüfung: `requireAnyPermissionOr403` wie bei `invoices/export.csv/route.ts`",
    evidence: "src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts",
    limitation: null,
    nextAction: null,
    closureTierNote: "PDF-Permission-Parität hergestellt.",
  },
  {
    gapId: "RPT-03B-03",
    target: "Runtime- oder browser-naher Download-/HTTP-/Header-Smoke für reale Export-/Alias-Pfade",
    executionMode:
      "Vitest: direkter Aufruf der Alias-Route-Handler `GET` mit `Request`-URL; Prüfung Status 308 und `Location` auf finance-core-Pfad (ohne laufenden Next-Server)",
    result: "passed",
    fixApplied: "Neuer Test `finance-projects-reports-exports-remaining-gaps-closure.test.ts`",
    evidence: "src/lib/finance/__tests__/finance-projects-reports-exports-remaining-gaps-closure.test.ts",
    limitation:
      "Vollständiger Browser-Download mit Session-Cookie gegen laufende `next start`-Instanz in dieser Agentenlaufumgebung nicht ausgeführt (kein gebundener Port / keine garantierte Auth-Session).",
    nextAction:
      "Optional: lokal oder in CI `SMOKE_BASE_URL` setzen und bestehende Smoke-Kette (`npm run smoke:export` o. ä.) um einen HEAD/GET auf Alias-URL erweitern.",
    closureTierNote: "Smoke-naher Header-/Redirect-Nachweis erbracht; Live-Tenant-Download weiterhin umgebungsabhängig.",
  },
] as const;

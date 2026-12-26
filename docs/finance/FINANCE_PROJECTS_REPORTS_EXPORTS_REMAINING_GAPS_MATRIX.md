# Finance + Projects — Post-Closure 03b — Remaining Gaps Matrix

Spalten gemäß `finance_projects_postclosure_03b_reports_exports_remaining_gaps_closure.json` (`required_matrix_columns`).

| gap_id | target | execution_mode | result | fix_applied | evidence | limitation | next_action | notes |
|--------|--------|----------------|--------|-------------|----------|------------|-------------|-------|
| RPT-03B-01 | Vendor-Run-Pfadbezeichnung: dokumentierter Pfad `vendor-payment-runs` vs. kanonisch `finance-core-vendor-payment-runs` | HTTP-308-Alias (`page` + `route.ts`), `Routes.finance.vendorPaymentRunsAlias` / `vendorPaymentRunAlias` | passed | Alias-Hub, Alias-Detail, `export.json`/`export.xml` leiten auf kanonische URLs um | `src/app/(main)/dashboard/finance/vendor-payment-runs/**`, `src/lib/routes.ts` | — | — | Listen- und Detail-`redirect()`; Export-Routen `NextResponse.redirect(..., 308)` |
| RPT-03B-02 | Invoice-PDF-Route: Permission-Parität zu CSV-Exporten | Repo: `requireAnyPermissionOr403` nach `getUser`; Vitest-String-Nachweis | passed | Gleiche Permission-Keys wie `invoices/export.csv/route.ts` | `src/app/(main)/dashboard/finance/invoices/[invoiceId]/export.pdf/route.ts` | — | — | Endentscheidung: explizites Gate, keine Ausnahme-Dokumentation ohne Code |
| RPT-03B-03 | Runtime-/browser-naher Download-/Header-Smoke | Vitest: direkter `GET`-Aufruf der Alias-Route-Handler; Prüfung 308 + `Location` | passed | Neuer Test `finance-projects-reports-exports-remaining-gaps-closure.test.ts` | dieselbe Datei | Vollständiger authentifizierter Download gegen laufende App in dieser Laufumgebung nicht ausgeführt | Optional CI: `SMOKE_BASE_URL` + Cookie- oder Playwright-Smoke ergänzen | Erfüllt JSON-Vorgabe „soweit die Umgebung das zulässt“ mit Handler-/Header-Nachweis |

# Finance + Projects — Modul-Ampel-Matrix (Sharp v2)

**Quelle:** `finance_projects_master_completion_audit_sharp_v2.json` (MSA-02)  
**Ampel-Regeln (Auszug):** **Grün** nur bei belastbar positivem **fachlich + ui_route + datenquelle + rechte_rls** und ohne schwere Integrations-/Go-Live-Lücke. **Kein** Modul erfüllt das vollständig (RLS-Matrix fehlt; Go-Live Delivery offen) → Spalte **ampel** durchgängig **gelb** oder **grau** (Push).

**Legende Spalten:** grün / gelb / rot / grau (pro Dimension).

| modul | fachlich | ui_route | datenquelle | grafik_kpi | rechte_rls | schnittstellen | tests_smoke | go_live | ampel | begruendung | evidence |
|-------|----------|----------|-------------|------------|------------|----------------|-------------|---------|-------|-------------|----------|
| Finance Steering A1–A12d + Ops | grün | grün | grün | grün | **gelb** | **gelb** | grün | **gelb** | **gelb** | Stärkster Block; **RLS nicht matrix-verifiziert**; **Cron/Mail remote offen** → nicht grün. | `steering/page.tsx`, `finance-steering-*.ts`, `__tests__/` (85), `external-delivery/outbox|digest/route.ts`, `steering-ops/page.tsx`, `FINANCE_STEERING_GO_LIVE_*.md` |
| Finance Overview / IA | grün | grün | grün | gelb | **gelb** | gelb | gelb | gelb | **gelb** | Tree/Nav-SoT stark; eingebettete KPIs nicht flächendeckend auf Datenquelle geprüft. | `finance/page.tsx`, `FinanceSectionTree.tsx`, `finance-core-nav.ts` |
| Receivables / Open Items / Dunning | grün | grün | grün | gelb | **gelb** | gelb | grün | gelb | **gelb** | Lib-Tests vorhanden; Collections-Tiefe/Charts nicht geschlossen. | `open-items/page.tsx`, `receivables-reporting/page.tsx`, `finance-core-dunning/page.tsx` |
| Liabilities / AP / Vendor Runs | grün | grün | grün | gelb | **gelb** | grün | grün | gelb | **gelb** | Export-`route.ts` vorhanden; RLS-Gesamtnachweis fehlt. | `finance-core-accounts-payable/`, `ap-liabilities-steering/`, `finance-core-vendor-payment-runs/` |
| Payments / Confirmations / FEPR | grün | grün | grün | gelb | **gelb** | grün | grün | gelb | **gelb** | Wie AP; operative Breite groß. | `payments/page.tsx`, `finance-core-payment-confirmations/`, `employee-payment-runs/` |
| Expense / Documents / Registry | grün | grün | grün | gelb | **gelb** | gelb | gelb | gelb | **gelb** | Viewer/Ketten heterogen. | `finance-core-expense-receipts/`, `documents/`, `document-registry/` |
| Project Finance | grün | grün | grün | gelb | **gelb** | grün | grün | gelb | **gelb** | Read-Model + Tests; EUR-Fallback ohne Rechnungen (Anzeige). | `commercials/page.tsx`, `project-finance-read-model.ts` |
| Projekt-Stunden-Forecast / monetär | grün | grün | grün | grün | **gelb** | grün | grün | gelb | **gelb** | Sichtbar auf Commercials + Regionalformat; Tenant/Szenario-Kanten nicht voll auditiert. | `ProjectHoursForecastCommercialsCard.tsx`, `project-hours-forecast-commercials-read-model.ts` |
| Ist / Abrechnung / Forecast-vs-Ist | gelb | grün | gelb | gelb | **gelb** | gelb | gelb | gelb | **gelb** | **Parallele** UI-Bausteine (`ProjectBudgetVsActualCard`, Forecast) ohne eine zusammengeführte Wahrheit — fachlich **Absicht laut v1-Audit**, aber Integrationshärte **gelb**. | `ProjectBudgetVsActualCard.tsx`, `plan/forecast/page.tsx` |
| Projekt-Dashboards / Detail | grün | grün | grün | gelb | **gelb** | gelb | **gelb** | gelb | **gelb** | Workspace breit; Testdichte niedriger als Finance-Lib. | `[projectId]/page.tsx`, `ProjectsHubClient.tsx` |
| Reports / Exports / PDF / Viewer | grün | grün | grün | gelb | **gelb** | grün | **gelb** | gelb | **gelb** | 16× Finance-`route.ts` + Projekt-CSV; **kein** Smoke-Nachweis je Route. | `invoices/.../export.pdf/route.ts`, `projects/reports/`, `projects/.../export.csv/route.ts` |
| Notifications / Workflow / Delivery / Diagnostics | grün | grün | grün | grün | **gelb** | **gelb** | grün | **gelb** | **gelb** | Code+Tests stark; **Betrieb** und **Push grau** separat. | `finance-steering-notification-*.ts`, `a12d-release-readiness.ts`, `a11a-external-delivery.ts` |
| **Push (Teil Delivery)** | grau | grau | grau | grau | grau | grau | grau | grau | **grau** | Bewusst stub/später — blockiert Gesamtabschluss **nicht**, wenn ausgeschlossen. | A12c-Doku, Outbox-Stub-Semantik |
| Cross-module permissions / Deep links | grün | grün | — | — | **gelb** | grün | gelb | gelb | **gelb** | `requireProjectsRead`/`requirePermission` sichtbar; **RLS** ohne Matrix. | `requirePermission.ts`, `routes.ts`, `supabase/migrations/` |

**Zusammenfassung Ampel-Spalte:** **0× grün**, **12× gelb**, **1× grau** (Push-Zeile). Grund: **rechte_rls** durchgängig nicht belastbar positiv im Sinne der JSON-Strenge; **go_live** für Delivery nicht geschlossen.

**Registry:** `src/lib/finance/finance-projects-master-audit-sharp-scope.ts` (`FINANCE_PROJECTS_SHARP_AUDIT_MODULES`).

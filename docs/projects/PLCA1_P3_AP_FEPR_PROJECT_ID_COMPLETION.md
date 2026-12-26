# PLCA1 P3 — AP/FEPR `project_id` Completion

Status: umgesetzt (operative Vervollständigung gemäß Spezifikation `PLCA1-P3-AP-FEPR-PROJECT-ID-COMPLETION`).

## Scope

- Kanonische, optionale `project_id` auf `public.finance_accounts_payable` und `public.employee_payment_run_items` (Referenz `public.projects`, gleicher Tenant).
- Writes, Reads, Exporte und UI folgen demselben Vertrag: nur explizit gesetzte IDs, keine heuristische Ableitung.

## Betroffene Pfade (Repo)

| Bereich | Pfade / Module |
|--------|-----------------|
| DB | `supabase/migrations/20260430160000_fpcf1_finance_project_allocation_ap_fepr.sql`, `20260501130000_plca1_p3_fepr_items_restore_project_tenant_trigger.sql` |
| AP — Create | `src/app/(main)/dashboard/finance/finance-core-accounts-payable/new/actions.ts`, `new/page.tsx` |
| AP — Update | `src/app/(main)/dashboard/finance/finance-core-accounts-payable/[id]/actions.ts`, `[id]/page.tsx` |
| AP — Liste / Export | `page.tsx`, `export.csv/route.ts`, `src/lib/finance/accounts-payable-service.ts` |
| FEPR — Items | `src/app/(main)/dashboard/finance/employee-payment-runs/actions.ts`, `[runId]/page.tsx` |
| FEPR — Read / Export-Vorschau | `src/lib/finance/employee-payment-run-read-model.ts`, `employee-payment-run-fepr5-readiness.ts` |
| BvA (Projektfilter) | `src/lib/finance/budget-vs-actual-service.ts` (AP- und FEPR-Actuals mit `.eq("project_id", …)` wenn Projekt gewählt) |

## Datenvertrag

- `project_id`: `uuid \| null`. `null` = nicht projektallokiert; in aggregierten Ansichten mit Projektfilter werden solche Zeilen für AP/FEPR-Actuals nicht mitgezählt.
- Validierung: bei gesetztem Wert muss `projects.id` existieren und `tenant_id` der Zeile entsprechen (App: `resolveOptionalProjectIdForTenant`; DB: Trigger auf AP und FEPR-Items).
- FEPR: `void` setzt nur `line_status`, nicht `project_id` (kein stiller Verlust der Allokation).

## Non-Goals (P3)

- Payroll, stundenbasiertes Forecast-Redesign, Reporting-Ausbau außerhalb der obigen Pfade.
- Heuristische Befüllung aus Text, Lieferant, Kostenstelle o. Ä.

## Übergabe P4

- P4 kann auf dieselbe kanonische `project_id`-Spalte und dieselben Finance-UI-Pfade aufsetzen; keine zweite Projektsemantik einführen.

## Nachtrag (P4 / OP-01)

- In `20260430160000_fpcf1_*` ist das DDL zu `employee_payment_run_items` in einen `to_regclass`-Guard gelegt, damit frische Migrationen nicht scheitern, wenn FEPR2 die Tabelle erst später anlegt. Details: `docs/projects/PLCA1_P4_HOURS_FORECAST_LAYER_AND_OPEN_POINTS_CLOSEOUT.md`.

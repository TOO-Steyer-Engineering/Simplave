# PLCA1 P4 — Stundenbasierte Forecast-Schicht & Abschluss offener Punkte

Status: umgesetzt (Spezifikation `PLCA1-P4-HOURS-FORECAST-LAYER-AND-OPEN-POINT-CLOSEOUT`).

## Datenvertrag Stundenauflösung

Reihenfolge je `planning_entries`-Zeile (Projekt-Scope wie bisher über `project_id`):

1. `planned_hours` auf der Zeile (endlicher Wert ≥ 0)
2. sonst `default_hours` des Planungstyps (`tenant_planning_type_settings` für SYSTEM, `tenant_custom_planning_types` für CUSTOM)
3. sonst **uncovered** — keine impliziten Stunden, kein Kalendertag → Stunden

Implementierung: `src/lib/planning/planning-hours-resolution.ts` (`resolvePlanningHoursForForecast`).

## Alt vs. Neu (Forecast)

| Schicht | ID / Ort | Mengenlogik |
|--------|-----------|-------------|
| Tag / Tagessatz (unverändert) | PCAF2 — `project-cost-forecast-assignment-based-forecast-calculation.ts` | 1 Kalenderzelle = Menge 1 × aufgelöster Tagessatz |
| Stunden (neu) | PCAF_HOURS_P4 — `project-cost-forecast-hours-based-forecast-calculation.ts` | Summe aufgelöster Stunden je Zuweisung; uncovered = 0 h |

UI-Trennung: `commercials/budget-forecast/page.tsx` — eigener Abschnitt (emerald) vor dem PCAF2-Abschnitt.

## Read-Model

- `loadProjectCostForecastInputContext` lädt `planned_hours`, Typ-Defaults und setzt pro Zeile `hours_resolution` sowie `planning_hours_forecast_summary`.
- Kanonische Projekt-ID: weiterhin `planning_entries.project_id` (gleiche Spalte wie Finance-Projektbezug).

## OP-01 Migration fpcf1 / fepr2

- `20260430160000_fpcf1_finance_project_allocation_ap_fepr.sql`: DDL zu `employee_payment_run_items` nur innerhalb von `to_regclass('public.employee_payment_run_items')`, damit frische DBs nicht scheitern, wenn FEPR2 später läuft.
- `20260501130000_plca1_p3_fepr_items_restore_project_tenant_trigger.sql`: bleibt kanonische Nachzieh-/Wiederherstellungsmigration inkl. `project_id` + Trigger-Logik nach FEPR2.

Dokumentiert auch in `docs/projects/PLCA1_P3_AP_FEPR_PROJECT_ID_COMPLETION.md` (Kontext P3/P4).

## OP-02 FEPR-Listen-Transparenz

- `src/lib/finance/employee-payment-run-list-project-transparency.ts` + Spalte in `employee-payment-runs/page.tsx`.
- Keine Run-Level-`project_id`; nur Aussagen über enthaltene Positionszeilen (inkl. gemischt / keine / alle mit Projekt).

## Tests

- `planning-hours-resolution`, `project-cost-forecast-hours-based-forecast-calculation`, `plca1-p4-migration-guard`, `employee-payment-run-list-project-transparency`, angepasste PCAF2-/Mapping-/Driver-Fixtures.

## Non-Goals (P4)

Payroll, heuristische Stunden aus Tagen, Mehrfachbuchungsmodell pro Tag, vollständiger Reporting-Ausbau außerhalb Forecast-Block.

## Übergabe P5

Aufbauend auf PCAF_HOURS_P4 + unverändertem PCAF2; keine zweite Projektsemantik; Stunden-Monetarisierung nur mit expliziter Stunden-/Tarifbasis (nicht in P4 geliefert).

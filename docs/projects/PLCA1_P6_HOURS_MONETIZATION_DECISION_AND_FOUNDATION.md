# PLCA1 P6 — Stunden-Monetarisierungsentscheidung und Umsetzungsfoundation

Status: umgesetzt (Spezifikation `PLCA1-P6-HOURS-MONETIZATION-DECISION-AND-FOUNDATION`).

## Produktentscheidung (kanonische Satzbasis)

- **Quelle:** Spalte `rate_per_hour_minor` (nullable) auf `project_cost_forecast_assignment_rate_mappings` (PCAR1), Migration `20260405140000_plca1_p6_pcar1_rate_per_hour_minor.sql`.
- **Priorität:** 1) `mapping_scope = system_planning_type` mit gesetztem `rate_per_hour_minor`, 2) `project_default` mit gesetztem `rate_per_hour_minor`, sonst **monetary_uncovered**.
- **Ausgeschlossen:** `rate_per_day_minor`, FPBF-Blend und jede stillschweigende „Stunden × Tagessatz“-Heuristik für diesen Layer.

## Auflösungslogik (Read-Model)

- Pro Planungszeile: `hours_resolution` (P4) unverändert; zusätzlich `hours_monetary_resolution` (`skipped_hours_uncovered` | `monetary_resolved` | `monetary_uncovered`).
- Mengenbasis für Geld ausschließlich **aufgelöste** Stunden aus P4 (`planned_hours` → Typ-`default_hours` → uncovered ohne Monetarisierung).
- Projektbezug: weiterhin `planning_entries.project_id` und gleiche PCAR1-Projektzeilen wie PCAF2.

## Rechenschicht

- **ID:** `PCAF_HOURS_P6` — Implementierung `buildHoursMonetaryForecastCalculation` / `project-cost-forecast-hours-monetary-calculation.ts`.
- Getrennt von **PCAF_HOURS_P4** (nur Stunden) und **PCAF2** (Tagessatz pro Kalenderzelle). Keine Payroll-Anbindung.

## UI-Abgrenzung

- **Budget / Forecast:** Abschnitt P6 nach P4, Tabelle Forecast-Input mit Spalten Monetärstatus und P6-Zellenbetrag; Seitenüberblick mit P6-Badge im Summary.
- **Commercials:** Stundenkarte zeigt bei gültigem Snapshot P6-KPIs; gleicher Snapshot wie Finance-nahe Übersicht.
- **Project finance (read-only):** Block mit derselben P6-Summe (Primärwährung wie Rechnungskontext).

## Tests

- `project-cost-forecast-hours-monetary-resolution.test.ts` — keine Nutzung von `rate_per_day_minor` für Stunden-Geld; Priorität; monetary_uncovered; Trennung hours vs. monetary uncovered.
- `project-cost-forecast-hours-monetary-calculation.test.ts` — Aggregation.
- Bestehende PCAF2-/PCAR1-Tests unverändert in ihrer Aussage (Tagessatz-Pfad).

## Checks

Nach Änderungen: `npm run lint`, gezielte Vitest-Tests, `npx tsc --noEmit`, `npm run build`.

## Offene Punkte (nicht P6)

- Produkt-UI zum Pflegen von `rate_per_hour_minor` (derzeit DB-/Admin-Pfad; außerhalb dieses Blocks falls nicht vorhanden).
- Erweiterte Mehrwährungs-Darstellung für P6 über die Primärwährung hinaus.

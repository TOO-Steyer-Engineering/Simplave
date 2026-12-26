# PLCA1 P5 — Projects-UI / Reporting für stundenbasierten Forecast

Status: umgesetzt (Spezifikation `PLCA1-P5-PROJECTS-HOURS-REPORTING-AND-OPEN-POINTS`).

## Scope

- Projektbezogene Sichtbarkeit von **PCAF_HOURS_P4** (Stunden-Forecast, Coverage, Uncovered) auf der Commercials-Übersicht und konsistente Abgrenzung zur **PCAF2**-Tagessatz-Schicht auf Budget/Forecast.
- **Keine** Payroll-Integration, keine heuristische Stundenableitung aus Kalendertagen, keine Stunden-Monetarisierung (keine implizite „Stunden × Tagessatz“).

## Datenvertrag

- Kanonische Berechnung und Zusammenfassung wie auf der Budget/Forecast-Seite: `loadProjectCostForecastInputContext` → `planning_hours_forecast_summary` und Zuweisungszeilen mit `hours_resolution`.
- Projektbezug ausschließlich über bestehende **`planning_entries.project_id`**-Pfade (kein paralleler Projektvertrag).
- Read-Model für die Karte: `loadProjectHoursForecastCommercialsSnapshot` (`src/lib/projects/project-hours-forecast-commercials-read-model.ts`); Zeitraum `defaultInputDateRange()` (wie Budget/Forecast ohne URL-Parameter).
- Abgleich Zeilen ↔ Summary: `planningHoursForecastSummaryMatchesPcafHoursP4` (`src/lib/projects/project-pcaf-hours-p4-reporting-contract.ts`). Bei Verstoß wird `load_error: "PCAF_HOURS_P4_SUMMARY_MISMATCH"` gesetzt; die UI zeigt einen lokalisierten Hinweis (`hoursForecastCardSummaryMismatch`).

## Alt vs. Neu (UI)

| Schicht | Bedeutung |
|--------|------------|
| **PCAF_HOURS_P4** | Summe aufgelöster Planungsstunden je Zuweisungszelle; uncovered = 0 h, sichtbar gezählt. |
| **PCAF2** | 1 Kalenderzelle × Tagessatz — getrennte Mengenlogik, nicht als Stundensumme lesen. |

Auf **Commercials**: `ProjectHoursForecastCommercialsCard` (vor Plan-Budget). Auf **Budget/Forecast**: bestehender Stunden-Block + Badge `summarySequenceHoursP4Badge` und Hinweis `hoursMonetizationBoundaryNote`.

## Coverage / Uncovered

- Aggregierte KPIs: `total_resolved_hours`, `uncovered_cell_count`, `total_assignment_cells`, Aufschlüsselung planned vs. Typ-Default.
- Warnhinweis bei `uncovered_cell_count > 0`; keine Auffüllung aus anderen Feldern oder Tageswerten.

## i18n (OP-03)

- Neue P5-Strings unter `projectCommercials.hoursForecastCard*` (inkl. `hoursForecastCardSummaryMismatch` bei Vertragsabweichung) und Ergänzungen unter `projectCostForecast` (Badge, Monetarisierungsgrenze, P4-Stundenblock) für **de, en, es, fr, it, nl, pl, ru** — keine provisorischen englischen Reste in diesen Bereichen.
- Wo die Commercials-Oberfläche `projectFinanceTracking` nutzt, sind die zugehörigen Strings in **ru** (und den anderen genannten Sprachen) lokalisiert, damit keine Mischsprache entsteht.

## Monetarisierungsgrenze (OP-04)

- P5 liefert nur Mengen- und Coverage-Reporting; **keine** automatische monetäre Bewertung der aufgelösten Stunden. Explizite Copy in Karte und auf Budget/Forecast; spätere Produktentscheidung für echte Stunden-Monetarisierung bleibt offen.

## Tests

- `src/lib/projects/__tests__/project-pcaf-hours-p4-reporting-contract.test.ts` — Vertragsabgleich Summary ↔ Zuweisungen.
- Weitere bestehende PCAF-/Forecast-Tests bleiben maßgeblich für PCAF2 vs. P4-Trennung.

## Checks

Nach Änderungen: `npm run lint`, gezielte Vitest-Suite bzw. Projekt-Tests, `tsc --noEmit`, `npm run build` (laut Repo-Standard).

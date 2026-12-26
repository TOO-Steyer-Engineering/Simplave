# PLCA1 P7B — Mehrwährungs-Konzept und UI für monetäre Stundenwerte (P6)

## Währungsvertrag (Quelle der Wahrheit)

- **Kanonische Satzbasis (unverändert):** `project_cost_forecast_assignment_rate_mappings.rate_per_hour_minor` — Betrag immer in der **jeweiligen Zeilenwährung** `currency_code`.
- **Primär-Anzeige-/Vergleichswährung für die P6-Summenzeile:** wie bisher die **erste Rechnungswährung** des Projekt-Finance-Kontexts, sonst `EUR` (gleicher Wert wie `primary_currency_code` im P6-Ergebnis).
- **Wechselkurs / Umrechnung:** aktuell **keine konfigurierte Quelle** — `exchange_basis.source = "none_configured"`, `conversion_available = false`. Es gibt **keine stille** Umrechnung in die Primärwährung.

## Read-Model (PCAF_HOURS_P6)

`buildHoursMonetaryForecastCalculation` liefert neben den bestehenden P6-Zählern und `total_monetized_minor` ein Objekt **`currency_contract`**:

- `hourly_rate_minor_basis`: fest `"pcar1_row_currency_code"`
- `primary_display_currency_code`: explizite Benennung der Währung der Summenzeile
- `exchange_basis`: `{ source: "none_configured", conversion_available: false }`

Die **numerische P6-Logik** (Summe nur über `monetary_resolved` in der Primärwährung, `wrong_currency`-Zellen ausgeschlossen) ist **unverändert** zu P6.

## UI

- **Budget / Forecast:** Block unter der P6-Gesamtsumme mit Vertragsstichpunkten und Hinweis, wenn `wrong_currency_cell_count > 0`.
- **Commercials — Stundenkarte:** Kurzzeile zu Multi-Currency / fehlendem FX.
- **Commercials — Finance-Übersicht:** Zeile `hoursMonetaryCurrencyContractLine`.

## Grenzen & offene Folgepunkte

- Sobald eine **explizite** Wechselkursquelle (Datum, Stichtag, Tenant-Policy) produktiv wird, muss `exchange_basis` und ggf. zusätzliche Felder erweitert werden — weiterhin **ohne** stille Heuristik.
- Darstellung **pro Fremdwährung mit Betrag** auf Zellbasis erfordert eine Erweiterung der P6-Auflösung (heute: `wrong_currency` ohne `cell_minor`); das wäre ein eigener Schritt jenseits dieses reinen Vertrags-/UI-Blocks.

## Technische Anker

- `src/lib/projects/project-cost-forecast-hours-monetary-calculation.ts`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectHoursForecastCommercialsCard.tsx`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/ProjectFinanceTrackingOverview.tsx`

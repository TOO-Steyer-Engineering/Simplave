# PLCA1 P7A — Produktive Pflegeoberfläche für `rate_per_hour_minor`

## UI-Ort

- **Budget / Forecast (Commercials):** `/dashboard/projects/[projectId]/commercials/budget-forecast`
- Abschnitt **Assignment–rate mapping foundation (PCAR1)** enthält nach den Read-only-Erklärungen den Block **Stundensätze (PCAR1 — rate_per_hour_minor)**.

## Rollen

- Schreibzugriff ist an dieselbe Privilegienlogik geknüpft wie die RLS auf `project_cost_forecast_assignment_rate_mappings`:
  - `projects.manage` **oder**
  - `has_tenant_role(['admin','IT/Admin'])`
- Ohne diese Rechte: tabellarische **Anzeige** der Stundensätze, keine Speicher-Actions.

## Datenvertrag

- **Kanonische Quelle:** `project_cost_forecast_assignment_rate_mappings.rate_per_hour_minor` (nullable `bigint` Minor-Einheiten in **der jeweiligen Zeilenwährung** `currency_code`).
- **Server-Update:** Es wird **ausschließlich** `rate_per_hour_minor` gesetzt — kein stiller Overwrite von `rate_per_day_minor`, `currency_code` oder anderen Spalten.
- **Leeres Eingabefeld:** wird als `NULL` gespeichert → P6 (`PCAF_HOURS_P6`) wertet die Zeile wie bisher als ohne Stundensatz (`monetary_uncovered`).

## Validierung

- Serverseitig: nullable, `>= 0`, Dezimalstellen gemäß ISO-Minor-Exponent (u. a. **2** für EUR, **0** für JPY), harte Obergrenze `PCAR1_RATE_PER_HOUR_MINOR_MAX`.
- Fehler und Erfolg über Query-Parameter (`pcar1HourlyErr*`, `pcar1HourlyOk=saved`), analog anderen Modulen (z. B. HR `ok=saved`).

## Non-Goals (P7A)

- Kein Payroll, keine heuristische Satzableitung, keine zweite parallele Satzquelle.
- Kein Mehrwährungs-Ausbau über die bestehende Primärwährung für P6-Summen hinaus — siehe **P7B**.

## Technische Anker im Repo

- Validierung: `src/lib/projects/pcar1-rate-per-hour-validation.ts`
- Berechtigung: `src/lib/projects/pcar1-rate-per-hour-permissions.ts`
- DB-Update: `src/lib/projects/pcar1-rate-per-hour-maintenance.ts`
- Server Action: `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/pcar1-hourly-rate-actions.ts`
- Client-UI: `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/Pcar1HourlyRatesEditor.tsx`

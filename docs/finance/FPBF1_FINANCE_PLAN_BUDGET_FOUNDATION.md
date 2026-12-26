# FPBF1 — Finance Plan / Budget Foundation (Implementierung)

Dieses Dokument erfüllt die **mandatory summary points** aus dem FPBF1-Implementierungs-JSON und knüpft an **FPBF0** (`FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md`) an.

## 1. Repo-Ist vor FPBF1

- Keine kanonische monetäre Plan-/Budget-Tabelle im Kern-Finance; `projects.budget_hours` ist **Stunden**, nicht monetär.
- Rechtsträger: `public.hr_core_legal_entities`; Projekte: `public.projects`; Zahlungs-/Rechnungswahrheit über bestehende Finance-Tabellen (z. B. FPWP1) — **nicht** als Planwerte missbraucht.

## 2. Gewähltes kanonisches Modell (FPBF0 Option A)

- **Eine** Tabelle `public.finance_plan_budget_lines` mit **einem** monetären Betrag (`plan_amount_minor`) pro Zeile.
- **Dimensionen:** Kalendermonat (`period_start` = erster Tag des Monats), `legal_entity_id` (Pflicht), `project_id` (optional, NULL = nicht projektgebunden), optional `cost_center_id` (struktureller Haken für spätere Kosten-/Forecast-Erweiterungen, **keine** Forecast-Logik in FPBF1).
- **Semantik:** Kanonische **Soll-/Plan-/Budget-Zeile** für spätere FBAS-Vergleiche; **kein** Budget-vs-Ist-Produkt in FPBF1. **Szenario-Minimal-Layer:** seit **FBSL1** verweist jede Zeile auf `finance_plan_budget_scenarios` (`scenario_id`); siehe `docs/finance/FBSL1_FINANCE_BUDGET_SCENARIO_LAYER.md`.
- **Vorzeichen:** `plan_amount_minor` darf negativ sein (Richtung für spätere Vergleiche dokumentiert; keine erzwungene Erlös-/Kosten-Spaltung in FPBF1).

## 3. Dimensionen in der Foundation

| Dimension | Speicherung |
|-----------|-------------|
| Mandant | `tenant_id` |
| Zeit | `period_start` (Kalendermonatsbeginn) |
| Gesellschaft / Rechtsträger | `legal_entity_id` → `hr_core_legal_entities` |
| Projekt | `project_id` → `projects` (nullable) |
| Kostenstelle (optional) | `cost_center_id` → `cost_centers` (nullable) |
| Betrag | `plan_amount_minor` + `currency_code` |

## 4. Seiten / Sichtbarkeit

- **Finance:** `/dashboard/finance/plan-budget` — Liste, Filter nach Projekt, Formular zum Anlegen (nur mit `finance.write` / `finance.manage`), Löschen ebenfalls nur mit Schreibrecht. Navigation: Eintrag unter Finanzen in `layout.tsx`.
- **Projects:** Auf **Commercials** des Projekts: read-only Karte **ProjectPlanBudgetFoundationCard** — Summe je Währung aus Finance, Link zur Finance-Seite mit `projectId`; **kein** zweites Write-UI.

## 5. Strukturelle Hooks (ehrlich „später“)

- `cost_center_id`: optional, dokumentiert als Anknüpfung für spätere Kosten-/Forecast-Integration — **ohne** implementierte Prognose oder Payroll-/Zahlungslauf-Semantik.

## 6. Bewusst zurückgestellt (FBAS1 und später)

- Budget-vs-Ist-UI, Szenarien, Versionierung, Freigaben, Massenimport, tiefe Varianzanalyse.
- Mitarbeiter-Zahlungsläufe / Payroll als Planquelle.

## 7. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Migrationen | `20260430130000_fpbf1_finance_plan_budget_lines.sql`, `20260430140000_fbsl1_finance_plan_budget_scenarios.sql` |
| Validierung | `src/lib/finance/plan-budget-lines-validation.ts` |
| Service / Aggregation | `src/lib/finance/plan-budget-lines-service.ts` |
| Server Actions | `src/app/(main)/dashboard/finance/plan-budget/actions.ts` |
| Route-Konstante | `Routes.finance.planBudget` in `src/lib/routes.ts` |

## 8. Tests & Qualität

- Vitest: `src/lib/finance/__tests__/plan-budget-lines-validation.test.ts`
- Pflicht: `npm run lint`, `npm run build`

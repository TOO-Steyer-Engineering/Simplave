# FBAS1 — Finance Budget vs. Actual (Foundation)

Erfüllt die **mandatory summary points** des FBAS1-Implementierungs-JSON und baut auf **FPBF1** und **FBAS0** auf.

## 1. Eingebundene Ist-Quellen (und warum)

| Quelle | Einbezug | Begründung |
|--------|-----------|------------|
| `public.finance_invoices` (`total_cents`, `issue_date`, `status`, `location_id`, `project_id`) | **Ja** | Kanonische Ausgangsrechnungen; Abgrenzung nach Ausstellungsmonat ist repo-nah und konsistent mit Steuerungs-/Open-Items-Logik. |
| `public.finance_payments` | **Nein** in FBAS1-Kern | Vergleich ist **nicht** „Cash-Zeitpunkt“, sondern Rechnungsumsatz-Monat; Zahlungs-Ist wäre andere Semantik (keine Vermischung ohne eigenes Alignment). |
| `public.finance_accounts_payable` / Lieferanten | **Nein** | FBAS0: AP-/Kosten-Ist nicht als ausreichend gereift für ersten Kern ohne Zusatzrisiko; explizit ausgeschlossen. |
| Payroll / Zahlungsläufe | **Nein** | Nicht vorgaukeln. |

## 2. Ausgeschlossene / zurückgestellte Ist-Quellen

- **AP-/Vendor-Kosten** als aggregierte „Actual“-Seite gegen Plan.
- **Erwartete Cashflows (FFEC)** — fachlich getrennt von Budget-vs-Ist (FBAS0).
- **Szenarien / Versionierung (Plan-Seite)** — **FBSL1** (minimale Header + `scenario_id`); keine Simulation/Approval.

## 3. Unterstützte Dimensionen (erster Kern)

- **Kalendermonat** (`issue_date` bzw. Plan-`period_start`).
- **Rechtsträger** über `locations.legal_entity_id` ↔ gewählte `hr_core_legal_entities`-Zeile (nur Rechnungen mit passendem `location_id`).
- **Projekt** optional (Filter auf `finance_invoices.project_id` und Planzeilen).

## 4. Finance-Anker

- Route: `/dashboard/finance/budget-vs-actual` (`Routes.finance.budgetVsActual`).
- Navigation: Eintrag unter Finanzen.
- **Projects Reports** `budget-vs-ist`: Platzhalter ersetzt durch Verweis auf Finance (kein zweites Analysesystem).

## 5. Projects (read-only)

- **Commercials:** Karte `ProjectBudgetVsActualCard` — Rollup Plan vs. Rechnungsumsatz für **aktuelles Kalendermonat** und **Projekt**; Link in Finance mit vorgefülltem Monat/Projekt.
- Keine Schreib- oder zweite Berechnungslogik in Projects.

## 6. Semantik

- **Plan:** Summe `finance_plan_budget_lines.plan_amount_minor` je Währung (Filter wie UI, **szenariobewusst** seit FBSL1 über `scenario_id`).
- **Ist:** Summe `total_cents` für Status `sent` / `paid` / `overdue`, `issue_date` im halb-offenen Monatsfenster `[period_start, period_end_exclusive)`, Zuordnung Rechtsträger nur über `location_id` → `locations`.
- **Varianz:** `actual − plan`; Prozent nur wenn Plan ≠ 0.

## 7. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Service | `src/lib/finance/budget-vs-actual-service.ts` |
| Finance-UI | `src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx` |
| Projects Reports | `src/app/(main)/dashboard/projects/reports/budget-vs-ist/page.tsx` |
| Projects Commercials | `ProjectBudgetVsActualCard.tsx` |

## 8. Tests & Build

- `src/lib/finance/__tests__/budget-vs-actual-service.test.ts`
- Pflicht: `npm run lint`, `npm run build`

## 9. Follow-up

- Szenario-/Versions-**Minimal**-Layer: **FBSL1** (`docs/finance/FBSL1_FINANCE_BUDGET_SCENARIO_LAYER.md`).
- **FBAX2** — Ausrichtung weiterer Ist-Quellen-Familien ohne Vermischung: `docs/finance/FBAX2_FINANCE_BUDGET_VS_ACTUAL_AND_PLAN_ACTUAL_SOURCE_EXPANSION_ALIGNMENT.md`.
- **FBCP1** — separater Cash-Payment-Actual-Modus (nur `finance_payments`, nicht mit Rechnungs-Ist gemischt): `docs/finance/FBCP1_FINANCE_BUDGET_VS_ACTUAL_CASH_PAYMENT_ACTUAL_MODE.md`.
- Optional später: Zahlungs-basierte Soll-Ist-Sicht, AP-Kosten, tiefere Kostenstellen — nur mit klarer Datenherkunft.

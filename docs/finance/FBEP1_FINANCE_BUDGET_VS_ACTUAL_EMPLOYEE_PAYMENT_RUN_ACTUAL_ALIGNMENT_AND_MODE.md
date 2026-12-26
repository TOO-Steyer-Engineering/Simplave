# FBEP1 — Finance Budget vs. Actual Employee Payment Run Actual Alignment and Mode

Umsetzung gemäß **FBEP1**-JSON: Ausrichtung und **begrenzter** separater **Employee-Payment-Run-Ist**-Modus für Budget vs. Actual und Plan-/Budget-Querverweise, ausschließlich auf Basis kanonischer FEPR2-Tabellen (`employee_payment_runs`, `employee_payment_run_items`), explizit getrennt von Rechnungsumsatz-Ist (FBAS1), Cash-Ist (FBCP1) und Lieferanten-AP-Ist (FBVC1).

## 1. Kanonische Semantik „Employee payment run actual“

| Aspekt | Definition |
|--------|------------|
| Quelle | Nur `public.employee_payment_runs` und `public.employee_payment_run_items` (FEPR2) |
| Run-Status (eingeschlossen) | `posted_exported`, `completed` — nach FEPR2-Lebenszyklus die gebuchten/exportierten bzw. abgeschlossenen Läufe |
| Run-Status (ausgeschlossen) | `draft`, `prepared`, `voided` |
| Positionszeilen | Nur `line_status = included`; `voided`-Zeilen zählen nicht |
| Perioden-Bezug zum BvA-Kalendermonat | Überlappung des abgedeckten Zeitraums mit dem halb-offenen Monatsfenster `[period_start, period_end_exclusive)`: `covered_period_end >= period_start` und `covered_period_start < period_end_exclusive` |
| Betrag | Summe `amount_minor` je `currency_code` der eingeschlossenen Zeilen (keine Quersumme über Währungen) |
| Rechtsträger | Direkt `employee_payment_runs.legal_entity_id` (NOT NULL in FEPR2) |

## 2. Projekt

- Es gibt **kein** kanonisches `project_id` auf Runs oder Positionszeilen. Ein gesetzter Projektfilter kann die Ist-Spalte **nicht** einschränken; die UI zeigt einen **expliziten Hinweis** (analog FBVC1).

## 3. UI-Modell

- **GET-Parameter** `actualMode`: `fepr` → FBEP1-Modus (`employee_payment_run` im Service).
- **Radiogruppe** auf `/dashboard/finance/budget-vs-actual` mit fünf Optionen inkl. FEPR (i18n).
- **Plan / Budget:** Link mit `actualMode=fepr`; Durchreichung wie bei Cash/AP.

## 4. Keine Vermischung

- Keine gemeinsame Kennzahl aus Rechnungs-, Cash-, AP- und FEPR-Ist ohne explizites Design; Modi sind getrennt wählbar.

## 5. Technische Artefakte

| Artefakt | Pfad |
|----------|------|
| Service | `src/lib/finance/budget-vs-actual-service.ts` |
| Finance BvA-UI | `src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx` |
| Plan-Budget-UI | `src/app/(main)/dashboard/finance/plan-budget/page.tsx` |
| Tests | `src/lib/finance/__tests__/budget-vs-actual-service.test.ts` |

## 6. Bezüge

- FEPR2: `docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md`
- FBAX2: `docs/finance/FBAX2_FINANCE_BUDGET_VS_ACTUAL_AND_PLAN_ACTUAL_SOURCE_EXPANSION_ALIGNMENT.md`
- FBVC1: `docs/finance/FBVC1_FINANCE_BUDGET_VS_ACTUAL_VENDOR_AP_COST_ACTUAL_MODE.md`

## 7. Block-Typ

- **Alignment plus begrenzter Modus:** semantisch abgesichert durch FEPR2-Schema und klare Status-/Perioden-/Zeilenregeln; keine Schemaänderung in FBEP1.

## 8. Verifikation

- `npm run lint`, `npm run build`

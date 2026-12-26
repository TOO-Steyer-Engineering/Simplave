# Cash-In vs Cash-Out — Phase 2 (Vergleichsebene)

**Version:** 2026-03-26  
**Route:** `/dashboard/finance/cash-in-vs-cash-out-phase-2` (`Routes.finance.cashInVsCashOutPhase2`)  
**Code:** `src/lib/finance/cash-in-vs-cash-out-phase-2-service.ts`, `src/app/(main)/dashboard/finance/cash-in-vs-cash-out-phase-2/page.tsx`

---

## 1. Zweck

Eine **eng begrenzte**, **explizit asymmetrische** Gegenüberstellung belastbarer Bewegungskennzahlen im **gemeinsamen Prozessfenster** — ohne Netto-Liquidität, ohne Vollständigkeitsbehauptung für Bank-Cash-Out, ohne Forecast.

---

## 2. Module (Quelle, Zeitanker, Grenze, Drilldown)

| Modul | Quelle | Zeitanker im Fenster | Bekannte Grenze | Drilldown |
|-------|--------|----------------------|-----------------|-----------|
| Cash-In (executed) | `public.finance_payments` | `paid_at` (über `getPaymentPeriodTotals`) | Kein Anspruch auf alle Bankeingänge | Zahlungseingänge (`/dashboard/finance/payments`) |
| Cash-Out (executed) | `public.vendor_payment_run_items` | `executed_at` | **Nur Lauf-Ausführung**; keine Nicht-Lauf-Zahlungen | Vendor Payment Reporting |
| Planned outflow | dieselbe Tabelle, pending/submitted | `created_at` (Prozessfenster) | Nicht Ausführung; nicht „fälliger Termin“ | Vendor Payment Runs |
| Expenses recorded | `finance.expense_receipts` | `expense_date` | **Belegwelt**, kein Bank-Cash-Out | Expense Receipts |

---

## 3. Filter und Links

- URL-Parameter: identisch zu **Central Steering** (`parseCentralSteeringQuery` / `serializeCentralSteeringQuery` — siehe `central-steering-query.ts`).
- Bewegungszeitraum: `procFrom` / `procTo` (Kalenderdaten, wie in AP-Steering-Query).

---

## 4. Explizit ausgeschlossen (Phase 2)

- Netto-/Coverage-/Gap-KPI zwischen Ein- und Ausgang
- Forecast, Saved Views, Trendprojektion
- Gleichsetzung von `expenses_recorded` mit `cash_out_executed`

---

## 5. Referenzen

- [CASH_FLOW_FOUNDATION.md](./CASH_FLOW_FOUNDATION.md)
- [AP_OUTFLOW_DEFINITION.md](./AP_OUTFLOW_DEFINITION.md)
- [CENTRAL_STEERING_PHASE_1.md](./CENTRAL_STEERING_PHASE_1.md)
- [CASH_IN_VS_CASH_OUT_PHASE_2_AUDIT.md](./CASH_IN_VS_CASH_OUT_PHASE_2_AUDIT.md)
- [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md) (Vergleichspaare Cash-In vs Cash-Out, geplant vs ausgeführt, Spesen vs Ausgang)

# Cash-Flow-Foundation (Zeitanker & Domänengrenzen)

**Version:** 2026-03-26  
**Code:** `src/lib/finance/cash-flow-foundation.ts`  
**Verwandt:** `AP_OUTFLOW_DEFINITION.md`, `ap-outflow-rules.ts`, `ap-liabilities-steering-service.ts` — Trend-/Vergleichs-Foundation (Zeitachsen, keine UI): [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md), `finance-trend-comparison-foundation.ts`.

---

## 1. Zweck

Einheitliche **Benennung der Zeitfelder** und **verbotslogische Trennung** von Konzepten für „Cash-In vs. Cash-Out“-Auswertungen — **ohne** Netto-KPIs in der UI (siehe Phase-2-Vergleichsseite, Abschnitt 4).

---

## 2. Zeitanker (Steering / Prozessfenster)

| Bereich | Tabelle / Kontext | Feld für Prozessfenster (`processFrom` / `processTo`) |
|--------|---------------------|------------------------------------------------------|
| Zahlungseingang (Central Steering) | `public.finance_payments` | `paid_at` |
| Geplanter Vendor-Cash-Out | `public.vendor_payment_run_items` (pending/submitted) | **`created_at`** (Zeile angelegt) |
| Ausgeführter Vendor-Cash-Out | dieselbe Tabelle (`executed`) | **`executed_at`** |
| Erfasste Ausgaben | `finance.expense_receipts` | `expense_date` (Kalenderdatum) |

**Wichtig:** „Geplant“ filtert nach **Erstellzeit der Laufposition** (`created_at`), nicht nach Ausführung. Das ist **fachlich asymmetrisch** zu „Ausgeführt“, das nach `executed_at` filtert — beabsichtigt und in der UI unter „Geplanter Auszahlungsbedarf“ erklärt.

---

## 3. Verbotene Konzeptvermischung

- `expense_evidence` (Spesenbelege) ≠ `executed_payment` (Bankausführung im Lauf).
- `payment_confirmations` (Kundenkontext) ≠ `expense_receipts`.

Prüfhilfen: `expenseEvidenceIsNotExecutedVendorCashOut()`, `paymentConfirmationIsNotExpenseEvidenceDomain()`, `isForbiddenConceptPairing()`.

---

## 4. UI-Bezug (Phase 2)

Eine **Vergleichsebene** Cash-In vs. Cash-Out (ohne Netto-KPI) ist unter `/dashboard/finance/cash-in-vs-cash-out-phase-2` umgesetzt — siehe [CASH_IN_VS_CASH_OUT_PHASE_2.md](./CASH_IN_VS_CASH_OUT_PHASE_2.md).

---

## 5. Nicht-Ziele dieser Foundation

- Keine Aggregation „Cash-In minus Cash-Out“ als KPI in der UI (weder Phase-1- noch Phase-2-Vergleichsseite).
- Keine Angleichung von Spesen an Bank-Cash-Out ohne explizite Produktregel.

---

## 6. Outflow-Zeitreihen-Foundation (Code, kein UI)

Zentrale typisierte Regeln: `src/lib/finance/finance-outflow-time-series-foundation.ts` — Zuordnung **executed_at** vs. **created_at** (geplant) vs. **expense_date** (Belege), Tiers für **cash_out_executed** / **planned_outflow** / **expenses_recorded**, Multi-Currency- und Scope-Guards. Kein Anspruch auf Symmetrie zu Cash-In oder vollständige Bank-Abdeckung außerhalb der Run-Welt; Querverweise: [FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md](./FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md), [FINANCE_TREND_COMPARISON_FOUNDATION.md](./FINANCE_TREND_COMPARISON_FOUNDATION.md).

**Expected / Forecast-Nuance (kein Forecast-UI):** `src/lib/finance/finance-expected-forecast-foundation.ts` — Due-/Open-/Planned vs. Ist-Referenzen, keine kanonische Prognose-Engine; siehe [FINANCE_FORECAST_EXPECTED_CASH_FLOWS_AUDIT.md](./FINANCE_FORECAST_EXPECTED_CASH_FLOWS_AUDIT.md).

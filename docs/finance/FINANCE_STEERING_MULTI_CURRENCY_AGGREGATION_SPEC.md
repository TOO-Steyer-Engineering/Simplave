# Finance Steering — Multi-Currency Aggregation (A3)

**Scope:** Cash-in (`finance_payments` / `paid_at`) and open receivables aggregates on the canonical open-items path. **No** silent cross-currency totals without an explicit FX contract.

## Modes (`SteeringCurrencyValuationMode`)

| Mode | Meaning |
|------|---------|
| `per_currency_split` | Amounts are grouped by ISO 4217; a **unified** window total is shown only when exactly one document currency has non-zero flow/open exposure. |
| `mixed_without_total` | Multiple active document currencies; **no** single combined minor-units total; UI lists per-currency lines or uses non-misleading proxies (e.g. payment **count** bars for cash-in trend). |
| `fx_valued_total` | Reserved: would require an explicit rate source, as-of date, and target currency — **not** implemented here (no silent FX heuristics). |

## Contract keys (K1–K7)

- **K1 — Source of truth:** `currency_code` on `finance_payments`; invoice `currency_code` on open-item rows from `listOpenItems` / aggregates derived from the same rows.
- **K2 — Minor units:** Integer minor units per currency row; no mixing minors across codes in one scalar.
- **K3 — Buckets:** `PaymentInflowBucket.byCurrency[]` holds `{ currencyCode, sumMinor, count }` per time bucket.
- **K4 — Window rollup:** `PaymentInflowWindowAggregate` / `foldPaymentInflowBucketsWindow` and `getPaymentPeriodTotals` / `aggregatePaymentRowsToWindow` must agree on `valuationMode` and unified total rules.
- **K5 — Open receivables:** `OpenItemsAggregates` exposes `byCurrency` slices; `sumOpenCents` / `sumOverdueCents` are `null` when `mixed_without_total`.
- **K6 — UI:** Single-view `/dashboard/finance/steering` shows notices (`cash_in_mixed_window`, `open_receivables_mixed_window`) and KPI/module text that never formats a fake single-currency total.
- **K7 — Outflow:** Existing executed-outflow series behaviour is unchanged; cash-in does not adopt implicit “dominant currency” for combined totals.

## Implementation map

| Area | Module |
|------|--------|
| Types & helpers | `src/lib/finance/finance-currency-aggregation.ts` |
| Payment load + buckets | `src/lib/finance/finance-steering.ts` |
| Open-items KPI aggregates | `src/lib/finance/open-items-service.ts` (`getOpenItemsAggregates*`) |
| Steering snapshot | `src/lib/finance/finance-steering-single-view-snapshot.ts` |
| Trend UI | `src/components/finance/FinanceSteeringTrendPanel.tsx` |

## Tests

- `src/lib/finance/__tests__/finance-currency-aggregation.test.ts`
- `src/lib/finance/__tests__/finance-primary-cash-in-window.test.ts`
- `src/lib/finance/__tests__/finance-steering-single-view-snapshot.test.ts`

---

**Stand:** A3 foundations implemented in code; `fx_valued_total` remains a reserved mode without loaders or UI.

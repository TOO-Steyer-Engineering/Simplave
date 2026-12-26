# FMAT1 — Finance management analytics trend controlled deepening

## Mandatory summary (repo audit)

### What exact controlled deepening scope was chosen and why

- **Scope:** Read-only **window summary** for the **primary cash-in trend** (customer `finance_payments` by `paid_at`, same bucket aggregation as the bar chart), mirroring the **FROAD1** pattern already used for **executed vendor outflow** bars — **one** clear management addition, canonically grounded.
- **Why:** Central Steering and Trend & comparison already shared loaders but the **outflow** side had an explicit window total while **cash-in** did not; aligning patterns improves end-to-end interpretability without new sources or blending.

### Which read-only KPIs / window summaries were added

- **Cash-in window total:** Sum of bar bucket amounts + **payment count** (same rows as `getPaymentInflowBuckets` / `aggregatePaymentsIntoBuckets`).
- **Display:** EUR label matches the primary trend panel tooltip convention (`FinanceSteeringTrendPanel`).

### Which surfaces / routes / services were extended

- **`src/lib/finance/finance-steering.ts`:** `sumPaymentInflowBucketsWindow`.
- **`src/components/finance/FinancePrimaryCashInWindowSummary.tsx`:** Presentational block (slate panel, consistent with outflow window strip styling).
- **`src/components/finance/CentralSteeringExecutiveDashboard.tsx`:** Window summary under embedded primary trend module.
- **`src/app/(main)/dashboard/finance/trend-comparison/page.tsx`:** Same window summary under primary module; **link** to Central steering with shared `CentralSteeringQuery` serialization (`phase2QueryString`).
- **`src/app/(main)/dashboard/finance/central-steering/page.tsx`:** Header **link** to Trend & comparison with `trendComparisonHref` (serialized `FinanceSteeringQuery`).
- **`src/lib/finance/__tests__/finance-primary-cash-in-window.test.ts`:** Unit tests for the sum helper.
- **i18n:** `finance.trendComparison.primary.window*` in `en`, `de`, `es`, `fr`, `it`, `nl`, `pl`, `ru`.

### How Central Steering and trend / comparison coherence improved

- **Bidirectional navigation:** Executive dashboard header ↔ Trend hub header, **same movement window** via existing query serializers (no new branch in VTG).
- **Parallel semantics:** Cash-in window strip + outflow window strip both state **“same data as bars”** with explicit boundary notes in copy.

### Which semantic boundaries remain explicit

- **Not treasury**, not all bank inflows; **not** mixed with vendor-run outflow series or AP stock.
- **EUR display** is aligned with the chart UI convention; multi-currency nuance in raw payments is **not** newly solved here (unchanged from steering aggregation).

### Why this is not treasury, not blending, and not a new actual-family block

- **Single source family:** `finance_payments` movement slice only, same as the existing primary trend.
- **No net KPI**, no reconciliation, no BvA/invoice/AP/FEPR family merge.

## References

- `docs/finance/FPRI2_FINANCE_SHORT_REPRIORITIZATION_AUDIT_AFTER_FPAV1.md`
- `docs/finance/FTOG1_FINANCE_TREND_OUTFLOW_GAP_CLOSURE.md`
- `docs/finance/FROAD1_FINANCE_ROADMAP_EXECUTION_AFTER_FRAA2_REAUDIT.md`
- `docs/finance/FCMB1_FINANCE_COMPARISON_AND_MANAGEMENT_BLOCK_FOR_SEPARATED_ACTUAL_FAMILIES.md`

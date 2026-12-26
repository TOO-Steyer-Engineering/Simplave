# FTOG1 — Finance Trend Outflow Gap Closure

**Status:** Closed (UI + foundation-aligned copy; no data expansion)  
**JSON:** `FTOG1_finance_trend_outflow_gap_closure.json`

---

## 1. Identified gap (before closure)

- The bar series **`cash_out_executed`** is built **only** from **`vendor_payment_run_items`** with **`execution_status = executed`**, bucketed by **`executed_at`** (UTC).
- Anything outside that canonical vendor-run execution path (e.g. payments not tied to executed vendor-run lines) is **not** represented in the series.
- The documented foundation reason code is **`payments_outside_vendor_runs_not_in_executed_outflow_series`** (`OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS` in code).

---

## 2. Canonical sources after closure (unchanged)

- **`public.vendor_payment_run_items`** filtered to executed run lines, **`executed_at`** for bucketing — as implemented in `finance-outflow-time-series-loader.ts`.
- No new tables or joins were added for this closure.

---

## 3. Explicitly excluded / not merged (by design)

- Employee payment runs, direct AP or bank outflows outside vendor payment runs, and other non–vendor-run-execution surfaces are **not** mixed into **`cash_out_executed`**.
- This remains a **scope statement**, not a claim of completeness for “all company cash out.”

---

## 4. UI / copy changes (FTOG1)

- **`src/lib/finance/outflow-trend-scope-ui.ts`** — maps `foundationScopeReasonCode` to i18n key `finance.trendComparison.outflowSeries.scopeGapFoundation`.
- **`FinanceOutflowExecutedSeriesSection`** — **`FinanceBoundaryCallout` (warning)** with the long-form foundation text (`scopeGapFoundationDetail`).
- **`trend-comparison/page.tsx`** and **`CentralSteeringExecutiveDashboard.tsx`** — pass translated detail text; nav grid includes a third card linking to vendor payment runs (`vendorRunsScopeTitle` / `vendorRunsScopeBody`).
- **i18n (8 locales):** `de`, `en`, `es`, `fr`, `it`, `nl`, `pl`, `ru` — keys under `finance.trendComparison.outflowSeries` and `finance.trendComparison.nav`.

---

## 5. Deferrals / non-goals

- **No** expansion of the executed-outflow series to non–vendor-run payment sources without a separate foundation/JSON decision.
- **No** new non-canonical data sources for this chart.

---

## 6. Related code / docs

| Item | Path |
|------|------|
| Loader | `src/lib/finance/finance-outflow-time-series-loader.ts` |
| Foundation constant | `src/lib/finance/finance-outflow-time-series-foundation.ts` |
| UI doc (series semantics) | [FINANCE_OUTFLOW_TIME_SERIES_UI.md](./FINANCE_OUTFLOW_TIME_SERIES_UI.md) |

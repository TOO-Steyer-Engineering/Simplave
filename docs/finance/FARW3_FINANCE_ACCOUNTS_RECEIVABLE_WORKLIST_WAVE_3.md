# FARW3 — Finance accounts receivable worklist wave 3

## Mandatory summary (repo audit)

### What exact FARW3 scope was chosen and why

- **Scope:** On the **Open Items** anchor page, add **read-only aggregations** over the **currently filtered worklist** (same `OpenItemRow[]` as the table and CSV): (1) **aging bucket slices** with honest per-bucket currency handling via `summarizeOpenItemsMonetaryTotals`, and (2) **top customer + currency exposures** sorted by open sum. **Receivables reporting** gains a short **FARW3 coherence** callout linking back to the worklist, clarifying tenant-wide vs filter-specific views.
- **Why:** FARW2 added sort, list summary, and quick links; wave 3 adds **concentration and aging-in-view** without a new source, collections engine, or dunning-truth merge.

### Which new customer / aging / reporting read views or summaries were added

- **Aging in this view:** Five tiles (canonical `aging_bucket` order) with invoice count; sum only when the bucket is single-currency; **mixed currency** label otherwise. Each tile links to the same worklist with `aging=` (+ optional `asOf`).
- **Top open exposure by customer:** Up to **12** rows of `(customer_id, currency_code)` groups with invoice count and sum; row links filter `customer=` (+ optional `asOf`).
- **Reporting coherence:** Teal callout on **Receivables reporting** + intro line on **Open Items** pointing to the other surface.

### Which routes / pages / services were extended or created

- **`src/lib/finance/open-items-service.ts`:** `AGING_BUCKET_ORDER` (internal), `OpenItemsAgingSliceSummary`, `summarizeOpenItemsByAgingBucket`, `CustomerOpenExposureRow`, `topCustomerOpenExposures`.
- **`src/app/(main)/dashboard/finance/open-items/page.tsx`:** FARW3 section + reporting coherence line; query helpers for aging/customer links.
- **`src/app/(main)/dashboard/finance/receivables-reporting/page.tsx`:** FARW3 coherence block + link to `Routes.finance.openItems`.
- **`src/lib/finance/__tests__/open-items-farw3-aggregates.test.ts`:** Unit tests for aggregations.
- **i18n:** `financeOpenItems.farw3*` and `financeReceivablesReporting.farw3*` (8 locales).

### How receivables reporting coherence improved

- Explicit **division of roles**: reporting page = **tenant-wide** tiles/loaders; Open Items FARW3 block = **same canonical rows as filtered list**, with copy warning that upper aging tiles use a **separate tenant aggregate loader**.

### Which bridge-dependent limits remain explicit

- Existing **legacy dunning** and **handover** boundaries unchanged; FARW3 copy states **not a collections engine** and does not unify legacy dunning state.

### Why this is still not a collections engine or dunning-truth unification

- All numbers are **sums/groupings** of existing `OpenItemRow` fields from `listOpenItems`; **no** workflow automation, **no** new tables, **no** bridge promotion to universal truth.

## References

- `docs/finance/FARW1_FINANCE_ACCOUNTS_RECEIVABLE_WORKLIST_FOUNDATION.md`
- `docs/finance/FARW2_FINANCE_ACCOUNTS_RECEIVABLE_WORKLIST_FOLLOW_THROUGH.md`
- `docs/finance/FDRCF1_FINANCE_DUNNING_RECEIVABLES_COHERENCE_FOUNDATION.md`
- `docs/finance/FPRI3_FINANCE_SHORT_REPRIORITIZATION_AUDIT_AFTER_FMAT1.md`

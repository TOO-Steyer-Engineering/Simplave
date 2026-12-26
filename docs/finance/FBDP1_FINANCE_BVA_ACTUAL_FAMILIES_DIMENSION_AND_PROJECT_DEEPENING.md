# FBDP1 — Finance BvA actual families dimension and project deepening

**Post-FPCF1 / FPAV1:** Canonical `project_id` on `finance_accounts_payable` and `employee_payment_run_items`, plus BvA/comparison activation and copy, is documented in `docs/finance/FPAV1_FINANCE_PROJECT_ALLOCATED_ACTUAL_FAMILY_ACTIVATION_IN_BVA_AND_COMPARISON.md`. The summary below is the original FBDP1 audit snapshot (pre-project columns); treat the FPAV1 doc for current project-scoped behavior.

## Mandatory summary (audit)

### Which dimensions/family gaps were audited

- **Vendor AP (FBVC1):** `public.finance_accounts_payable` has `legal_entity_id`, `vendor_id`, and issue-date semantics; there is **no** `project_id` on this table in the canonical foundation.
- **FEPR (FBEP1):** `employee_payment_runs` / `employee_payment_run_items` tie amounts to `legal_entity_id` and line-level `employee_id`; there is **no** `project_id` on runs or items.
- **Invoice / cash (FBAS1 / FBCP1):** project scoping remains via `finance_invoices.project_id` and the location bridge where applicable (unchanged).

### Which canonical deepening was possible and implemented

- **Optional `vendor_id` filter** for vendor/AP actual loaders: when no project filter is set, BvA (vendor AP mode) and the separated comparison narrow AP totals to a single vendor using `finance_accounts_payable.vendor_id`.
- **Optional `employee_id` filter** for FEPR actual loaders: when no project filter is set, BvA (FEPR mode) and the separated comparison narrow FEPR line sums to one employee using `employee_payment_run_items.employee_id`.
- **Explicit result flags** on the FCMB1 comparison: `vendorDimensionApplied`, `employeeDimensionApplied` (see `budget-vs-actual-service.ts`). **FPAV1** removed legacy `vendorApProjectFilterUnsupported` / `feprProjectFilterUnsupported` (and related always-false fields) because project-scoped AP/FEPR loaders now filter on canonical `project_id` where populated.

### Which family limitations remain explicit and why

- **Original FBDP1 state:** With `project_id` set, AP and FEPR loaders returned empty maps because those sources had no project column. **Superseded by FPCF1 + FPAV1:** with a project selected, AP/FEPR totals include only rows/lines whose canonical `project_id` matches; rows with `project_id` null remain outside project-scoped AP/FEPR totals (no inference).
- **Vendor/employee filters:** Optional `vendor_id` / `employee_id` narrowing remains family-specific; combine with project filter only where loaders apply both (see current `budget-vs-actual-service.ts` and UI).

### Which routes/pages/services were extended

- **Routes:** `src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx`, `src/app/(main)/dashboard/finance/actual-families-comparison/page.tsx` — query params `vendorId`, `employeeId`; vendor/employee dropdowns; links preserve params where relevant.
- **Service:** `src/lib/finance/budget-vs-actual-service.ts` — `BudgetVsActualFilters.vendorId` / `employeeId`; loader filters; `SeparatedActualFamiliesComparisonResult` extended fields.

### How semantic separation was preserved

- Invoice, cash, vendor/AP, and FEPR remain **separate** families; no blended “one actual” total was introduced.
- Dimension filters apply **only** to the family whose source column carries the dimension (`vendor_id` → AP only; `employee_id` → FEPR only).

### What next blocker remains after this deepening

- Addressed by **FPCF1** (`docs/finance/FPCF1_FINANCE_PROJECT_ALLOCATION_FOUNDATION_FOR_NON_PROJECT_SCOPED_ACTUAL_FAMILIES.md`): optional canonical `project_id` on `finance_accounts_payable` and `employee_payment_run_items`. Remaining work is **populating** those fields in operational UIs, not inferring them in BvA.

## References

- `docs/finance/FCMB1_FINANCE_COMPARISON_AND_MANAGEMENT_BLOCK_FOR_SEPARATED_ACTUAL_FAMILIES.md`
- `docs/finance/FBVC1_FINANCE_BUDGET_VS_ACTUAL_VENDOR_AP_COST_ACTUAL_MODE.md`
- `docs/finance/FBEP1_FINANCE_BUDGET_VS_ACTUAL_EMPLOYEE_PAYMENT_RUN_ACTUAL_ALIGNMENT_AND_MODE.md`

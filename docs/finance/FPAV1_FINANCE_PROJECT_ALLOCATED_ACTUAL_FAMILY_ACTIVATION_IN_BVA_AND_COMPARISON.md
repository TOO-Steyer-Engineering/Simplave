# FPAV1 — Finance project allocated actual family activation in BvA and comparison

## Mandatory summary (repo audit)

### Which surfaces gained real project-scoped AP/FEPR support

- **Budget vs. actual** (`src/app/(main)/dashboard/finance/budget-vs-actual/page.tsx`): Vendor AP and FEPR actual modes use the same canonical loaders as before; with a project selected, loaders apply `.eq("project_id", …)` on `finance_accounts_payable` and `employee_payment_run_items` respectively (FPCF1 schema + FPAU1 capture). A single **FPAV1** project-scope hint is shown whenever a project is selected (all actual modes), via i18n `finance.budgetVsActual.fpav1ProjectScopeActiveHint`.
- **Actual families comparison** (`src/app/(main)/dashboard/finance/actual-families-comparison/page.tsx`): Side-by-side columns use `loadSeparatedActualFamiliesComparison`; AP and FEPR columns follow the same project filter rules. Copy via `finance.actualFamiliesComparison.fpav1SideBySideProjectScopeHint`.

### Which old blocked-state assumptions were removed or narrowed

- **`budget-vs-actual-service.ts`:** Removed unused / always-false result fields that implied AP/FEPR project filtering was unsupported (`vendorApProjectFilterUnsupported`, `feprProjectFilterUnsupported`, and related “scope limited” flags on separated comparison). **FCMB1** result type now carries only `vendorDimensionApplied` and `employeeDimensionApplied` plus period/location/rows.
- **UI copy:** Replaced FPCF1-only “blocked” framing with **FPAV1** text that states explicit allocation rules and invoice/cash attribution per mode.

### How null `project_id` rows behave in project mode

- Rows or line items with **null** `project_id` are **excluded** from project-scoped AP and FEPR totals. No heuristic inference.

### Which pages/routes/services were extended

- **Pages:** `budget-vs-actual/page.tsx`, `actual-families-comparison/page.tsx` (hint keys and project-selected hint visibility).
- **Service:** `budget-vs-actual-service.ts` (types/return shapes for separated comparison; loaders unchanged in spirit — project filter already applied when `projectId` set).
- **i18n:** `en`, `de`, `es`, `fr`, `it`, `nl`, `pl`, `ru` — `fpav1ProjectScopeActiveHint`, `fpav1SideBySideProjectScopeHint`.

### How family separation was preserved

- Modes and columns remain **separate** actual families (invoice issued, cash, vendor AP, FEPR). No blended single “total actual” was added.

### Which limitation still remains after activation

- **Unallocated AP/FEPR** (`project_id` null) never appears in project-scoped AP/FEPR columns; users must allocate in Finance (AP and employee payment runs).
- **Operational data:** Totals only reflect rows that were actually given `project_id` in source tables — FPAV1 does not add automation or inference.

## References

- `docs/finance/FPCF1_FINANCE_PROJECT_ALLOCATION_FOUNDATION_FOR_NON_PROJECT_SCOPED_ACTUAL_FAMILIES.md`
- `docs/finance/FPAU1_FINANCE_PROJECT_ALLOCATION_USAGE_ENABLEMENT_FOR_AP_AND_FEPR.md`
- `docs/finance/FBDP1_FINANCE_BVA_ACTUAL_FAMILIES_DIMENSION_AND_PROJECT_DEEPENING.md` (historical audit; supersession note at top)
- `docs/finance/FCMB1_FINANCE_COMPARISON_AND_MANAGEMENT_BLOCK_FOR_SEPARATED_ACTUAL_FAMILIES.md`

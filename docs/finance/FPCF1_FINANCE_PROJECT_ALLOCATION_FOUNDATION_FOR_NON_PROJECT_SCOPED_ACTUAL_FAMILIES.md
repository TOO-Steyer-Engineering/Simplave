# FPCF1 — Finance project allocation foundation for non–project-scoped actual families

## Mandatory summary (repo audit and implementation)

### Which families were audited for project allocation

- **Vendor AP (FBVC1 / `public.finance_accounts_payable`):** Before FPCF1, no `project_id` column; BvA returned empty AP actual when a project filter was applied.
- **FEPR (FBEP1 / `public.employee_payment_run_items`):** Before FPCF1, no `project_id` on lines; BvA returned empty FEPR actual when a project filter was applied.
- **Invoice / cash:** Unchanged — project continues to flow via `finance_invoices` and the location bridge.

### What canonical allocation foundation was chosen for each family

- **Both families:** Optional nullable **`project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL`**, same project registry as FPBF1 (`public.projects`), with **trigger-enforced tenant consistency** (project must belong to the same tenant as the AP row or FEPR line).
- **Semantics:** No heuristic allocation. With a project filter in BvA/comparison, only rows/lines whose **`project_id` equals the selected project** are summed; **`NULL` means not project-allocated** and is excluded from project-scoped totals (not imputed).

### Which family could be improved now and which remained blocked

- **Both AP and FEPR** receive the schema foundation in one migration; **neither** remains “blocked” for project scoping at the data layer.
- **Operational gap:** Rows must be **explicitly** assigned `project_id` at capture/edit time; until then, project-filtered actuals may be **zero** — this is honest, not a missing filter.

### Which schema/service/UI changes were implemented

- **Schema:** `supabase/migrations/20260430160000_fpcf1_finance_project_allocation_ap_fepr.sql` — columns, indexes, `finance_accounts_payable_enforce_project_tenant`, extended `employee_payment_run_items_enforce_tenant`.
- **Service:** `src/lib/finance/budget-vs-actual-service.ts` — `loadVendorApCostActualMinorByCurrency` and `loadEmployeePaymentRunActualMinorByCurrency` apply `.eq("project_id", …)` when `filters.projectId` is set; legacy “unsupported” flags for project filter are cleared (FPCF1).
- **AP read model:** `AccountsPayableRow.projectId` and selects in `accounts-payable-service.ts`.
- **UI:** `budget-vs-actual` and `actual-families-comparison` — vendor/employee dropdowns work with project filter; project-scope copy updated via i18n (`fpav1ProjectScopeActiveHint`, `fpav1SideBySideProjectScopeHint`; see **FPAV1**).

### How semantic separation was preserved

- Ist families remain **separate**; only the **query filter** on canonical columns changed. No blended single-actual total was introduced.

### What next blocker remains after this foundation block

- **Data entry / maintenance:** UIs and workflows that **create or edit** AP rows and FEPR lines should expose optional project assignment where product policy allows — otherwise project-filtered BvA stays zero until backfilled.
- **Multi-project splits** on one economic line are **out of scope**; this foundation is **one optional project per AP row / per FEPR line**, not a split allocation engine.

## References

- `docs/finance/FBDP1_FINANCE_BVA_ACTUAL_FAMILIES_DIMENSION_AND_PROJECT_DEEPENING.md`
- `docs/finance/FBVC1_FINANCE_BUDGET_VS_ACTUAL_VENDOR_AP_COST_ACTUAL_MODE.md`
- `docs/finance/FBEP1_FINANCE_BUDGET_VS_ACTUAL_EMPLOYEE_PAYMENT_RUN_ACTUAL_ALIGNMENT_AND_MODE.md`

# FPAU1 — Finance project allocation usage enablement for AP and FEPR

## Mandatory summary (per JSON block)

### Which AP flows gained project allocation input

- **Create:** `src/app/(main)/dashboard/finance/finance-core-accounts-payable/new` — optional `project_id` on insert (`createAccountsPayableItem`).
- **Maintain:** `src/app/(main)/dashboard/finance/finance-core-accounts-payable/[id]` — form action `updateAccountsPayableProjectAllocationAction` updates only `finance_accounts_payable.project_id` (clear with empty selection).

### Which FEPR flows gained project allocation input

- **Add line:** `addEmployeePaymentRunItemAction` — optional `project_id` on `employee_payment_run_items` insert.
- **Maintain line:** `updateEmployeePaymentRunItemProjectAction` — updates `project_id` for included lines while items are editable (draft/prepared).

### How `project_id` validation and consistency are enforced

- Server-side: `resolveOptionalProjectIdForTenant` (`src/lib/finance/finance-project-allocation-tenant.ts`) ensures a non-empty id exists in `public.projects` for the same `tenant_id` before insert/update.
- Database: existing FPCF1 triggers on `finance_accounts_payable` and `employee_payment_run_items` enforce tenant-safe `project_id` references.

### Which pages/routes/services were extended

- **AP:** `new/actions.ts`, `[id]/actions.ts`, `[id]/page.tsx`, `page.tsx` (list column), `export.csv/route.ts` (columns `project_id`, `project_label`).
- **FEPR:** `employee-payment-runs/actions.ts`, `employee-payment-runs/[runId]/page.tsx`, `employee-payment-run-read-model.ts` (item `project_id` / `project_label`), `employee-payment-run-fepr5-readiness.ts` (export preview includes `project_id` per line).

### What remains intentionally optional or unsupported

- **Optional:** project allocation remains optional everywhere; `NULL` means not project-allocated for BvA project filters.
- **No inference:** no auto-fill from vendor, employee, legal entity, or planning data.
- **Unsupported in this block:** heuristic suggestions, bulk allocation assistants, multi-project splits on one line, Projects execution UI, schema beyond FPCF1.

### How this operationalizes the FPCF1 foundation

Users can explicitly capture and maintain canonical `project_id` on AP rows and FEPR lines so budget vs. actual / comparison project filters can sum real data when users assign projects in these Finance flows.

## References

- `docs/finance/FPCF1_FINANCE_PROJECT_ALLOCATION_FOUNDATION_FOR_NON_PROJECT_SCOPED_ACTUAL_FAMILIES.md`
- `supabase/migrations/20260430160000_fpcf1_finance_project_allocation_ap_fepr.sql`

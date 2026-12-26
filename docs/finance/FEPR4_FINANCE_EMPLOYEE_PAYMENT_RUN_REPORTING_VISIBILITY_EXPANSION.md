# FEPR4 — Finance Employee Payment Run Reporting & Visibility Expansion

## Purpose

Expand **list and detail visibility** on top of canonical FEPR2/FEPR3 data: truthful **filters**, **list-level summaries**, and **run-level line reporting** — without payroll engines, bank export logic, or non-canonical sources.

## Reporting truth

All metrics derive only from `employee_payment_runs` and `employee_payment_run_items` as loaded by the read model. No vendor runs, AR payments, salary records, project planning, or forecast tables participate.

## List filters (canonical)

| Parameter | Meaning |
|-----------|---------|
| `status` | Run header `status` |
| `legal_entity_id` | Run header `legal_entity_id` |
| `run_q` | Substring match on `run_number` (ilike; `%`/`_` stripped from input) |
| `covered_from` / `covered_to` | Covered period **overlap** with `[from, to]` (inclusive overlap logic) |
| `payment_from` / `payment_to` | Filters runs with non-null `payment_date` in range |
| `employee_id` | Runs that have **at least one** item with this `employee_id` |

Invalid covered or payment date ranges show a validation message and filters are not applied for that request.

## List summaries (semantics)

- **Runs in view**: count of runs after filters (max 500 rows when any filter is active; otherwise 100).
- **Runs by status**: count per `employee_payment_runs.status`.
- **Line items**: total rows; split into **included** vs **voided** (`employee_payment_run_items.line_status`).
- **Amount totals**: sum of `amount_minor` **per item `currency_code`**, separately for included lines and voided lines — **no cross-currency totals**.

## Detail reporting

Same included/voided split and per-currency minor sums for the single run’s items. Empty runs show an explicit hint (draft/prepared + finance write) without implying payroll.

## Code

| Artifact | Path |
|----------|------|
| List filters (parse/validate) | `src/lib/finance/employee-payment-run-list-filters.ts` |
| Filter type on list API | `EmployeePaymentRunListFilters` in `employee-payment-run-read-model.ts` |
| Summaries | `src/lib/finance/employee-payment-run-reporting.ts` |
| List/detail UI | `src/app/(main)/dashboard/finance/employee-payment-runs/**` |
| Tests | `src/lib/finance/__tests__/employee-payment-run-reporting.test.ts` |

## Schema

No migration; FEPR2/FEPR3 schema is sufficient.

## Deferred

- Payroll analytics, tax/benefits reporting  
- Bank/export/reconciliation dashboards  
- Cross-module or inferred analytics  
- Mixed-currency single KPI (intentionally not shown)  

## Related

- `docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md`  
- `docs/finance/FEPR3_FINANCE_EMPLOYEE_PAYMENT_RUN_OPERATIONS_MINIMAL_WORKFLOW.md`  
- `docs/finance/FEPR5_FINANCE_EMPLOYEE_PAYMENT_RUN_POSTING_EXPORT_COMPLETION_POLISH.md` (readiness for posting/completion; list hint aligns with FEPR5)  

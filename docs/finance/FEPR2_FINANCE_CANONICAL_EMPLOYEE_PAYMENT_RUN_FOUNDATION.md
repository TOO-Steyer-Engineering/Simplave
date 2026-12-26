# FEPR2 — Finance Canonical Employee Payment Run Foundation

## Purpose

Introduce the **canonical** Finance-side model for employee payment runs: batch header plus
per-employee lines, tenant- and legal-entity-scoped, explicitly **not** vendor AP runs,
not AR customer payments, and not a payroll calculation engine.

## Target architecture

| Layer | Table | Role |
|-------|--------|------|
| Header | `employee_payment_runs` | One batch per `run_number` per tenant; `legal_entity_id` → `hr_core_legal_entities`; covered period; optional `payment_date`; lifecycle `status`; run-level `currency_code`. |
| Lines | `employee_payment_run_items` | One row per employee per run; `employee_id` → `hr_core_employees`; `amount_minor`; `line_status`; optional `hr_source_reference` (documentary text only, no silent HR truth). |

## Lifecycle (minimal)

`draft` → `prepared` → `posted_exported` → `completed`, or `voided`.

## Adjacent sources (classification)

| Source | Role |
|--------|------|
| `vendor_payment_runs` | **Excluded** — different domain (suppliers). |
| `finance_payments` | **Excluded** — AR / customer inflows. |
| `salary_records` / pay grades / collective agreements | **Context only** — not imported automatically into runs in FEPR2. |
| Projects forecast / planning | **Excluded** — separate foundations. |

## Migration

`supabase/migrations/20260501120000_fepr2_finance_canonical_employee_payment_runs.sql`

- RLS: `finance_core_can_read()` for SELECT, `finance_core_can_write()` for write (aligned with FPBF1-style Finance tables).

## Code

| Artifact | Path |
|----------|------|
| Read model | `src/lib/finance/employee-payment-run-read-model.ts` |
| Visibility classification (updated) | `src/lib/finance/employee-payment-run-visibility-foundation.ts` |
| Finance anchor | `src/app/(main)/dashboard/finance/employee-payment-run-visibility/page.tsx` |
| Minimal operations (FEPR3) | `src/app/(main)/dashboard/finance/employee-payment-runs/**` — see `docs/finance/FEPR3_FINANCE_EMPLOYEE_PAYMENT_RUN_OPERATIONS_MINIMAL_WORKFLOW.md` |
| Reporting & filters (FEPR4) | Filters and list/detail summaries — `docs/finance/FEPR4_FINANCE_EMPLOYEE_PAYMENT_RUN_REPORTING_VISIBILITY_EXPANSION.md` |
| Tests | `src/lib/finance/__tests__/employee-payment-run-visibility-foundation.test.ts` |

## What later work can assume

- Canonical employee payment-run rows live only in `employee_payment_runs` / `employee_payment_run_items`.
- Enrichment from HR or bank files must be explicit and must not reuse vendor/AR paths.

## Intentionally deferred

- Payroll calculation, tax/benefits engines  
- Bank file generation and reconciliation suites  
- Automatic backfill from `salary_records`  

## Related

- `docs/finance/FEPR1_FINANCE_EMPLOYEE_PAYMENT_RUN_VISIBILITY_FOUNDATION.md`

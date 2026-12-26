# FEPR3 — Finance Employee Payment Run Operations (Minimal Workflow)

## Purpose

Implement the **first minimal operational workflow** on top of FEPR2 canonical tables (`employee_payment_runs`, `employee_payment_run_items`): Finance users with **read** can list and open runs; users with **finance.write** or **finance.manage** can create runs, add/void lines (while allowed), and apply **explicit lifecycle transitions**.

This is **not** a payroll engine, tax/benefits engine, or bank-reconciliation suite. No automatic import from HR salary data, vendor payment runs, AR payments, or project forecast.

## Lifecycle (implemented)

| From | To |
|------|-----|
| `draft` | `prepared`, `voided` |
| `prepared` | `posted_exported`, `voided` |
| `posted_exported` | `completed` |
| `completed` | — (terminal) |
| `voided` | — (terminal) |

Invalid transitions are rejected in server actions before updating the database. Additional **readiness** checks for `posted_exported` and `completed` are defined in FEPR5 (payment date, included lines, positive included total).

## Run items

- **Add line** and **void line** (set `line_status` to `voided`) are allowed only while the header status is **`draft`** or **`prepared`**.
- Amounts are entered in **major currency units** (two decimals); stored as `amount_minor` in the database. No payroll calculation.

## Permissions

| Action | Permission |
|--------|------------|
| List / detail view | `finance.read`, `finance.write`, or `finance.manage` |
| Create run, transition status, add/void lines | `finance.write` or `finance.manage` |

RLS remains as in FEPR2: `finance_core_can_read` / `finance_core_can_write`.

## Code

| Artifact | Path |
|----------|------|
| Workflow rules | `src/lib/finance/employee-payment-run-workflow.ts` |
| UI error helpers | `src/lib/finance/employee-payment-run-fepr3-ui.ts` |
| Read model (incl. single run) | `src/lib/finance/employee-payment-run-read-model.ts` |
| Server actions | `src/app/(main)/dashboard/finance/employee-payment-runs/actions.ts` |
| List / create / detail pages | `src/app/(main)/dashboard/finance/employee-payment-runs/**` |
| Foundation anchor (FEPR1 + FEPR2 read-only audit) | `src/app/(main)/dashboard/finance/employee-payment-run-visibility/page.tsx` |
| Tests | `src/lib/finance/__tests__/employee-payment-run-workflow.test.ts` |
| FEPR5 readiness / export preview | `src/lib/finance/employee-payment-run-fepr5-readiness.ts`, `src/lib/finance/__tests__/employee-payment-run-fepr5-readiness.test.ts` |

## Schema

No new migration in FEPR3; FEPR2 schema is sufficient.

## Deferred (unchanged)

- Payroll calculation, tax/benefits logic  
- Bank file generation and reconciliation as operational truth  
- Automatic backfill from HR or other domains  
- Projects-side operational controls  

## Related

- `docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md`  
- `docs/finance/FEPR1_FINANCE_EMPLOYEE_PAYMENT_RUN_VISIBILITY_FOUNDATION.md`  
- `docs/finance/FEPR4_FINANCE_EMPLOYEE_PAYMENT_RUN_REPORTING_VISIBILITY_EXPANSION.md` (filters & list/detail reporting summaries)  
- `docs/finance/FEPR5_FINANCE_EMPLOYEE_PAYMENT_RUN_POSTING_EXPORT_COMPLETION_POLISH.md` (posting/completion readiness & export preview polish)  

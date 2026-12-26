# FEPR5 — Finance Employee Payment Run Posting, Export & Completion Polish

## Purpose

Sharpen **operational semantics** for transitions to `posted_exported` and `completed` on canonical FEPR2 data: **readiness guards** derived only from header fields and `employee_payment_run_items` (included lines, `amount_minor` sums), **UI** that explains lifecycle meaning, blocked transitions, and a **minimal JSON export preview** — without payroll engines, bank file generation, or execution truth.

## Readiness rules (server-enforced)

| Transition | Guards |
|------------|--------|
| `prepared` → `posted_exported` | `payment_date` set; at least one line with `line_status === "included"`; sum of `amount_minor` over included lines **> 0** |
| `posted_exported` → `completed` | Same line/total checks (included count ≥ 1; sum > 0) |

Other transitions remain governed by the FEPR3 matrix only (`employee-payment-run-workflow.ts`).

Implementation: `validateCanonicalTransitionReadiness` in `src/lib/finance/employee-payment-run-fepr5-readiness.ts`, invoked from `transitionEmployeePaymentRunStatusAction` before the status update.

## Export preview

`buildEmployeePaymentRunExportPreviewPayload` returns a versioned JSON-shaped object (`schema: fepr5_employee_payment_run_export_preview_v1`) for display and handoff — **not** a bank payment instruction.

## UI

- **Detail**: lifecycle semantics, readiness summary when blocked, disabled transition buttons with reasons, `<pre>` export preview.
- **List**: short operational note (FEPR5) under the scope banner.

## Code

| Artifact | Path |
|----------|------|
| Readiness + export preview | `src/lib/finance/employee-payment-run-fepr5-readiness.ts` |
| Workflow version string | `src/lib/finance/employee-payment-run-workflow.ts` |
| Action error resolution (FEPR5 codes) | `src/lib/finance/employee-payment-run-fepr3-ui.ts` |
| Status transition action | `src/app/(main)/dashboard/finance/employee-payment-runs/actions.ts` |
| List / detail | `src/app/(main)/dashboard/finance/employee-payment-runs/**` |
| Tests | `src/lib/finance/__tests__/employee-payment-run-fepr5-readiness.test.ts` |

## Schema

No migration in FEPR5; FEPR2 schema is sufficient.

## Related

- `docs/finance/FEPR2_FINANCE_CANONICAL_EMPLOYEE_PAYMENT_RUN_FOUNDATION.md`
- `docs/finance/FEPR3_FINANCE_EMPLOYEE_PAYMENT_RUN_OPERATIONS_MINIMAL_WORKFLOW.md`
- `docs/finance/FEPR4_FINANCE_EMPLOYEE_PAYMENT_RUN_REPORTING_VISIBILITY_EXPANSION.md`

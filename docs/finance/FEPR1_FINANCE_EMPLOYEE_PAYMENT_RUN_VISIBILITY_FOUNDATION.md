# FEPR1 — Finance Employee Payment Run Visibility Foundation

## Purpose

Establish the first truthful Finance-side employee/payment-run **visibility** foundation:
which repository structures could carry employee payment-run truth, which are excluded,
and what blockers prevent operational employee payment-run reporting without unsound reuse.

## Repo audit summary (candidate sources)

| Source | Verdict | Notes |
|--------|---------|--------|
| Dedicated employee payment-run / payroll batch table | **unsupported** | No such tenant-scoped table found in migrations reviewed for FEPR1. |
| `vendor_payment_runs` | **excluded_wrong_domain** | Canonical for **vendor/AP** SEPA runs — not employee remuneration. |
| `finance_payments` | **excluded_wrong_domain** | Invoice-linked **customer** inflows (AR) — not employee payouts. |
| `salary_records` | **legacy_leftover** | HR compensation history — master/context, not payment-run execution. |
| `pay_grades` / `collective_agreements` | **legacy_leftover** | Tariff structure — not payment execution. |
| `planning_entries` | **excluded_wrong_domain** | Project planning — must not be conflated with payroll/payment runs. |
| `project_cost_forecast_assignment_rate_mappings` | **excluded_wrong_domain** | Projects forecast config — explicitly not payroll/payment-run truth. |

## Chosen architecture

- **Canonical employee payment-run table:** none in this block (no migration introduced).
- **Mode:** readiness + documented blockers only; no helper-derived “runs” from unrelated payments.
- **Separation:** vendor AP runs, AR payments, HR master data, and Projects forecast remain explicitly separate.

## Implementation artifacts

| Artifact | Path |
|----------|------|
| Typed foundation | `src/lib/finance/employee-payment-run-visibility-foundation.ts` |
| Finance anchor page | `src/app/(main)/dashboard/finance/employee-payment-run-visibility/page.tsx` |
| Route | `Routes.finance.employeePaymentRunVisibility` |
| Tests | `src/lib/finance/__tests__/employee-payment-run-visibility-foundation.test.ts` |
| i18n | `src/i18n/messages/{en,de,fr,es,it,nl,pl,ru}.ts` — `finance.fepr1.*`, `nav.employeePaymentRunVisibility` |

## What later Finance work can assume

- Employee payment-run operational truth is **not** modeled in the repo as of FEPR1.
- Vendor payment runs and finance customer payments must not be treated as employee runs.
- A future minimal canonical `employee_payment_run` (or equivalent) model would be the first step before operational UI.

## Intentionally deferred

- Full payroll engine, payout batches, salary bank files
- Cross-links to Projects forecast unless canonical employee payment data exists

## Related

- `docs/finance/FPWP1_FINANCE_PAYMENTS_WRITE_PATH_FOUNDATION.md` (if present)
- Vendor payment runs: `Routes.finance.vendorPaymentRuns`

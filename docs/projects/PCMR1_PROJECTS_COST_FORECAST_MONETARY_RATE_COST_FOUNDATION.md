# PCMR1 — Projects Cost Forecast: Monetary Rate / Cost Foundation

## Mandatory summary (repo audit)

### Monetary sources found and used (truthful)

- **FPBF1 `finance_plan_budget_lines`** for the selected **FBSL1 scenario** and this **project**: canonical **planned monetary amounts** (`plan_amount_minor`, `currency_code`), aggregated **by currency** and **by cost center + currency** for steering context. This is **plan/budget context**, not payroll truth or staffing rates.

### Monetary sources not used (too weak or wrong semantics for this block)

- **`planning_entries` / calendar cells:** assignment **dates** and types; **no** hours, **no** per-type rate columns in `system_planning_types` — **not** multiplied into money here.
- **HR `employee_employments` / `salary_records` / pay tables:** may exist for payroll operations; **not** wired as canonical **project cost-forecast conversion rates** in this block — **not** read or displayed as rates.
- **Finance actuals, AP, payment runs:** **excluded** per scope (steering layer, not BvA/payroll analytics).

### Read-model vs schema

- **Read-model only** — no new migration; no Projects-owned rate configuration table.

### Anchor page

- **Extended:** `/dashboard/projects/[projectId]/commercials/budget-forecast` — new section **after** PCCI1 input foundation, **before** the existing “Planned cost basis” block, so assignment inputs and monetary classification sit together.

### Avoiding payroll / payment-run overclaim

- UI and types state explicitly: **monetary forecast foundation**, not final payroll, not payment-run truth; FPBF sums are **plan lines**, not derived staffing cost.

### Intentionally deferred

- Hour/day × rate engines, HR rate hierarchies, scenario staffing monetization, payroll-linked actuals.

## Code

- `src/lib/projects/project-cost-forecast-monetary-foundation-read-model.ts`
- Tests: `src/lib/projects/__tests__/project-cost-forecast-monetary-foundation-read-model.test.ts`

## References

- PCCI1: `docs/projects/PCCI1_PROJECTS_COST_FORECAST_CALENDAR_COST_CENTER_INPUT_FOUNDATION.md`
- PCFF1: `docs/projects/PCFF1_PROJECTS_COST_FORECAST_FOUNDATION.md`
- FPBF1: `docs/finance/FPBF1_FINANCE_PLAN_BUDGET_FOUNDATION.md`

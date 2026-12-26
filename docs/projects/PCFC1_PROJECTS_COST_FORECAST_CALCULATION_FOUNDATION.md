# PCFC1 — Projects Cost Forecast: Calculation Foundation

## Mandatory summary (repo audit)

### Inputs used in the first forecast calculation

- **FPBF1 `finance_plan_budget_lines`** for the selected **FBSL1 scenario** and this **project**: sum of `plan_amount_minor` **by currency**, and **by cost center + currency** (grouping/breakdown only).
- **Scenario context** from the same page/scenario selector already used by PCFF1/PCMR1.

### Inputs contextual only (not in the formula)

- **PCCI1** planning / calendar assignment rows (days, employees, types): **not** multiplied into monetary amounts (no canonical hours or rates in scope).
- **Invoice / revenue context** (PCFF1 finance read-model): **not** part of cost forecast sum.
- **HR payroll / hourly fields, payment runs, AP actuals:** **excluded**.

### Calculation model / formula

- **`PCFC1_FPBF_SCENARIO_SUM`**:  
  `forecast_total[currency] = Σ plan_amount_minor` over all plan lines for `(tenant_id, project_id, scenario_id)`;  
  optional breakdown: same sum **grouped by** `(cost_center_id, currency_code)`.

### Anchor page

- **`/dashboard/projects/[projectId]/commercials/budget-forecast`** — new section **Forecast calculation (PCFC1)** with compact totals, breakdown table, assumptions/exclusions.

### Avoiding payroll / payment-run / AP overclaim

- UI states explicitly: first **plan-based** project cost forecast calculation, **not** payroll truth, not payment-run analytics, not vendor actuals.

### Intentionally deferred

- Assignment × rate monetization, payroll-linked costs, multi-driver engines, persistence of derived forecasts.

## Code

- `src/lib/projects/project-cost-forecast-calculation.ts`
- Tests: `src/lib/projects/__tests__/project-cost-forecast-calculation.test.ts`

## References

- PCMR1: `docs/projects/PCMR1_PROJECTS_COST_FORECAST_MONETARY_RATE_COST_FOUNDATION.md`
- PCCI1: `docs/projects/PCCI1_PROJECTS_COST_FORECAST_CALENDAR_COST_CENTER_INPUT_FOUNDATION.md`
- FPBF1: `docs/finance/FPBF1_FINANCE_PLAN_BUDGET_FOUNDATION.md`

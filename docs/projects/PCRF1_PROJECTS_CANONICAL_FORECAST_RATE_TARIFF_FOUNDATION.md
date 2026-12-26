# PCRF1 — Projects Canonical Forecast Rate Tariff Foundation

## Purpose

Defines the canonical source architecture for project forecast tariff truth:
which existing structures are canonical, which are overrides, fallback context,
legacy leftovers, or excluded — and how later forecast logic should resolve rates.

## Repo Audit Summary

### Candidate structures inspected

| Source | Verdict | Migration status |
|---|---|---|
| `project_cost_forecast_assignment_rate_mappings` (project default) | **Canonical default** | Active |
| `project_cost_forecast_assignment_rate_mappings` (system planning type) | **Canonical override** | Active |
| FPBF1 blended plan amount per assignment day | Fallback context | Active (derived) |
| `system_planning_types` catalog | Classification only | N/A |
| `pay_grades` | Legacy leftover | Fenced off |
| `salary_records` | Legacy leftover | Fenced off |
| `collective_agreements` / `pay_grade_versions` | Legacy leftover | Fenced off |
| `contract_types` pay_type / weekly hours | Excluded | Fenced off |
| Finance actuals / accounts payable | Excluded | Fenced off |

### Architecture decision

- **Canonical default layer**: PCAR1 table (`project_cost_forecast_assignment_rate_mappings`)
  with `mapping_scope = 'project_default'` → one default rate per project.
- **Canonical override layer**: same table with `mapping_scope = 'system_planning_type'`
  → type-specific rate overrides.
- **Fallback context**: FPBF1 blended plan amount ÷ assignment cells → derived,
  not a configured tariff, used only when no canonical row exists.
- **planning_types role**: classification only — no rate fields, serves as
  dimension key for system_planning_type mapping scope but is itself not a
  tariff source.
- **Legacy handling**: HR structures (pay_grades, salary_records,
  collective_agreements, contract_types) exist in the repo schema but are
  **fenced off** from forecast tariff logic. They serve HR/payroll, not project
  steering.

### Canonical rate unit

`minor_per_planning_day_cell` — a BigInt in the configured currency's minor
unit per planning-calendar day cell.

## Implementation Artifacts

| Artifact | Path |
|---|---|
| Typed foundation model | `src/lib/projects/project-cost-forecast-canonical-tariff-foundation.ts` |
| Unit tests | `src/lib/projects/__tests__/project-cost-forecast-canonical-tariff-foundation.test.ts` |
| UI section | `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx` (PCRF1 section) |
| i18n | `src/i18n/messages/{en,de,fr,es,it,nl,pl,ru}.ts` — keys prefixed `projectCostForecast.tariff*` |

## What future forecast work can assume

- All forecast rate/tariff resolution builds exclusively on the PCAR1 table.
- planning_types are classification-only; there is no rate column to read.
- HR/payroll structures are not consumed by project forecast tariff logic.
- FPBF1 blended amounts are fallback context, not configured tariff truth.

## Intentionally Deferred

- Advanced tariff hierarchies (role-based, cost-center-based, validity-period)
- Any link to collective agreements / pay_grade_versions for forecast
- Payroll-linked cost truth
- Complex override engines
- Employee payment-run analytics

## Related Docs

- `docs/projects/PCAR1_PROJECTS_COST_FORECAST_ASSIGNMENT_RATE_MAPPING_FOUNDATION.md`
- `docs/projects/PCAF1_PROJECTS_CANONICAL_ASSIGNMENT_MONETIZATION_FOUNDATION.md`
- `docs/projects/PCFC1_PROJECTS_COST_FORECAST_CALCULATION_FOUNDATION.md`
- `docs/finance/FPBF1_FINANCE_PLAN_BUDGET_FOUNDATION.md`

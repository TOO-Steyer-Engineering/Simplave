# PCCI1 — Projects Cost Forecast: Calendar / Cost Center Input Foundation

## Mandatory summary (repo audit)

### Anchor page

- **Chosen:** `/dashboard/projects/[projectId]/commercials/budget-forecast` (existing **Project cost forecast** / PCFF1 anchor).
- **Why:** Matches JSON preference to extend the existing cost-forecast area; operational planning ownership stays on Planning; this page adds **read-only input visibility** only.

### Inputs used now (truthful)

- **`planning_entries`** filtered by `tenant_id`, `project_id`, `work_date` range: operational calendar cells linked to the project (read-only here).
- **Planning type labels** resolved via `system_planning_types` / `tenant_custom_planning_types` when `type_kind` + ids are present.
- **Employee display names** from `employees.first_name` / `last_name` for rows and for **`project_members`** on the project.
- **Cost centers (partial):** distinct `cost_center_id` + label from **`finance_plan_budget_lines`** (FPBF1) for this project and the **active FBSL1 scenario** selected on the same page — **not** from planning rows (`planning_entries` has no `cost_center_id` in current schema).

### Future hooks / limitations (honest)

- **No monetary conversion** of calendar days into staffing cost; no rates engine; no payroll or payment-run semantics.
- **RLS:** Users may see a **subset** of planning rows (e.g. some roles only see their own cells). Empty tables are **not** proof of “no work planned”.
- **Cost center on planning:** Not in DB today; stronger linkage would be a later schema/product step.

### Schema changes

- **None** for PCCI1 — only reads from existing tables.

### Avoiding payroll / payment-run overclaim

- UI and types state explicitly: **input foundation for later forecast**, not final cost, not payroll, not payment-run truth.

### Deferred to later cost-forecast expansion

- Monetary staffing forecast, rate engines, payroll-linked costs, planning-entry-level cost center, advanced scenarios.

## References

- `src/lib/projects/project-cost-forecast-input-read-model.ts`
- `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx`
- PCFF1: `docs/projects/PCFF1_PROJECTS_COST_FORECAST_FOUNDATION.md`

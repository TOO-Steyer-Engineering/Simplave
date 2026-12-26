# PCAF2 — Projects Assignment Based Forecast Calculation on Canonical Tariff Basis

## Purpose

Implements the first real assignment-based monetary forecast on the canonical tariff
foundation (PCRF1/PCAR1): multiply assignment quantities by canonically resolved
forecast tariffs where truthfully supported, with explicit inclusion/exclusion and
coverage reporting.

## Formula

- **Quantity unit:** `planning_day_cell` — one planning assignment row = one calendar
  day (PCCI1). Quantity per cell for multiplication = **1** (no hours column).
- **Per-cell rate:** resolved in **minor units** of the forecast primary currency via
  PCAR1 priority on `project_cost_forecast_assignment_rate_mappings`, with FPBF1
  blended per assignment day as fallback when allowed (same primary currency only).

```
total_monetized_minor = Σ over cells ( quantity_per_cell × resolved_rate_minor_per_day )
                      = Σ over cells ( 1 × resolved_rate_minor_per_day )
```

Same resolution as `buildAssignmentRateMappingFoundation` / `resolveAssignmentCellToRateMinor`
(PCAR1).

## Included rows

Cells where `resolveAssignmentCellToRateMinor` returns:

- `resolved_system` — configured rate for `system_planning_type`
- `resolved_default` — configured project default rate
- `fallback_blended` — FPBF1 blended plan amount per cell (PCFC1 totals ÷ assignment cell count)

## Excluded from monetary total

- **wrong_currency** — configured mapping exists but currency ≠ forecast primary
  (no silent fallback to another layer for that cell)
- **unresolved** — no system mapping, no project default, no FPBF blended (e.g. no
  scenario, zero plan, or custom type with no applicable mapping)

## Coverage

- `monetized_cell_count` / `total_assignment_cells` → `monetized_share_percent` (0–100, rounded)
- Wrong-currency and unresolved counts shown separately

## Cost center / planning type breakdown

Not included: `planning_entries` have no `cost_center_id`; truthful per-row CC
breakdown from assignments is deferred.

## FBSL1 / scenario

Scenario context flows through FPBF1 plan lines → PCFC1 totals → blended fallback
per cell. No separate tariff row per FBSL1 scenario beyond current plan load.

## Implementation artifacts

| Artifact | Path |
|---|---|
| Calculation service | `src/lib/projects/project-cost-forecast-assignment-based-forecast-calculation.ts` |
| Tariff resolution (shared) | `src/lib/projects/project-cost-forecast-assignment-rate-mapping-foundation.ts` (`resolveAssignmentCellToRateMinor`, …) |
| UI | `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx` |
| Tests | `src/lib/projects/__tests__/project-cost-forecast-assignment-based-forecast-calculation.test.ts` |

## Intentionally deferred

- Per cost-center or per planning-type breakdown from assignment rows
- Scenario-specific tariff configuration beyond FPBF1 context
- Richer staffing monetization, payroll links

## Related docs

- `docs/projects/PCRF1_PROJECTS_CANONICAL_FORECAST_RATE_TARIFF_FOUNDATION.md`
- `docs/projects/PCAR1_PROJECTS_COST_FORECAST_ASSIGNMENT_RATE_MAPPING_FOUNDATION.md`
- `docs/projects/PCFC1_PROJECTS_COST_FORECAST_CALCULATION_FOUNDATION.md`

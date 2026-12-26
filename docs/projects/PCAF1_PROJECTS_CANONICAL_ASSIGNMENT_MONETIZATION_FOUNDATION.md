# PCAF1 — Projects Canonical Assignment Monetization Foundation

## Purpose

This block establishes how assignment-related signals can be converted into trustworthy **planning** monetary context in the Projects cost-forecast strand. It is **not** payroll truth, payment-run truth, Finance actuals, or a full forecast engine.

## Repo audit summary (truthful sources)

| Priority | Source | Support state | Notes |
|----------|--------|---------------|-------|
| 1 | FPBF1 plan budget lines — project + active FBSL1 scenario | **Primary** | Aggregated € basis used by PCFC1 / PCMR1; authoritative for plan € on the project axis. |
| 2 | FPBF1 lines split by cost center | **Fallback** | Contextual allocation; not a per-assignment rate. |
| 3 | Planning calendar cells (`planning_entries` in input window) | **Unsupported** for € | Stable **quantity proxy**: one row per employee-day; **no hours column** in this schema for these rows. |
| 4 | `system_planning_types` / catalog | **Unsupported** | Labels and allowance; no rate columns for forecast €. |
| 5 | HR employment compensation fields | **Excluded** | Exists elsewhere; **not wired** as canonical project forecast rates in Projects. |

**Unresolved (explicit):** per-entry monetization (assignment × internal/role rate) until a **next mapping/rate** foundation provides stable, repo-backed mappings without inventing payroll truth.

## Canonical quantity unit

- **Declared:** `day_assignment_cells_count` — counted planning cells (typically one per employee and calendar day).
- **Honest limit:** Do not treat cell count as billable hours without an explicit mapping block; the repo does not expose canonical hours on these rows in this strand.

## Implementation artifacts

- **Typed model / service:** `src/lib/projects/project-cost-forecast-canonical-assignment-monetization-foundation.ts`
- **UI:** Projects cost-forecast anchor — `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx` (section after PCAD1, before PCMR1 monetary foundation).
- **Read-model support:** `plan_budget_line_count` on `ProjectCostForecastMonetaryFoundation` for readiness display (no new DB migration).

## Intentionally deferred (next small block)

- Stable assignment → rate mapping and optional richer units if the schema gains them.
- Override rules — still without substituting payroll or payment-run analytics.

## Related docs

- PCFF1, PCCI1, PCMR1, PCFC1, PCAD1 (listed in JSON `based_on`).

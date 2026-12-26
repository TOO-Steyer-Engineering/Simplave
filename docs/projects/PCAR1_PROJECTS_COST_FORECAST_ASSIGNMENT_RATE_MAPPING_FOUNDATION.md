# PCAR1 — Projects Cost Forecast Assignment Rate Mapping Foundation

## Repo audit (before implementation)

| Candidate source | Usable as truthful assignment rate? |
|------------------|-------------------------------------|
| `system_planning_types` / `planning_types` | **No** — no rate columns in schema. |
| HR / payroll compensation | **Excluded** — not canonical project forecast rates (PCAF1). |
| FPBF1 plan budget lines | **Yes as fallback context** — aggregate € per project/scenario; can be **blended per assignment day** (plan sum ÷ cell count), explicitly **not** a market or payroll rate. |
| New mapping table | **Yes** — minimal tenant-safe artifact for **forecast-only** € per planning day cell. |

**Canonical quantity unit:** one `planning_entries` row in the project window = **one day cell** (PCCI1/PCAF1). No hours column on these rows.

**Remaining gap after PCAF1:** no persisted place to store optional forecast rates keyed by project (and optionally `system_planning_type`). **Closed in this block** by table `project_cost_forecast_assignment_rate_mappings` plus FPBF1-blended fallback in code.

## Resolution priority (fixed order)

1. Configured row for `system_planning_type` (when entry is `SYSTEM` and `system_type_id` matches, currency = primary preview currency).
2. Configured **project default** row (`mapping_scope = project_default`).
3. **FPBF1 blended** — first FPBF total in scenario ÷ max(1, assignment cell count), same currency as that total.
4. **Unresolved** — e.g. custom planning type with no default and no plan totals.

If a system-type row exists but **currency ≠ primary**, the cell counts as “configured other currency” and does **not** fall through to default in v1 (authoritative configured row).

## Artifacts

| Artifact | Path |
|----------|------|
| Migration | `supabase/migrations/20260430150000_pcar1_project_cost_forecast_assignment_rate_mappings.sql` |
| Read model | `src/lib/projects/project-cost-forecast-assignment-rate-mapping-read-model.ts` |
| Foundation / preview | `src/lib/projects/project-cost-forecast-assignment-rate-mapping-foundation.ts` |
| UI | `src/app/(main)/dashboard/projects/[projectId]/commercials/budget-forecast/page.tsx` (section after PCAF1) |

**RLS:** SELECT for project members (same pattern as FPTRM1); INSERT/UPDATE/DELETE for `projects.manage` or admin/IT roles.

## Intentionally deferred

- Per-`tenant_custom_planning_type` mapping rows (schema supports only system type + default today).
- Rich override hierarchies, payroll-linked truth, payment-run analytics.

## Related

- PCAF1, PCAD1, PCFC1, PCMR1, PCCI1, FPBF1, FBSL1.

/**
 * FPBF0 — Plan / Budget Foundation: Phase-0-Alignment (compile-time scope markers only).
 * No runtime logic; no UI; no migration.
 *
 * @see docs/finance/FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md
 */

/** JSON `options_to_evaluate` id — preferred first foundation cut (alignment §5–6). */
export type PlanBudgetFoundationPhase0OptionId = "A" | "B" | "C";

export const PLAN_BUDGET_FOUNDATION_PHASE0_PREFERRED_OPTION: PlanBudgetFoundationPhase0OptionId = "A";

/**
 * Canonical structural dimensions for Phase 1 foundation (documentation keys).
 * Maps to: period + legal entity (hr_core_legal_entities) + project (public.projects).
 */
export const PLAN_BUDGET_FOUNDATION_PHASE1_CORE_DIMENSION_IDS = [
  "period_month_calendar_aligned",
  "legal_entity_hr_core",
  "project_public_projects",
  "monetary_amount_single_line",
] as const;

export type PlanBudgetFoundationPhase1CoreDimensionId =
  (typeof PLAN_BUDGET_FOUNDATION_PHASE1_CORE_DIMENSION_IDS)[number];

/** Plus / später — do not implement as Phase-1 core without new JSON (alignment §9.2). */
export const PLAN_BUDGET_FOUNDATION_PHASE1_PLUS_OR_LATER_IDS = [
  "value_type_split_revenue_cost",
  "category_cost_type_dimensions",
  "budget_versioning",
  "approval_review_workflow",
  "scenarios_what_if",
  "multi_year_planning",
  "bulk_import_advanced",
  "quarter_year_rollups_only_as_aggregation",
] as const;

/** Out of scope for Plan/Budget foundation Phase 1 (alignment §9.3). */
export const PLAN_BUDGET_FOUNDATION_PHASE1_OUT_OF_SCOPE_IDS = [
  "budget_vs_actual_product_surface",
  "full_planning_platform",
  "forecast_treasury_bi_mix",
  "governance_approval_expansion_in_this_strand",
  "freeform_scenario_engine",
  "implicit_reopen_fsml_or_ffec",
] as const;

export const FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT_DOC =
  "docs/finance/FINANCE_PLAN_BUDGET_FOUNDATION_PHASE0_ALIGNMENT.md" as const;

export const FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT_DOC =
  "docs/finance/FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md" as const;

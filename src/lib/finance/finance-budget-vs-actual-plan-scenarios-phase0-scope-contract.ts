/**
 * FBAS0 — Budget-vs-Ist / Planwerte / Szenarien: Phase-0-Alignment (compile-time Scope-Marker only).
 * No runtime logic; no UI; no migration.
 *
 * @see docs/finance/FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md
 */

/** JSON `options_to_evaluate` id — preferred first cut (alignment §5). */
export type BudgetVsActualPlanScenariosPhase0OptionId = "A" | "B" | "C";

export const BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_PREFERRED_OPTION: BudgetVsActualPlanScenariosPhase0OptionId = "A";

/** Phase-1 Basic/Core scope markers (alignment §6.1) — documentation keys, not UI strings. */
export const BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE1_BASIC_SCOPE_IDS = [
  "narrow_compare_only_where_plan_and_actual_exist",
  "few_metrics_or_axes",
  "read_only_or_minimal_when_plan_exists",
  "explicit_provenance_and_limits",
  "no_duplicate_steering_or_ffec_logic",
  "separate_from_expected_cash_flows_foundation",
] as const;

export type BudgetVsActualPlanScenariosPhase1BasicScopeId =
  (typeof BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE1_BASIC_SCOPE_IDS)[number];

/** Plus / später — do not implement as Phase-1 core without new JSON (alignment §6.2). */
export const BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE1_PLUS_OR_LATER_IDS = [
  "rich_plan_value_capture",
  "multidimensional_scenarios",
  "what_if_logic",
  "budget_plan_versioning",
  "extended_variance_analysis",
  "controlling_management_comments",
  "multi_entity_cost_center_extensions",
] as const;

/** Out of scope for Phase 1 (alignment §6.3). */
export const BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE1_OUT_OF_SCOPE_IDS = [
  "full_planning_platform",
  "freeform_scenario_engine",
  "treasury_liquidity_planning_suite",
  "global_bi_analytics_platform",
  "reopen_fsml_or_ffec_core",
  "governance_approval_compliance_extension_in_this_strand",
  "migrations_or_new_core_models_without_alignment_proof",
] as const;

export const FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT_DOC =
  "docs/finance/FINANCE_BUDGET_VS_ACTUAL_PLAN_SCENARIOS_PHASE0_ALIGNMENT.md" as const;

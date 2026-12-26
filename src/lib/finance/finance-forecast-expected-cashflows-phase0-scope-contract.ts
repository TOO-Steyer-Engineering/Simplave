/**
 * FFEC0 — Phase-0-Alignment: compile-time scope markers only.
 * No runtime forecast logic; no UI; no parallel management architecture.
 *
 * @see docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md
 */

/** JSON `options_to_evaluate` id — preferred first forecast cut (alignment §4–5). */
export type ForecastExpectedCashflowsPhase0OptionId = "A" | "B" | "C";

export const FORECAST_EXPECTED_CASHFLOWS_PHASE0_PREFERRED_OPTION: ForecastExpectedCashflowsPhase0OptionId = "A";

/** Phase-1 Basic/Core scope markers (alignment §8.1) — documentation keys, not UI strings. */
export const FORECAST_EXPECTED_CASHFLOWS_PHASE1_BASIC_SCOPE_IDS = [
  "forecast_core_expected_inflows_outflows",
  "repo_near_finance_sources_only",
  "time_aggregation_simple_buckets",
  "explicit_expected_not_budget",
  "separate_inflows_and_outflows",
  "deep_links_to_operational_surfaces",
] as const;

export type ForecastExpectedCashflowsPhase1BasicScopeId =
  (typeof FORECAST_EXPECTED_CASHFLOWS_PHASE1_BASIC_SCOPE_IDS)[number];

/** Plus / später — do not implement as Phase-1 core without new JSON (alignment §8.2). */
export const FORECAST_EXPECTED_CASHFLOWS_PHASE1_PLUS_OR_LATER_IDS = [
  "probability_models",
  "manual_forecast_overrides",
  "scenarios_best_worst_expected",
  "budget_vs_actual_links",
  "treasury_extended_liquidity_planning",
  "multi_entity_forecast_extensions",
  "saved_forecast_views",
] as const;

/** Out of scope for Phase 1 (alignment §8.3). */
export const FORECAST_EXPECTED_CASHFLOWS_PHASE1_OUT_OF_SCOPE_IDS = [
  "budget_vs_actual_core",
  "annual_planning_financial_planning_core",
  "global_bi_analytics_platform",
  "governance_approval_auditability_extension",
  "second_executive_steering_main_architecture",
  "generic_treasury_suite",
  "freeform_scenario_engine",
] as const;

export const FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT_DOC =
  "docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE0_ALIGNMENT.md" as const;

export const FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION_DOC =
  "docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md" as const;

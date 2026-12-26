/**
 * Phase-0-Alignment — compile-time scope markers only.
 * No runtime steering behavior; no parallel KPI architecture.
 *
 * @see docs/finance/FINANCE_STEERING_MANAGEMENT_LAYER_PHASE0_ALIGNMENT.md
 */

/** JSON `scope_options` id — preferred first steering layer cut (alignment doc §5). */
export type SteeringManagementLayerPhase0PreferredOptionId = "A" | "B" | "C";

export const STEERING_MANAGEMENT_LAYER_PHASE0_PREFERRED_OPTION: SteeringManagementLayerPhase0PreferredOptionId = "A";

/** Phase-1 Basic/Core concepts from alignment JSON §6.1 (documentation keys, not UI strings). */
export const STEERING_MANAGEMENT_LAYER_PHASE1_BASIC_SCOPE_IDS = [
  "central_steering_surface",
  "kpi_bar_from_existing_sources",
  "single_trend_compare_panel",
  "global_base_filters_minimal",
  "few_management_modules_ar_ap_cash",
  "deep_links_to_operational_screens",
] as const;

export type SteeringManagementLayerPhase1BasicScopeId =
  (typeof STEERING_MANAGEMENT_LAYER_PHASE1_BASIC_SCOPE_IDS)[number];

/** Explicitly Plus/later — do not implement as Phase-1 core without new JSON (alignment §6.2). */
export const STEERING_MANAGEMENT_LAYER_PHASE1_PLUS_OR_LATER_IDS = [
  "saved_steering_views",
  "extended_project_customer_entity_filters",
  "multi_level_drilldowns",
  "forecast_expected_streams_as_core",
  "budget_vs_actual",
  "scenarios_plan_values",
  "extended_reporting_export_variants",
  "multi_company_entity_beyond_phase1",
] as const;

/** Out of scope for Phase 1 (alignment §6.3). */
/** FSML1 umgesetzt: siehe `docs/finance/FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md` und Route `central-steering`. */
export const STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION_DOC =
  "docs/finance/FINANCE_STEERING_MANAGEMENT_LAYER_PHASE1_IMPLEMENTATION.md" as const;

export const STEERING_MANAGEMENT_LAYER_PHASE1_OUT_OF_SCOPE_IDS = [
  "rebuild_operational_receivables_ap_workflows",
  "new_governance_compliance_approval_block",
  "global_reporting_platform_or_bi",
  "forecast_as_full_phase1_core",
  "budgeting_controlling_system_beyond_hook",
  "generic_meta_hub_without_steering_logic",
] as const;

import { describe, expect, it } from "vitest";
import {
  classifyOutflowTimeSeriesMetric,
  evaluateOutflowSeriesAxisGranularityPolicy,
  evaluateOutflowSeriesBucketReadiness,
  evaluateOutflowSeriesConceptConflation,
  evaluateOutflowSeriesMixedCurrencySeriesGuard,
  evaluateOutflowSeriesMultiCurrencySum,
  evaluateOutflowSeriesScopeCompletenessClaim,
  expenseRecordedMustNotBeCondensedIntoExecutedOutflow,
  FIRST_OUTFLOW_SERIES_METRIC_CANDIDATE,
  outflowSeriesBucketContractForExecuted,
} from "../finance-outflow-time-series-foundation";
import {
  classifyExpectationConceptLayer,
  classifyExpectedForecastFoundationTier,
  evaluateExpectedFoundationScopeClaim,
  evaluateExpectationMixedCurrencySum,
  evaluateForecastTerminologyGuard,
  evaluateObservedContractMustNotBeForecastLabeled,
  expectationTimeAxisForContract,
  expectationTimeAxisPairMismatches,
  expectationTimeAxisRequiresUncertaintyCopy,
  getExpectedMetricContract,
  isForecastProperInProductScope,
} from "../finance-expected-forecast-foundation";
import {
  evaluateManagementCondensationIntent,
  evaluateManagementFilterContextClaim,
  isProhibitedManagementConceptId,
  MANAGEMENT_ENTRY_ROUTE_PRIORITY,
  MANAGEMENT_LAYER_IA_RULES,
  MANAGEMENT_NAVIGATION_IA_PRINCIPLES,
  managementLayerFilterSurfaceRole,
  managementModuleSurfaceDescriptor,
  managementModuleSurfaceLevelForRoute,
} from "../finance-management-layer-foundation";
import { FINANCE_VERTICAL_CORE_ORDER } from "../finance-core-nav";
import { isGranularityAllowedForTrendMetric } from "../finance-trend-comparison-foundation";
import { Routes } from "@/lib/routes";

describe("finance-gap-closure-foundation bundle", () => {
  describe("outflow series", () => {
    it("first candidate is cash_out_executed", () => {
      expect(FIRST_OUTFLOW_SERIES_METRIC_CANDIDATE).toBe("cash_out_executed");
    });

    it("executed bucket contract uses executed_at and Monday UTC week alignment", () => {
      const c = outflowSeriesBucketContractForExecuted();
      expect(c.timeAnchor).toBe("executed_at");
      expect(c.weekBucketStartsMondayUtc).toBe(true);
    });

    it("evaluateOutflowSeriesBucketReadiness allows executed only", () => {
      const ok = evaluateOutflowSeriesBucketReadiness("cash_out_executed", "week");
      expect(ok.allowed).toBe(true);
      const bad = evaluateOutflowSeriesBucketReadiness("planned_outflow", "week");
      expect(bad.allowed).toBe(false);
    });

    it("trend foundation aligns cash_out_executed granularity with outflow axis policy (executed buckets)", () => {
      expect(isGranularityAllowedForTrendMetric("cash_out_executed", "week").allowed).toBe(true);
      expect(isGranularityAllowedForTrendMetric("cash_out_executed", "month").allowed).toBe(true);
      expect(isGranularityAllowedForTrendMetric("cash_out_executed", "day").allowed).toBe(true);
      expect(isGranularityAllowedForTrendMetric("planned_outflow", "week").allowed).toBe(false);
      expect(isGranularityAllowedForTrendMetric("expenses_recorded", "month").allowed).toBe(false);
    });

    it("mixed currency sums are forbidden without partition", () => {
      expect(evaluateOutflowSeriesMultiCurrencySum(["EUR", "USD"]).allowed).toBe(false);
      expect(evaluateOutflowSeriesMultiCurrencySum(["EUR", "EUR"]).allowed).toBe(true);
    });

    it("expense must not condense into executed outflow", () => {
      expect(expenseRecordedMustNotBeCondensedIntoExecutedOutflow().forbidden).toBe(true);
    });

    it("classifies three outflow metrics into tiers", () => {
      expect(classifyOutflowTimeSeriesMetric("cash_out_executed").tier).toBe("series_foundation_ready");
      expect(classifyOutflowTimeSeriesMetric("planned_outflow").tier).toBe("restricted_window_only");
      expect(classifyOutflowTimeSeriesMetric("expenses_recorded").tier).toBe("not_recommended_for_central_series");
    });

    it("axis/granularity policy: only executed may have foundation buckets", () => {
      expect(
        evaluateOutflowSeriesAxisGranularityPolicy("cash_out_executed", "week").foundationBucketAllowed
      ).toBe(true);
      expect(
        evaluateOutflowSeriesAxisGranularityPolicy("planned_outflow", "week").foundationBucketAllowed
      ).toBe(false);
      expect(
        evaluateOutflowSeriesAxisGranularityPolicy("expenses_recorded", "month").foundationBucketAllowed
      ).toBe(false);
    });

    it("rejects implying full bank cash-out coverage", () => {
      expect(evaluateOutflowSeriesScopeCompletenessClaim("implies_all_bank_cash_out").valid).toBe(false);
      expect(evaluateOutflowSeriesScopeCompletenessClaim("vendor_run_executed_only").valid).toBe(true);
    });

    it("mixed currency guard matches sum policy", () => {
      expect(evaluateOutflowSeriesMixedCurrencySeriesGuard(["EUR", "USD"]).allowed).toBe(
        evaluateOutflowSeriesMultiCurrencySum(["EUR", "USD"]).allowed
      );
    });

    it("forbids conflating distinct outflow concepts on one series", () => {
      expect(evaluateOutflowSeriesConceptConflation("expenses_recorded", "cash_out_executed").forbidden).toBe(
        true
      );
      expect(evaluateOutflowSeriesConceptConflation("planned_outflow", "cash_out_executed").forbidden).toBe(true);
      expect(evaluateOutflowSeriesConceptConflation("cash_out_executed", "cash_out_executed").forbidden).toBe(
        false
      );
    });
  });

  describe("expected vs forecast", () => {
    it("forecast proper not in product scope", () => {
      expect(isForecastProperInProductScope()).toBe(false);
    });

    it("due window nuance requires boundary communication", () => {
      const x = classifyExpectationConceptLayer("due_date_open_balance_window");
      expect(x.layer).toBe("expected_nuance");
      expect(x.requiresBoundaryCommunication).toBe(true);
    });

    it("expected metric contracts expose uncertainty flags and foundation tier", () => {
      const c = getExpectedMetricContract("expected_ap_due_window_open_amounts");
      expect(c.requiresNoDueDateDisclaimer).toBe(true);
      expect(c.requiresMultiCurrencyDisclaimer).toBe(true);
      expect(c.foundationTier).toBe("expected_candidate");
      expect(classifyExpectedForecastFoundationTier("expected_planned_outflow_process_window")).toBe(
        "expected_limited"
      );
      expect(classifyExpectedForecastFoundationTier("observed_cash_in_reference")).toBe("forecast_not_supported");
    });

    it("expectation time axes require copy except observed movement", () => {
      expect(expectationTimeAxisRequiresUncertaintyCopy("calendar_due_date")).toBe(true);
      expect(expectationTimeAxisRequiresUncertaintyCopy("movement_window_executed_or_paid")).toBe(false);
    });

    it("time axis per contract is typed and differs across nuance families", () => {
      expect(expectationTimeAxisForContract("expected_ar_due_window_open_amounts")).toBe("calendar_due_date");
      expect(expectationTimeAxisForContract("expected_planned_outflow_process_window")).toBe(
        "process_window_created_at"
      );
      expect(expectationTimeAxisForContract("observed_executed_outflow_reference")).toBe(
        "movement_window_executed_or_paid"
      );
      expect(
        expectationTimeAxisPairMismatches("expected_ar_due_window_open_amounts", "observed_cash_in_reference")
      ).toBe(true);
    });

    it("forecast terminology guard rejects overstretched labels", () => {
      expect(evaluateForecastTerminologyGuard({ kind: "labels_product_as_forecast_engine" }).allowed).toBe(
        false
      );
      expect(evaluateForecastTerminologyGuard({ kind: "labels_due_slice_as_predicted_cash_date" }).allowed).toBe(
        false
      );
      expect(evaluateForecastTerminologyGuard({ kind: "neutral_expected_nuance_copy" }).allowed).toBe(true);
      expect(
        evaluateForecastTerminologyGuard({ kind: "implies_guaranteed_cash_timing_from_due_or_open" }).allowed
      ).toBe(false);
      expect(
        evaluateForecastTerminologyGuard({ kind: "labels_observed_movement_as_forecast_or_scenario" }).allowed
      ).toBe(false);
      expect(evaluateForecastTerminologyGuard({ kind: "implies_canonical_forecast_engine_in_repo" }).allowed).toBe(
        false
      );
    });

    it("mixed currency requires partition for expected-near sums", () => {
      expect(evaluateExpectationMixedCurrencySum(["EUR", "CHF"]).allowed).toBe(false);
      expect(evaluateExpectationMixedCurrencySum(["EUR"]).allowed).toBe(true);
    });

    it("scope claims reject forecast-engine pretense", () => {
      expect(evaluateExpectedFoundationScopeClaim("implies_repo_has_forecast_engine").valid).toBe(false);
      expect(evaluateExpectedFoundationScopeClaim("planned_outflow_created_at_process_only").valid).toBe(true);
    });

    it("observed contracts must not use forecast/expected-engine headline", () => {
      expect(
        evaluateObservedContractMustNotBeForecastLabeled("observed_cash_in_reference", "observed_reference_copy")
          .forbidden
      ).toBe(false);
      expect(
        evaluateObservedContractMustNotBeForecastLabeled(
          "observed_executed_outflow_reference",
          "forecast_or_expected_cash_flow_headline"
        ).forbidden
      ).toBe(true);
      expect(
        evaluateObservedContractMustNotBeForecastLabeled("expected_ar_due_window_open_amounts", "observed_reference_copy")
          .forbidden
      ).toBe(false);
    });
  });

  describe("management layer", () => {
    it("prohibited concept ids", () => {
      expect(isProhibitedManagementConceptId("working_capital")).toBe(true);
      expect(isProhibitedManagementConceptId("open_items")).toBe(false);
    });

    it("cross-domain net condensation forbidden", () => {
      expect(
        evaluateManagementCondensationIntent({ kind: "aggregated_cross_domain_net_balance" }).allowed
      ).toBe(false);
      expect(evaluateManagementCondensationIntent({ kind: "navigation_and_boundary_copy_only" }).allowed).toBe(
        true
      );
    });

    it("forbids collapsing phase2 comparisons into single management truth", () => {
      expect(
        evaluateManagementCondensationIntent({ kind: "phase2_comparison_reframed_as_single_management_truth" })
          .allowed
      ).toBe(false);
    });

    it("forbids prohibited concept headlines", () => {
      expect(
        evaluateManagementCondensationIntent({
          kind: "prohibited_concept_headline",
          conceptId: "working_capital",
        }).allowed
      ).toBe(false);
    });

    it("management entry priority matches finance core order", () => {
      expect(MANAGEMENT_ENTRY_ROUTE_PRIORITY[0]).toBe(Routes.finance.root);
      expect(MANAGEMENT_ENTRY_ROUTE_PRIORITY[1]).toBe(Routes.finance.steering);
      expect(MANAGEMENT_ENTRY_ROUTE_PRIORITY).toHaveLength(2);
      expect(MANAGEMENT_ENTRY_ROUTE_PRIORITY).toEqual(FINANCE_VERTICAL_CORE_ORDER);
    });

    it("management reuses filter surface roles", () => {
      expect(managementLayerFilterSurfaceRole("as_of")).toBe("global_coordination");
      expect(managementLayerFilterSurfaceRole("customer")).toBe("module_only");
    });

    it("rejects pseudo-global filter claim for module-only keys", () => {
      expect(
        evaluateManagementFilterContextClaim({
          key: "customer",
          claimAppliesFinanceManagementWide: true,
        }).allowed
      ).toBe(false);
      expect(
        evaluateManagementFilterContextClaim({
          key: "as_of",
          claimAppliesFinanceManagementWide: true,
        }).allowed
      ).toBe(true);
    });

    it("surface level maps roles to IA tiers", () => {
      expect(managementModuleSurfaceLevelForRoute(Routes.finance.steering)).toBe("top_level_primary");
      expect(managementModuleSurfaceLevelForRoute(Routes.finance.openItems)).toBe("linked_drilldown_only");
    });

    it("surface descriptor encodes top-level rules per role", () => {
      expect(managementModuleSurfaceDescriptor(Routes.finance.steering).topLevelTauglich).toBe(true);
      expect(managementModuleSurfaceDescriptor(Routes.finance.root).topLevelTauglich).toBe(true);
      expect(managementModuleSurfaceDescriptor(Routes.finance.openItems).topLevelTauglich).toBe(false);
    });

    it("IA rules bundle documents nav constraints", () => {
      expect(MANAGEMENT_LAYER_IA_RULES.length).toBeGreaterThan(0);
      expect(MANAGEMENT_NAVIGATION_IA_PRINCIPLES.length).toBeGreaterThan(0);
    });
  });
});

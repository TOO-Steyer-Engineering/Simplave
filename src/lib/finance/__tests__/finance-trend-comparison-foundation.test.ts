import { describe, expect, it } from "vitest";
import {
  ALL_COMPARISON_PAIR_IDS,
  ALL_FINANCE_TREND_METRIC_IDS,
  classifyTrendReadiness,
  evaluateComparisonPair,
  filterModuleDomains,
  filterSurfaceRole,
  isForbiddenTrendAxisPair,
  isGranularityAllowedForTrendMetric,
  PANEL_MODULE_PREREQUISITES,
  snapshotVersusMovementAxisConflict,
  timeAxisForMetricKind,
} from "../finance-trend-comparison-foundation";
import { evaluateOutflowSeriesAxisGranularityPolicy } from "../finance-outflow-time-series-foundation";

describe("finance-trend-comparison-foundation", () => {
  it("classifyTrendReadiness: cash_in is trend_ready", () => {
    const c = classifyTrendReadiness("cash_in_executed");
    expect(c.readiness).toBe("trend_ready");
    expect(c.kind).toBe("executed_movement");
  });

  it("classifyTrendReadiness: net movement is trend_not_recommended", () => {
    const c = classifyTrendReadiness("net_cash_movement_arbitrary");
    expect(c.readiness).toBe("trend_not_recommended");
  });

  it("classifyTrendReadiness: AR/AP stock are trend_limited", () => {
    expect(classifyTrendReadiness("ar_open_balance").readiness).toBe("trend_limited");
    expect(classifyTrendReadiness("ap_open_balance").readiness).toBe("trend_limited");
  });

  it("ALL_FINANCE_TREND_METRIC_IDS covers all keys", () => {
    expect(ALL_FINANCE_TREND_METRIC_IDS.length).toBeGreaterThanOrEqual(9);
  });

  it("evaluateComparisonPair: receivables_vs_liabilities is allowed with boundary", () => {
    const e = evaluateComparisonPair("receivables_vs_liabilities");
    expect(e.allowance).toBe("allowed");
    expect(e.requiresBoundaryCommunication).toBe(true);
  });

  it("evaluateComparisonPair: planned vs executed is restricted", () => {
    const e = evaluateComparisonPair("planned_outflow_vs_executed_outflow");
    expect(e.allowance).toBe("restricted");
  });

  it("ALL_COMPARISON_PAIR_IDS has five pairs", () => {
    expect(ALL_COMPARISON_PAIR_IDS).toHaveLength(5);
  });

  it("isForbiddenTrendAxisPair blocks snapshot with movement", () => {
    expect(isForbiddenTrendAxisPair("stock_snapshot", "executed_movement")).toBe(true);
    expect(isForbiddenTrendAxisPair("stock_snapshot", "stock_snapshot")).toBe(false);
  });

  it("isForbiddenTrendAxisPair blocks expense evidence with executed movement on same axis", () => {
    expect(isForbiddenTrendAxisPair("evidence_expense", "executed_movement")).toBe(true);
  });

  it("isGranularityAllowedForTrendMetric: cash_in week/month allowed, day not", () => {
    expect(isGranularityAllowedForTrendMetric("cash_in_executed", "week").allowed).toBe(true);
    expect(isGranularityAllowedForTrendMetric("cash_in_executed", "month").allowed).toBe(true);
    expect(isGranularityAllowedForTrendMetric("cash_in_executed", "day").allowed).toBe(false);
  });

  it("isGranularityAllowedForTrendMetric: snapshot metrics not rolling buckets", () => {
    expect(isGranularityAllowedForTrendMetric("ar_open_balance", "month").allowed).toBe(false);
  });

  it("isGranularityAllowedForTrendMetric: cash_out_executed matches outflow executed bucket policy", () => {
    expect(isGranularityAllowedForTrendMetric("cash_out_executed", "day").allowed).toBe(true);
    expect(isGranularityAllowedForTrendMetric("cash_out_executed", "week").allowed).toBe(true);
    expect(isGranularityAllowedForTrendMetric("cash_out_executed", "month").allowed).toBe(true);
    for (const g of ["day", "week", "month"] as const) {
      const trend = isGranularityAllowedForTrendMetric("cash_out_executed", g);
      const axis = evaluateOutflowSeriesAxisGranularityPolicy("cash_out_executed", g);
      expect(trend.allowed).toBe(axis.foundationBucketAllowed);
    }
  });

  it("isGranularityAllowedForTrendMetric: planned_outflow and expenses_recorded not central trend series", () => {
    expect(isGranularityAllowedForTrendMetric("planned_outflow", "week").allowed).toBe(false);
    expect(isGranularityAllowedForTrendMetric("expenses_recorded", "month").allowed).toBe(false);
  });

  it("timeAxisForMetricKind", () => {
    expect(timeAxisForMetricKind("stock_snapshot")).toBe("snapshot_as_of");
    expect(timeAxisForMetricKind("executed_movement")).toBe("movement_window");
  });

  it("snapshotVersusMovementAxisConflict", () => {
    expect(snapshotVersusMovementAxisConflict("snapshot_as_of", "movement_window")).toBe(true);
    expect(snapshotVersusMovementAxisConflict("movement_window", "movement_window")).toBe(false);
  });

  it("filterSurfaceRole: as_of and movement_window are global_coordination", () => {
    expect(filterSurfaceRole("as_of")).toBe("global_coordination");
    expect(filterSurfaceRole("movement_window")).toBe("global_coordination");
    expect(filterSurfaceRole("customer")).toBe("module_only");
  });

  it("filterModuleDomains: customer touches ar and cash_in", () => {
    expect(filterModuleDomains("customer").includes("ar")).toBe(true);
    expect(filterModuleDomains("customer").includes("cash_in")).toBe(true);
    expect(filterModuleDomains("vendor").includes("ap")).toBe(true);
  });

  it("PANEL_MODULE_PREREQUISITES is non-empty and comparison module lists pairs", () => {
    expect(PANEL_MODULE_PREREQUISITES.length).toBeGreaterThan(0);
    const comp = PANEL_MODULE_PREREQUISITES.find((p) => p.moduleId === "comparison_block");
    expect(comp?.minimumComparisonRules.length).toBe(5);
  });
});

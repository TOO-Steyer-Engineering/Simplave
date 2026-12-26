/**
 * Finance Trend & Comparison — Foundation (kein Panel-UI).
 * Regeln aus docs/finance/FINANCE_TREND_AND_COMPARISON_PANEL_AUDIT.md und Gap-Closure-JSON.
 * Keine Vermischung von Snapshot-, Bewegungs-, Prozess- und Evidence-Metriken ohne explizite Kennzeichnung.
 */

// ─── Metrik-Typen (fachliche Kategorie) ─────────────────────────────────────

export type FinanceMetricKind =
  | "stock_snapshot"
  | "executed_movement"
  | "process_movement"
  | "evidence_expense"
  | "aging_distribution";

/** Kanonische Trend-Metriken für Klassifikation (keine UI). */
export type FinanceTrendMetricId =
  | "cash_in_executed"
  | "ar_open_balance"
  | "ap_open_balance"
  | "cash_out_executed"
  | "planned_outflow"
  | "expenses_recorded"
  | "ar_aging"
  | "ap_aging"
  | "net_cash_movement_arbitrary";

// ─── Trend-Readiness (ftg_01) ───────────────────────────────────────────────

export type TrendReadiness = "trend_ready" | "trend_limited" | "trend_not_recommended";

export type TrendClassification = {
  readonly metricId: FinanceTrendMetricId;
  readonly readiness: TrendReadiness;
  readonly kind: FinanceMetricKind;
  /** Stabiler Schlüssel für Doku/Tests (kein UI-String). */
  readonly reasonCode: string;
};

const TREND_CLASS: Record<FinanceTrendMetricId, Omit<TrendClassification, "metricId">> = {
  cash_in_executed: {
    readiness: "trend_ready",
    kind: "executed_movement",
    reasonCode: "paid_at_buckets_implemented_finance_steering_week_month",
  },
  ar_open_balance: {
    readiness: "trend_limited",
    kind: "stock_snapshot",
    reasonCode: "snapshot_per_as_of_no_central_timeseries_service",
  },
  ap_open_balance: {
    readiness: "trend_limited",
    kind: "stock_snapshot",
    reasonCode: "snapshot_per_as_of_no_central_timeseries_service",
  },
  cash_out_executed: {
    readiness: "trend_limited",
    kind: "executed_movement",
    reasonCode:
      "executed_at_bucket_series_via_finance_outflow_time_series_loader_not_central_steering_like_cash_in",
  },
  planned_outflow: {
    readiness: "trend_limited",
    kind: "process_movement",
    reasonCode: "created_at_asymmetric_to_executed_labels_required",
  },
  expenses_recorded: {
    readiness: "trend_limited",
    kind: "evidence_expense",
    reasonCode: "expense_date_not_bank_execution",
  },
  ar_aging: {
    readiness: "trend_limited",
    kind: "aging_distribution",
    reasonCode: "bucket_snapshot_semantics_not_identical_to_ap",
  },
  ap_aging: {
    readiness: "trend_limited",
    kind: "aging_distribution",
    reasonCode: "bucket_snapshot_semantics_not_identical_to_ar",
  },
  net_cash_movement_arbitrary: {
    readiness: "trend_not_recommended",
    kind: "executed_movement",
    reasonCode: "net_in_minus_out_forbidden_by_product_docs",
  },
};

export function classifyTrendReadiness(metricId: FinanceTrendMetricId): TrendClassification {
  const c = TREND_CLASS[metricId];
  return { metricId, ...c };
}

/** Alle klassifizierbaren Metrik-IDs (Tests / Iteration). */
export const ALL_FINANCE_TREND_METRIC_IDS: readonly FinanceTrendMetricId[] = Object.keys(
  TREND_CLASS
) as FinanceTrendMetricId[];

// ─── Vergleichspaare (ftg_02) ───────────────────────────────────────────────

export type ComparisonPairId =
  | "receivables_vs_liabilities"
  | "cash_in_vs_cash_out"
  | "planned_outflow_vs_executed_outflow"
  | "expenses_vs_executed_outflow"
  | "aging_ar_vs_ap";

export type ComparisonAllowance = "allowed" | "restricted" | "forbidden";

export type ComparisonPairEvaluation = {
  readonly pairId: ComparisonPairId;
  readonly allowance: ComparisonAllowance;
  /** UI muss Grenzen explizit kommunizieren (Multi-Currency, Asymmetrie, Semantik). */
  readonly requiresBoundaryCommunication: boolean;
  readonly reasonCode: string;
};

const COMPARISON_PAIR: Record<ComparisonPairId, Omit<ComparisonPairEvaluation, "pairId">> = {
  receivables_vs_liabilities: {
    allowance: "allowed",
    requiresBoundaryCommunication: true,
    reasonCode: "stock_side_by_side_multi_currency_and_aging_semantics",
  },
  cash_in_vs_cash_out: {
    allowance: "allowed",
    requiresBoundaryCommunication: true,
    reasonCode: "movement_juxtaposition_not_bank_complete_no_net_kpi",
  },
  planned_outflow_vs_executed_outflow: {
    allowance: "restricted",
    requiresBoundaryCommunication: true,
    reasonCode: "different_time_anchors_created_at_vs_executed_at",
  },
  expenses_vs_executed_outflow: {
    allowance: "restricted",
    requiresBoundaryCommunication: true,
    reasonCode: "expense_evidence_not_executed_vendor_cash_out",
  },
  aging_ar_vs_ap: {
    allowance: "restricted",
    requiresBoundaryCommunication: true,
    reasonCode: "same_bucket_labels_different_semantics",
  },
};

export function evaluateComparisonPair(pairId: ComparisonPairId): ComparisonPairEvaluation {
  const e = COMPARISON_PAIR[pairId];
  return { pairId, ...e };
}

export const ALL_COMPARISON_PAIR_IDS: readonly ComparisonPairId[] = Object.keys(
  COMPARISON_PAIR
) as ComparisonPairId[];

/**
 * Verbotene Roh-Kombination: zwei Metrik-Kategorien auf **einer** gemeinsamen Trendachse ohne Trennung.
 * (Foundation-Guard; ersetzt keine UI.)
 */
export function isForbiddenTrendAxisPair(
  a: FinanceMetricKind,
  b: FinanceMetricKind
): boolean {
  if (a === b) return false;
  const mixingSnapshotWithMovement =
    (a === "stock_snapshot" && (b === "executed_movement" || b === "process_movement")) ||
    (b === "stock_snapshot" && (a === "executed_movement" || a === "process_movement"));
  if (mixingSnapshotWithMovement) return true;
  const mixingEvidenceWithExecution =
    (a === "evidence_expense" && b === "executed_movement") ||
    (b === "evidence_expense" && a === "executed_movement");
  if (mixingEvidenceWithExecution) return true;
  return false;
}

// ─── Zeitachse & Granularität (ftg_03) ──────────────────────────────────────

export type TimeAxisKind = "snapshot_as_of" | "movement_window";

export type TrendSeriesGranularity = "day" | "week" | "month";

export type GranularityEvaluation = {
  readonly metricId: FinanceTrendMetricId;
  readonly granularity: TrendSeriesGranularity;
  readonly allowed: boolean;
  readonly reasonCode: string;
};

/** Repo: Cash-In-Trend nur Woche/Monat (`finance-steering.ts`); Tag nicht implementiert. */
export function isGranularityAllowedForTrendMetric(
  metricId: FinanceTrendMetricId,
  granularity: TrendSeriesGranularity
): GranularityEvaluation {
  if (metricId === "cash_in_executed") {
    if (granularity === "day") {
      return {
        metricId,
        granularity,
        allowed: false,
        reasonCode: "cash_in_trend_day_buckets_not_implemented_use_week_month",
      };
    }
    return { metricId, granularity, allowed: true, reasonCode: "matches_finance_steering_grains" };
  }

  if (
    metricId === "ar_open_balance" ||
    metricId === "ap_open_balance" ||
    metricId === "ar_aging" ||
    metricId === "ap_aging"
  ) {
    return {
      metricId,
      granularity,
      allowed: false,
      reasonCode: "snapshot_or_aging_not_rolling_bucket_series_use_sequence_of_as_of_queries",
    };
  }

  if (metricId === "cash_out_executed") {
    // Ausgerichtet mit evaluateOutflowSeriesAxisGranularityPolicy (finance-outflow-time-series-foundation):
    // vendor_payment_run_items nach executed_at, finance-outflow-time-series-loader — kein Import hier (Zirkelvermeidung).
    return {
      metricId,
      granularity,
      allowed: true,
      reasonCode:
        "aligned_outflow_executed_at_bucket_series_day_week_month_utc_week_starts_monday_matches_outflow_policy",
    };
  }

  if (metricId === "planned_outflow") {
    return {
      metricId,
      granularity,
      allowed: false,
      reasonCode: "planned_created_at_not_first_central_series_use_window_sums_with_boundary_copy",
    };
  }

  if (metricId === "expenses_recorded") {
    return {
      metricId,
      granularity,
      allowed: false,
      reasonCode: "expenses_recorded_not_central_outflow_series_evidence_expense_domain",
    };
  }

  return {
    metricId,
    granularity,
    allowed: false,
    reasonCode: "metric_not_recommended_for_trend_series",
  };
}

export function timeAxisForMetricKind(kind: FinanceMetricKind): TimeAxisKind {
  if (kind === "stock_snapshot" || kind === "aging_distribution") return "snapshot_as_of";
  return "movement_window";
}

export function snapshotVersusMovementAxisConflict(
  axisA: TimeAxisKind,
  axisB: TimeAxisKind
): boolean {
  return axisA !== axisB;
}

// ─── Filter & Kontext (ftg_04) ─────────────────────────────────────────────

export type FinancePanelFilterKey =
  | "as_of"
  | "movement_window"
  | "customer"
  | "vendor"
  | "legal_entity"
  | "ap_status";

/**
 * `global_coordination`: gleicher URL-/Steering-Kontext für mehrere Module (Semantik trotzdem modulspezifisch).
 * `module_only`: nur klar benannte Domänen — kein „globaler“ KPI ohne Label.
 */
export type FilterSurfaceRole = "global_coordination" | "module_only";

export function filterSurfaceRole(key: FinancePanelFilterKey): FilterSurfaceRole {
  if (key === "as_of" || key === "movement_window") return "global_coordination";
  return "module_only";
}

/** Welche Domänen ein modul-spezifischer Filter höchstens mittrifft (Doku/Tests). */
export type ModuleDomain = "ar" | "ap" | "cash_in" | "vendor_runs" | "expenses";

export function filterModuleDomains(key: FinancePanelFilterKey): readonly ModuleDomain[] {
  switch (key) {
    case "customer":
      return ["ar", "cash_in"];
    case "vendor":
    case "legal_entity":
    case "ap_status":
      return ["ap", "vendor_runs", "expenses"];
    case "as_of":
      return ["ar", "ap"];
    case "movement_window":
      return ["cash_in", "vendor_runs", "expenses"];
    default:
      return [];
  }
}

// ─── Panel-Modul-Vorbedingungen (ftg_05) — deklarativ, testbar ───────────────

export type PanelModuleId =
  | "kpi_snapshot_strip"
  | "large_trend_panel"
  | "comparison_block"
  | "aging_dual_view"
  | "context_filters"
  | "drilldown_strip";

export type PanelModulePrerequisite = {
  readonly moduleId: PanelModuleId;
  readonly summary: string;
  readonly requiresTrendFoundation: boolean;
  readonly requiresSnapshotAsOf: boolean;
  readonly requiresMovementWindow: boolean;
  readonly minimumComparisonRules: readonly ComparisonPairId[];
};

export const PANEL_MODULE_PREREQUISITES: readonly PanelModulePrerequisite[] = [
  {
    moduleId: "kpi_snapshot_strip",
    summary: "Stichtags-KPIs AR/AP; keine Vermischung mit Bewegungsfenster auf derselben Achse.",
    requiresTrendFoundation: false,
    requiresSnapshotAsOf: true,
    requiresMovementWindow: false,
    minimumComparisonRules: [],
  },
  {
    moduleId: "large_trend_panel",
    summary: "Nur Metriken mit trend_ready oder klar dokumentierter trend_limited-Serie; Cash-In zuerst.",
    requiresTrendFoundation: true,
    requiresSnapshotAsOf: false,
    requiresMovementWindow: true,
    minimumComparisonRules: [],
  },
  {
    moduleId: "comparison_block",
    summary: "Nur evaluateComparisonPair; Boundary-Kommunikation bei allowed/restricted.",
    requiresTrendFoundation: false,
    requiresSnapshotAsOf: true,
    requiresMovementWindow: true,
    minimumComparisonRules: [
      "receivables_vs_liabilities",
      "cash_in_vs_cash_out",
      "planned_outflow_vs_executed_outflow",
      "expenses_vs_executed_outflow",
      "aging_ar_vs_ap",
    ],
  },
  {
    moduleId: "aging_dual_view",
    summary: "aging_ar_vs_ap nur restricted; gleiche Bucket-Namen, andere Semantik.",
    requiresTrendFoundation: false,
    requiresSnapshotAsOf: true,
    requiresMovementWindow: false,
    minimumComparisonRules: ["aging_ar_vs_ap"],
  },
  {
    moduleId: "context_filters",
    summary: "filterSurfaceRole / filterModuleDomains verhindern Pseudo-Globalität.",
    requiresTrendFoundation: false,
    requiresSnapshotAsOf: true,
    requiresMovementWindow: true,
    minimumComparisonRules: [],
  },
  {
    moduleId: "drilldown_strip",
    summary: "Jede KPI-Zeile mit bestehender Route; keine Trend-Zelle ohne Liste laut Audit.",
    requiresTrendFoundation: false,
    requiresSnapshotAsOf: false,
    requiresMovementWindow: false,
    minimumComparisonRules: [],
  },
];

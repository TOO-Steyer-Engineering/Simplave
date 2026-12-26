/**
 * Outflow Time-Series — Gap-Closure Foundation (kein UI, keine Buckets-Implementierung).
 * Siehe docs/finance/FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md,
 * docs/finance/FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md.
 */

import type { FinanceTrendMetricId } from "./finance-trend-comparison-foundation";
import { classifyTrendReadiness } from "./finance-trend-comparison-foundation";

/** Erste empfohlene Kandidaten-Metrik für eine spätere Outflow-Bucket-Serie (Audit: executed vor planned). */
export const FIRST_OUTFLOW_SERIES_METRIC_CANDIDATE = "cash_out_executed" as const satisfies FinanceTrendMetricId;

export type FirstOutflowSeriesMetricCandidate = typeof FIRST_OUTFLOW_SERIES_METRIC_CANDIDATE;

export type OutflowSeriesTimeAnchor =
  | "executed_at"
  | "vendor_payment_run_item_created_at"
  | "expense_date";

/** Bucket-Körnung für eine spätere Serie (noch nicht als zentraler Service im Repo). */
export type OutflowSeriesBucketGranularity = "day" | "week" | "month";

export type OutflowSeriesBucketContract = {
  readonly metricId: FinanceTrendMetricId;
  readonly timeAnchor: OutflowSeriesTimeAnchor;
  /** Wochenstart: Montag UTC — konsistent mit `startOfUtcWeekMonday` in `finance-steering.ts`. */
  readonly weekBucketStartsMondayUtc: true;
  readonly monthBucketCalendarUtc: true;
};

const EXECUTED_OUTFLOW_CONTRACT: OutflowSeriesBucketContract = {
  metricId: "cash_out_executed",
  timeAnchor: "executed_at",
  weekBucketStartsMondayUtc: true,
  monthBucketCalendarUtc: true,
};

/**
 * Vertrag für die einzige zuerst vorgesehene executed-Serie (Vendor-Run-Ausführung).
 * Andere Metriken bleiben trend_limited ohne zentralen Bucket-Pfad.
 */
export function outflowSeriesBucketContractForExecuted(): OutflowSeriesBucketContract {
  return EXECUTED_OUTFLOW_CONTRACT;
}

export type OutflowSeriesBucketReadiness = {
  readonly metricId: FinanceTrendMetricId;
  readonly granularity: OutflowSeriesBucketGranularity;
  readonly allowed: boolean;
  readonly reasonCode: string;
};

/**
 * Ob eine Outflow-Serie mit dieser Körnung **fachlich** vorbereitet werden darf (noch ohne Repo-Bucket-Loader).
 * Ausführung: nur executed; planned/expenses weiterhin eingeschränkt.
 */
export function evaluateOutflowSeriesBucketReadiness(
  metricId: FinanceTrendMetricId,
  granularity: OutflowSeriesBucketGranularity
): OutflowSeriesBucketReadiness {
  const trend = classifyTrendReadiness(metricId);
  if (metricId !== "cash_out_executed") {
    return {
      metricId,
      granularity,
      allowed: false,
      reasonCode: "only_executed_outflow_is_first_series_candidate_other_metrics_remain_trend_limited",
    };
  }
  if (trend.readiness !== "trend_limited") {
    return {
      metricId,
      granularity,
      allowed: false,
      reasonCode: "unexpected_readiness_for_cash_out_executed",
    };
  }
  return {
    metricId,
    granularity,
    allowed: true,
    reasonCode: "first_series_candidate_executed_at_buckets_subject_to_mc_and_run_scope_guards",
  };
}

/** Multi-Currency: gemischte Währungen nicht ohne Partition zu einer Serie summieren. */
export type OutflowSeriesMultiCurrencySumEvaluation = {
  readonly allowed: boolean;
  readonly reasonCode: string;
};

export function evaluateOutflowSeriesMultiCurrencySum(
  distinctCurrencyCodes: readonly string[]
): OutflowSeriesMultiCurrencySumEvaluation {
  const normalized = distinctCurrencyCodes
    .map((c) => c.trim().toUpperCase())
    .filter((c) => c.length === 3);
  const unique = new Set(normalized);
  if (unique.size <= 1) {
    return { allowed: true, reasonCode: "single_currency_or_empty_ok_for_sum" };
  }
  return {
    allowed: false,
    reasonCode: "mixed_currency_forbidden_sum_partition_by_currency_or_show_banner_per_audit",
  };
}

/** Dokumentierte Scope-Lücke: Bank-Ausgänge außerhalb von Vendor Payment Runs. */
export const OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS = "payments_outside_vendor_runs_not_in_executed_outflow_series" as const;

export function expenseRecordedMustNotBeCondensedIntoExecutedOutflow(): {
  readonly forbidden: true;
  readonly reasonCode: string;
} {
  return {
    forbidden: true,
    reasonCode: "expense_evidence_must_not_equate_executed_vendor_cash_out_cash_flow_foundation",
  };
}

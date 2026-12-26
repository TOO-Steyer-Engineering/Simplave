/**
 * Outflow Time-Series — Foundation (kein UI).
 * Spezialpfad `cash_out_executed`: `finance-outflow-time-series-loader.ts` (nicht identisch mit Cash-In Central Steering).
 * Siehe docs/finance/FINANCE_OUTFLOW_TIME_SERIES_FOUNDATION_AUDIT.md,
 * docs/finance/FINANCE_GAP_CLOSURE_FOUNDATION_BUNDLE.md,
 * finance_outflow_time_series_foundation_implementation.json (v1.0.0).
 */

import type { FinanceTrendMetricId } from "./finance-trend-comparison-foundation";
import { classifyTrendReadiness } from "./finance-trend-comparison-foundation";

/** Die drei Outflow-Kernmetriken für Zeitreihen-/Fenster-Diskussion (Trend-Foundation-IDs). */
export type OutflowSeriesMetricId = "cash_out_executed" | "planned_outflow" | "expenses_recorded";

export function isOutflowSeriesMetricId(id: FinanceTrendMetricId): id is OutflowSeriesMetricId {
  return id === "cash_out_executed" || id === "planned_outflow" || id === "expenses_recorded";
}

/**
 * - `series_foundation_ready`: einzige Metrik mit Spezial-Bucket-Loader (`finance-outflow-time-series-loader.ts`, `cash_out_executed` / `executed_at`) — nicht die Cash-In-Central-Steering-Parallele.
 * - `restricted_window_only`: Fenster-/Prozess-Summen ok; keine gleichwertige „Management“-Serie ohne created_at vs. executed_at-Klarstellung.
 * - `not_recommended_for_central_series`: Beleg-/Kalenderdatum ≠ Bank-Ausführung; keine zentrale Cash-Out-Zeitreihe.
 */
export type OutflowTimeSeriesTier = "series_foundation_ready" | "restricted_window_only" | "not_recommended_for_central_series";

export type OutflowTimeSeriesClassification = {
  readonly metricId: OutflowSeriesMetricId;
  readonly tier: OutflowTimeSeriesTier;
  /** true nur für cash_out_executed: darf künftig als erste Foundation-Serie implementiert werden. */
  readonly foundationPrimarySeriesCandidate: boolean;
  readonly reasonCode: string;
};

const OUTFLOW_TS_CLASS: Record<OutflowSeriesMetricId, Omit<OutflowTimeSeriesClassification, "metricId">> = {
  cash_out_executed: {
    tier: "series_foundation_ready",
    foundationPrimarySeriesCandidate: true,
    reasonCode: "executed_at_vendor_run_items_first_bucket_candidate_mc_scope_guards_apply",
  },
  planned_outflow: {
    tier: "restricted_window_only",
    foundationPrimarySeriesCandidate: false,
    reasonCode: "created_at_process_window_not_interchangeable_with_executed_at_labels_required",
  },
  expenses_recorded: {
    tier: "not_recommended_for_central_series",
    foundationPrimarySeriesCandidate: false,
    reasonCode: "expense_date_evidence_not_bank_execution_not_symmetric_to_cash_in",
  },
};

export function classifyOutflowTimeSeriesMetric(metricId: OutflowSeriesMetricId): OutflowTimeSeriesClassification {
  const c = OUTFLOW_TS_CLASS[metricId];
  return { metricId, ...c };
}

/** Erste empfohlene Kandidaten-Metrik für eine spätere Outflow-Bucket-Serie (Audit: executed vor planned). */
export const FIRST_OUTFLOW_SERIES_METRIC_CANDIDATE = "cash_out_executed" as const satisfies FinanceTrendMetricId;

export type FirstOutflowSeriesMetricCandidate = typeof FIRST_OUTFLOW_SERIES_METRIC_CANDIDATE;

export type OutflowSeriesTimeAnchor =
  | "executed_at"
  | "vendor_payment_run_item_created_at"
  | "expense_date";

/** Semantik der Felder: konsistent mit `cash-flow-foundation.ts` / CASH_FLOW_FOUNDATION.md. */
export type OutflowSeriesTimeAnchorSemantics = {
  readonly anchor: OutflowSeriesTimeAnchor;
  readonly sourceTableOrHint: string;
  readonly notes: string;
};

export const OUTFLOW_SERIES_TIME_ANCHOR_SEMANTICS: Record<OutflowSeriesMetricId, OutflowSeriesTimeAnchorSemantics> = {
  cash_out_executed: {
    anchor: "executed_at",
    sourceTableOrHint: "public.vendor_payment_run_items (status executed)",
    notes: "Ausführungszeitpunkt; Run-Welt — keine vollständige Bank-Cash-Out-Abdeckung außerhalb dokumentierter Runs.",
  },
  planned_outflow: {
    anchor: "vendor_payment_run_item_created_at",
    sourceTableOrHint: "public.vendor_payment_run_items.created_at",
    notes: "Prozess-/Anlagezeit der Laufzeile, nicht Fälligkeit und nicht Ausführung — asymmetrisch zu executed_at.",
  },
  expenses_recorded: {
    anchor: "expense_date",
    sourceTableOrHint: "finance.expense_receipts.expense_date",
    notes: "Kalenderdatum der Beleg-Erfassung; kein Bank-Ausführungszeitpunkt.",
  },
};

export function outflowSeriesTimeAnchorForMetric(metricId: OutflowSeriesMetricId): OutflowSeriesTimeAnchor {
  return OUTFLOW_SERIES_TIME_ANCHOR_SEMANTICS[metricId].anchor;
}

/** Alle Outflow-Serien sind Bewegungs-/Prozessfenster — keine Stichtags-Snapshot-Zeitreihe. */
export type OutflowSeriesTimeAxisKind = "movement_window";

export function outflowSeriesTimeAxisKind(): OutflowSeriesTimeAxisKind {
  return "movement_window";
}

/** Bucket-Körnung für Outflow-Serien; `cash_out_executed` wird über `loadExecutedOutflowTimeSeriesForTrend` mit `finance-steering`-Körnung (Woche/Monat) gespeist. */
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
 * Ob eine Outflow-Serie mit dieser Körnung **fachlich** vorbereitet werden darf.
 * `cash_out_executed`: Loader vorhanden (`finance-outflow-time-series-loader.ts`); andere IDs bleiben ohne Foundation-Bucket-Serie.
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

/**
 * Explizite Achsen-/Granularitäts-Policy pro Outflow-Metrik (Foundation-Layer, nicht Trend-Panel).
 * `foundationBucketAllowed`: ob ein **zukünftiger** Foundation-Bucket für diese Metrik+Körnung vorgesehen ist.
 */
export type OutflowAxisGranularityEvaluation = {
  readonly metricId: OutflowSeriesMetricId;
  readonly granularity: OutflowSeriesBucketGranularity;
  readonly timeAnchor: OutflowSeriesTimeAnchor;
  readonly timeAxisKind: OutflowSeriesTimeAxisKind;
  readonly foundationBucketAllowed: boolean;
  readonly reasonCode: string;
};

export function evaluateOutflowSeriesAxisGranularityPolicy(
  metricId: OutflowSeriesMetricId,
  granularity: OutflowSeriesBucketGranularity
): OutflowAxisGranularityEvaluation {
  const anchor = outflowSeriesTimeAnchorForMetric(metricId);
  const axis = outflowSeriesTimeAxisKind();

  if (metricId === "cash_out_executed") {
    return {
      metricId,
      granularity,
      timeAnchor: anchor,
      timeAxisKind: axis,
      foundationBucketAllowed: true,
      reasonCode: `executed_series_day_week_month_utc_week_starts_monday_month_calendar_${granularity}`,
    };
  }

  if (metricId === "planned_outflow") {
    return {
      metricId,
      granularity,
      timeAnchor: anchor,
      timeAxisKind: axis,
      foundationBucketAllowed: false,
      reasonCode: "planned_created_at_not_first_central_series_use_window_sums_with_boundary_copy",
    };
  }

  return {
    metricId,
    granularity,
    timeAnchor: anchor,
    timeAxisKind: axis,
    foundationBucketAllowed: false,
    reasonCode: "expenses_recorded_not_central_outflow_series_evidence_expense_domain",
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

/**
 * FX: gemischte Währungen in einer **Serien**darstellung nur mit Partition / Banner — keine stille Umrechnung.
 * (Ergänzung zu evaluateOutflowSeriesMultiCurrencySum — gleiche Policy, expliziter Guard-Name.)
 */
export function evaluateOutflowSeriesMixedCurrencySeriesGuard(
  distinctCurrencyCodes: readonly string[]
): OutflowSeriesMultiCurrencySumEvaluation {
  return evaluateOutflowSeriesMultiCurrencySum(distinctCurrencyCodes);
}

/** Dokumentierte Scope-Lücke: Bank-Ausgänge außerhalb von Vendor Payment Runs. */
export const OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS =
  "payments_outside_vendor_runs_not_in_executed_outflow_series" as const;

export type OutflowSeriesScopeCompletenessClaim =
  | "vendor_run_executed_only"
  | "implies_all_bank_cash_out";

export type OutflowSeriesScopeEvaluation = {
  readonly valid: boolean;
  readonly reasonCode: string;
};

/**
 * Verbietet Behauptungen „vollständiger“ Bank-Cash-Out, wenn nur Run-Welt abgedeckt ist.
 */
export function evaluateOutflowSeriesScopeCompletenessClaim(
  claim: OutflowSeriesScopeCompletenessClaim
): OutflowSeriesScopeEvaluation {
  if (claim === "implies_all_bank_cash_out") {
    return {
      valid: false,
      reasonCode: OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS,
    };
  }
  return { valid: true, reasonCode: "consistent_with_documented_vendor_run_executed_scope" };
}

export function expenseRecordedMustNotBeCondensedIntoExecutedOutflow(): {
  readonly forbidden: true;
  readonly reasonCode: string;
} {
  return {
    forbidden: true,
    reasonCode: "expense_evidence_must_not_equate_executed_vendor_cash_out_cash_flow_foundation",
  };
}

/**
 * Geplanter Outflow (created_at) darf nicht als executed-Serie verkauft werden (Achsen-Trennung).
 */
export function plannedOutflowMustNotBeCondensedIntoExecutedSeries(): {
  readonly forbidden: true;
  readonly reasonCode: string;
} {
  return {
    forbidden: true,
    reasonCode: "planned_created_at_vs_executed_at_distinct_series_or_explicit_comparison_only",
  };
}

export type OutflowSeriesConceptConflationCheck = {
  readonly forbidden: boolean;
  readonly reasonCode: string;
};

/**
 * Verdichtung expense/planned mit executed auf **eine** unbeschriftete „Outflow“-Serie verbieten.
 */
export function evaluateOutflowSeriesConceptConflation(
  a: OutflowSeriesMetricId,
  b: OutflowSeriesMetricId
): OutflowSeriesConceptConflationCheck {
  if (a === b) {
    return { forbidden: false, reasonCode: "same_metric_no_conflation_issue" };
  }
  const pair = new Set<OutflowSeriesMetricId>([a, b]);
  if (pair.has("expenses_recorded") && pair.has("cash_out_executed")) {
    return {
      forbidden: true,
      reasonCode: expenseRecordedMustNotBeCondensedIntoExecutedOutflow().reasonCode,
    };
  }
  if (pair.has("planned_outflow") && pair.has("cash_out_executed")) {
    return {
      forbidden: true,
      reasonCode: plannedOutflowMustNotBeCondensedIntoExecutedSeries().reasonCode,
    };
  }
  if (pair.has("planned_outflow") && pair.has("expenses_recorded")) {
    return {
      forbidden: true,
      reasonCode: "process_planned_vs_expense_evidence_distinct_domains",
    };
  }
  return { forbidden: false, reasonCode: "no_forbidden_conflation_between_pair" };
}

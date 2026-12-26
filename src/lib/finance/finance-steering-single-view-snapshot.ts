/**
 * A2/A3 — Gemeinsames Finance-Steering-Snapshot-Read-Model für die Single-View-Seite.
 * Aggregiert nur aus in A1/A2 freigegebenen Pfaden; keine parallelen KPI-Wahrheiten.
 * A3: Cash-In und offene Forderungen währungsgetreu (Split / mixed_without_total), kein stiller FX.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { EffectiveRegionalSettings } from "@/lib/regional/types";
import { loadProjectHoursForecastCommercialsSnapshot } from "@/lib/projects/project-hours-forecast-commercials-read-model";
import type { ExecutedOutflowTimeSeriesBucket, ExecutedOutflowTimeSeriesResult } from "./finance-outflow-time-series-loader";
import { loadExecutedOutflowTimeSeriesForTrend, sumExecutedOutflowSeriesWindow } from "./finance-outflow-time-series-loader";
import type { CurrencyMinorSlice, PaymentInflowWindowAggregate, SteeringCurrencyValuationMode } from "./finance-currency-aggregation";
import type { PaymentInflowBucket, SteeringGranularity } from "./finance-steering";
import {
  getPaymentInflowBuckets,
  getPaymentPeriodTotals,
  sumPaymentInflowBucketsWindow,
} from "./finance-steering";
import type { OpenItemsAggregates } from "./open-items-service";
import { getOpenItemsAggregatesForFilters } from "./open-items-service";
import {
  type FinanceSteeringSingleViewQuery,
  normalizeFinanceSteeringSingleViewQuery,
  resolveFinanceSteeringSingleViewComparison,
  singleViewQueryToApLiabilitiesSteeringQuery,
  singleViewQueryToFinanceSteeringQuery,
} from "./finance-steering-single-view-query";

export type SteeringSourceHint = {
  id: string;
  messageKey: string;
};

export type FinanceSteeringCurrencyNoticeState =
  | { kind: "tenant_display"; currencyCode: string }
  | { kind: "cash_in_mixed_window"; messageKey: "finance.steeringSingleView.currency.cashInMixedWindow" }
  | { kind: "open_receivables_mixed_window"; messageKey: "finance.steeringSingleView.currency.openReceivablesMixedWindow" }
  | {
      kind: "outflow_series";
      mixedCurrencyInWindow: boolean;
      displayCurrencyCode: string;
      messageKey: "finance.steeringSingleView.currency.outflowDominantOrMixed";
    }
  | { kind: "comparison_blocked"; messageKey: string }
  | {
      kind: "comparison_period_active";
      messageKey: "finance.steeringSingleView.compare.activePeriodNote";
      priorFrom: string;
      priorTo: string;
    }
  | { kind: "company_filter_placeholder"; messageKey: "finance.steeringSingleView.filtersNotice.companyPlaceholder" };

export type SteeringKpiCard = {
  id: string;
  labelKey: string;
  value: string;
  hintKey?: string;
  /** A4: Kurzdefinition (Tooltip) — KPI-Katalog / Quellenmatrix. */
  definitionKey?: string;
  sourceHintId: string;
  unavailableReasonKey?: string;
};

export type PrimaryTrendSnapshot =
  | {
      kind: "cash_in";
      buckets: PaymentInflowBucket[];
      granularity: SteeringGranularity;
      trendDisplayCurrencyCode: string;
      cashInWindow: PaymentInflowWindowAggregate;
      sourceHintId: string;
    }
  | {
      kind: "cash_out_executed";
      buckets: ExecutedOutflowTimeSeriesBucket[];
      granularity: SteeringGranularity;
      trendDisplayCurrencyCode: string;
      seriesMeta: ExecutedOutflowTimeSeriesResult;
      sourceHintId: string;
    };

export type SteeringModuleSnapshot =
  | {
      id: "cash_in";
      state: "ok";
      paymentCount: number;
      displayCurrencyCode: string;
      unifiedTotalMinor: number | null;
      unifiedTotalCurrencyCode: string | null;
      windowByCurrency: readonly CurrencyMinorSlice[];
      valuationMode: SteeringCurrencyValuationMode;
      sourceHintId: string;
    }
  | { id: "cash_in"; state: "unavailable"; sourceHintId: string; reasonKey: string }
  | {
      id: "executed_outflow";
      state: "ok" | "limited";
      series: ExecutedOutflowTimeSeriesResult;
      windowTotalMinor: number;
      lineCount: number;
      sourceHintId: string;
    }
  | { id: "executed_outflow"; state: "unavailable"; sourceHintId: string; reasonKey: string }
  | {
      id: "open_receivables";
      state: "ok";
      openCount: number;
      sumOpenCents: number | null;
      overdueCount: number;
      sumOverdueCents: number | null;
      byCurrency: OpenItemsAggregates["byCurrency"];
      valuationMode: SteeringCurrencyValuationMode;
      displayCurrencyCode: string;
      sourceHintId: string;
    }
  | { id: "open_receivables"; state: "unavailable"; sourceHintId: string; reasonKey: string }
  | {
      id: "project_monetary_forecast";
      state: "ok";
      totalMonetizedMinor: string;
      currencyCode: string;
      sourceHintId: string;
    }
  | {
      id: "project_monetary_forecast";
      state: "limited";
      reasonKey: string;
      sourceHintId: string;
    }
  | {
      id: "project_monetary_forecast";
      state: "unavailable";
      reasonKey: string;
      sourceHintId: string;
    };

/** A4: Zweite Serie im Haupttrend (Vorperiode oder zweite Metrik), index-aligned zu Primärbuckets. */
export type FinanceSteeringSingleViewTrendComparison =
  | { mode: "none" }
  | {
      mode: "metric_vs_metric" | "period_vs_period";
      compareBuckets: PaymentInflowBucket[];
      compareBarCurrencyCode: string;
      compareUsePaymentCountBars: boolean;
      compareLegendKey: string;
      rowSubLabels?: string[];
      trendFootnoteKey?: string;
    };

export type FinanceSteeringSingleViewSnapshot = {
  effectiveFilters: FinanceSteeringSingleViewQuery;
  displayCurrencyCode: string;
  currencyNoticeState: readonly FinanceSteeringCurrencyNoticeState[];
  kpiCards: readonly SteeringKpiCard[];
  primaryTrend: PrimaryTrendSnapshot;
  /** A4: Vergleichsserie für das Haupttrendpanel. */
  trendComparison: FinanceSteeringSingleViewTrendComparison;
  moduleSnapshots: readonly SteeringModuleSnapshot[];
  sourceHints: readonly SteeringSourceHint[];
  /** A3: Cash-In-Fenster (gleiche Quelle wie KPI „Cash-in (window)“). */
  cashInWindowAggregate: PaymentInflowWindowAggregate;
};

export function executedOutflowSeriesToPaymentTrendBuckets(
  series: ExecutedOutflowTimeSeriesResult,
  barCurrencyCode: string
): PaymentInflowBucket[] {
  return series.buckets.map((b) => ({
    key: b.key,
    label: b.label,
    byCurrency: [{ currencyCode: barCurrencyCode, sumMinor: b.sumMinor, count: b.count }],
  }));
}

export const STEERING_SINGLE_VIEW_SOURCE_HINTS: readonly SteeringSourceHint[] = [
  {
    id: "finance_payments_paid_at",
    messageKey: "finance.steeringSingleView.sources.financePaymentsPaidAt",
  },
  {
    id: "vendor_payment_run_items_executed",
    messageKey: "finance.steeringSingleView.sources.vendorRunItemsExecuted",
  },
  {
    id: "open_items_worklist",
    messageKey: "finance.steeringSingleView.sources.openItemsWorklist",
  },
  {
    id: "pcaf_hours_monetary",
    messageKey: "finance.steeringSingleView.sources.pcafHoursMonetary",
  },
] as const;

function trendCurrencyForCashIn(
  q: FinanceSteeringSingleViewQuery,
  tenantDefault: string
): string {
  return q.displayCurrencyMode === "document" ? tenantDefault : tenantDefault;
}

/** Öffentlich für Tests: reine Ableitung der Hinweise ohne I/O. */
export function deriveCurrencyNoticesForSingleView(params: {
  effective: FinanceSteeringSingleViewQuery;
  tenantDisplayCode: string;
  outflowSeries: ExecutedOutflowTimeSeriesResult | null;
  cashInWindow: PaymentInflowWindowAggregate;
  openReceivables: Pick<OpenItemsAggregates, "valuationMode">;
}): FinanceSteeringCurrencyNoticeState[] {
  const out: FinanceSteeringCurrencyNoticeState[] = [
    { kind: "tenant_display", currencyCode: params.tenantDisplayCode },
  ];
  if (params.cashInWindow.valuationMode === "mixed_without_total") {
    out.push({ kind: "cash_in_mixed_window", messageKey: "finance.steeringSingleView.currency.cashInMixedWindow" });
  }
  if (params.openReceivables.valuationMode === "mixed_without_total") {
    out.push({
      kind: "open_receivables_mixed_window",
      messageKey: "finance.steeringSingleView.currency.openReceivablesMixedWindow",
    });
  }
  if (params.outflowSeries) {
    out.push({
      kind: "outflow_series",
      mixedCurrencyInWindow: params.outflowSeries.mixedCurrencyInWindow,
      displayCurrencyCode: params.outflowSeries.displayCurrencyCode,
      messageKey: "finance.steeringSingleView.currency.outflowDominantOrMixed",
    });
  }
  if (params.effective.company) {
    out.push({
      kind: "company_filter_placeholder",
      messageKey: "finance.steeringSingleView.filtersNotice.companyPlaceholder",
    });
  }
  return out;
}

export async function buildFinanceSteeringSingleViewSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  query: FinanceSteeringSingleViewQuery,
  regional: EffectiveRegionalSettings,
  formatCurrency: (amountMinor: number, code: string) => string
): Promise<FinanceSteeringSingleViewSnapshot> {
  const effective = normalizeFinanceSteeringSingleViewQuery(query);
  const resolution = resolveFinanceSteeringSingleViewComparison(effective);
  const tenantDisplay = regional.defaultCurrencyCode;
  const steering = singleViewQueryToFinanceSteeringQuery(effective);
  const apWindow = singleViewQueryToApLiabilitiesSteeringQuery(effective);

  const needsPrior =
    resolution.chartCompareMode === "period_vs_period" &&
    !resolution.blockedReasonKey &&
    resolution.priorWindow != null;
  const pw = resolution.priorWindow;
  const steerPrior =
    needsPrior && pw ? { ...steering, from: pw.from, to: pw.to } : null;
  const apPrior =
    needsPrior && pw
      ? { ...apWindow, asOf: pw.to, processFrom: pw.from, processTo: pw.to }
      : null;

  const [
    buckets,
    payTotals,
    openAgg,
    outflowSeries,
    projectSnap,
    priorBuckets,
    priorPayTotals,
    priorOutflow,
  ] = await Promise.all([
    getPaymentInflowBuckets(supabase, tenantId, steering),
    getPaymentPeriodTotals(supabase, tenantId, steering),
    getOpenItemsAggregatesForFilters(supabase, tenantId, {
      customerId: effective.customer,
      receivablesStatus: effective.status,
      evaluationDate: effective.dateTo,
    }),
    loadExecutedOutflowTimeSeriesForTrend(supabase, tenantId, steering, apWindow, tenantDisplay),
    effective.project
      ? loadProjectHoursForecastCommercialsSnapshot(supabase, tenantId, effective.project)
      : Promise.resolve(null),
    needsPrior && effective.primaryMetric === "cash_in" && steerPrior
      ? getPaymentInflowBuckets(supabase, tenantId, steerPrior)
      : Promise.resolve(null),
    needsPrior && effective.primaryMetric === "cash_in" && steerPrior
      ? getPaymentPeriodTotals(supabase, tenantId, steerPrior)
      : Promise.resolve(null),
    needsPrior && effective.primaryMetric === "cash_out_executed" && steerPrior && apPrior
      ? loadExecutedOutflowTimeSeriesForTrend(
          supabase,
          tenantId,
          steerPrior,
          apPrior,
          tenantDisplay
        )
      : Promise.resolve(null),
  ]);

  const windowAgg = sumPaymentInflowBucketsWindow(buckets);

  let comparisonDataBlockedKey: string | undefined;
  if (
    !resolution.blockedReasonKey &&
    resolution.chartCompareMode === "metric_vs_metric" &&
    effective.primaryMetric === "cash_in" &&
    payTotals.valuationMode === "mixed_without_total"
  ) {
    comparisonDataBlockedKey =
      "finance.steeringSingleView.compare.blocked.metricVsMixedCashIn";
  }

  if (
    !resolution.blockedReasonKey &&
    !comparisonDataBlockedKey &&
    resolution.chartCompareMode === "period_vs_period" &&
    effective.primaryMetric === "cash_in" &&
    priorBuckets &&
    priorPayTotals &&
    buckets.length !== priorBuckets.length
  ) {
    comparisonDataBlockedKey =
      "finance.steeringSingleView.compare.blocked.periodBucketMismatch";
  }

  const periodCashInUseCount =
    !resolution.blockedReasonKey &&
    resolution.chartCompareMode === "period_vs_period" &&
    effective.primaryMetric === "cash_in" &&
    priorPayTotals != null
      ? payTotals.valuationMode === "mixed_without_total" ||
        priorPayTotals.valuationMode === "mixed_without_total"
      : false;

  if (
    !resolution.blockedReasonKey &&
    !comparisonDataBlockedKey &&
    resolution.chartCompareMode === "period_vs_period" &&
    effective.primaryMetric === "cash_in" &&
    priorPayTotals &&
    !periodCashInUseCount &&
    payTotals.unifiedTotalCurrencyCode &&
    priorPayTotals.unifiedTotalCurrencyCode &&
    payTotals.unifiedTotalCurrencyCode !== priorPayTotals.unifiedTotalCurrencyCode &&
    payTotals.paymentCount > 0 &&
    priorPayTotals.paymentCount > 0
  ) {
    comparisonDataBlockedKey =
      "finance.steeringSingleView.compare.blocked.periodCashInCurrencyMismatch";
  }

  if (
    !resolution.blockedReasonKey &&
    !comparisonDataBlockedKey &&
    resolution.chartCompareMode === "period_vs_period" &&
    effective.primaryMetric === "cash_out_executed" &&
    priorOutflow &&
    (outflowSeries.mixedCurrencyInWindow || priorOutflow.mixedCurrencyInWindow)
  ) {
    comparisonDataBlockedKey =
      "finance.steeringSingleView.compare.blocked.outflowMixedPeriodCompare";
  }

  const contractBlocked = resolution.blockedReasonKey;
  const finalCompareBlocked = Boolean(contractBlocked || comparisonDataBlockedKey);

  let trendComparison: FinanceSteeringSingleViewTrendComparison = { mode: "none" };

  if (!finalCompareBlocked && resolution.chartCompareMode === "metric_vs_metric") {
    const sec = resolution.effectiveSecondary;
    if (effective.primaryMetric === "cash_in" && sec === "cash_out_executed") {
      trendComparison = {
        mode: "metric_vs_metric",
        compareBuckets: executedOutflowSeriesToPaymentTrendBuckets(
          outflowSeries,
          outflowSeries.displayCurrencyCode
        ),
        compareBarCurrencyCode: outflowSeries.displayCurrencyCode,
        compareUsePaymentCountBars: false,
        compareLegendKey: "finance.steeringSingleView.trend.legendExecutedOutflow",
      };
    } else if (effective.primaryMetric === "cash_out_executed" && sec === "cash_in") {
      const useSecCount = payTotals.valuationMode === "mixed_without_total";
      trendComparison = {
        mode: "metric_vs_metric",
        compareBuckets: buckets,
        compareBarCurrencyCode: payTotals.unifiedTotalCurrencyCode ?? tenantDisplay,
        compareUsePaymentCountBars: useSecCount,
        compareLegendKey: "finance.steeringSingleView.trend.legendCashIn",
        trendFootnoteKey: useSecCount
          ? "finance.steeringSingleView.trend.metricCompareCountVsAmountFootnote"
          : undefined,
      };
    }
  }

  if (!finalCompareBlocked && resolution.chartCompareMode === "period_vs_period" && pw) {
    if (effective.primaryMetric === "cash_out_executed" && priorOutflow) {
      trendComparison = {
        mode: "period_vs_period",
        compareBuckets: executedOutflowSeriesToPaymentTrendBuckets(
          priorOutflow,
          priorOutflow.displayCurrencyCode
        ),
        compareBarCurrencyCode: priorOutflow.displayCurrencyCode,
        compareUsePaymentCountBars: false,
        compareLegendKey: "finance.steeringSingleView.trend.legendPriorPeriod",
        rowSubLabels: priorOutflow.buckets.map((b) => b.label),
      };
    } else if (effective.primaryMetric === "cash_in" && priorBuckets && priorPayTotals) {
      trendComparison = {
        mode: "period_vs_period",
        compareBuckets: priorBuckets,
        compareBarCurrencyCode: payTotals.unifiedTotalCurrencyCode ?? tenantDisplay,
        compareUsePaymentCountBars: periodCashInUseCount,
        compareLegendKey: "finance.steeringSingleView.trend.legendPriorPeriod",
        rowSubLabels: priorBuckets.map((b) => b.label),
      };
    }
  }

  let currencyNoticeState = deriveCurrencyNoticesForSingleView({
    effective,
    tenantDisplayCode: tenantDisplay,
    outflowSeries,
    cashInWindow: payTotals,
    openReceivables: openAgg,
  });
  if (contractBlocked) {
    currencyNoticeState = [
      ...currencyNoticeState,
      { kind: "comparison_blocked", messageKey: contractBlocked },
    ];
  }
  if (comparisonDataBlockedKey) {
    currencyNoticeState = [
      ...currencyNoticeState,
      { kind: "comparison_blocked", messageKey: comparisonDataBlockedKey },
    ];
  }
  if (
    !finalCompareBlocked &&
    resolution.chartCompareMode === "period_vs_period" &&
    pw &&
    trendComparison.mode === "period_vs_period"
  ) {
    currencyNoticeState = [
      ...currencyNoticeState,
      {
        kind: "comparison_period_active",
        messageKey: "finance.steeringSingleView.compare.activePeriodNote",
        priorFrom: pw.from,
        priorTo: pw.to,
      },
    ];
  }

  const cashInTrendCode = trendCurrencyForCashIn(effective, tenantDisplay);

  const primaryTrend: PrimaryTrendSnapshot =
    effective.primaryMetric === "cash_out_executed"
      ? {
          kind: "cash_out_executed",
          buckets: outflowSeries.buckets,
          granularity: steering.granularity,
          trendDisplayCurrencyCode:
            effective.displayCurrencyMode === "document"
              ? outflowSeries.displayCurrencyCode
              : tenantDisplay,
          seriesMeta: outflowSeries,
          sourceHintId: "vendor_payment_run_items_executed",
        }
      : {
          kind: "cash_in",
          buckets,
          granularity: steering.granularity,
          trendDisplayCurrencyCode: cashInTrendCode,
          cashInWindow: payTotals,
          sourceHintId: "finance_payments_paid_at",
        };

  const outflowSum = sumExecutedOutflowSeriesWindow(outflowSeries);

  const executedOutflowModule: SteeringModuleSnapshot =
    outflowSeries.buckets.length === 0 && outflowSum.lineCount === 0
      ? {
          id: "executed_outflow",
          state: "ok",
          series: outflowSeries,
          windowTotalMinor: 0,
          lineCount: 0,
          sourceHintId: "vendor_payment_run_items_executed",
        }
      : !outflowSeries.mixedCurrencySeriesPolicyAllowed && outflowSeries.mixedCurrencyInWindow
        ? {
            id: "executed_outflow",
            state: "limited",
            series: outflowSeries,
            windowTotalMinor: outflowSum.totalMinor,
            lineCount: outflowSum.lineCount,
            sourceHintId: "vendor_payment_run_items_executed",
          }
        : {
            id: "executed_outflow",
            state: "ok",
            series: outflowSeries,
            windowTotalMinor: outflowSum.totalMinor,
            lineCount: outflowSum.lineCount,
            sourceHintId: "vendor_payment_run_items_executed",
          };

  const cashInModule: SteeringModuleSnapshot = {
    id: "cash_in",
    state: "ok",
    paymentCount: windowAgg.paymentCount,
    displayCurrencyCode: tenantDisplay,
    unifiedTotalMinor: windowAgg.unifiedTotalMinor,
    unifiedTotalCurrencyCode: windowAgg.unifiedTotalCurrencyCode,
    windowByCurrency: windowAgg.byCurrency,
    valuationMode: windowAgg.valuationMode,
    sourceHintId: "finance_payments_paid_at",
  };

  const openModule: SteeringModuleSnapshot = {
    id: "open_receivables",
    state: "ok",
    openCount: openAgg.openCount,
    sumOpenCents: openAgg.sumOpenCents,
    overdueCount: openAgg.overdueCount,
    sumOverdueCents: openAgg.sumOverdueCents,
    byCurrency: openAgg.byCurrency,
    valuationMode: openAgg.valuationMode,
    displayCurrencyCode: tenantDisplay,
    sourceHintId: "open_items_worklist",
  };

  let projectModule: SteeringModuleSnapshot;
  if (!effective.project) {
    projectModule = {
      id: "project_monetary_forecast",
      state: "unavailable",
      reasonKey: "finance.steeringSingleView.modules.needProject",
      sourceHintId: "pcaf_hours_monetary",
    };
  } else if (!projectSnap) {
    projectModule = {
      id: "project_monetary_forecast",
      state: "unavailable",
      reasonKey: "finance.steeringSingleView.modules.loadFailed",
      sourceHintId: "pcaf_hours_monetary",
    };
  } else if (projectSnap.load_error === "PCAF_HOURS_P4_SUMMARY_MISMATCH") {
    projectModule = {
      id: "project_monetary_forecast",
      state: "limited",
      reasonKey: "finance.steeringSingleView.modules.p4MismatchOrMissing",
      sourceHintId: "pcaf_hours_monetary",
    };
  } else if (projectSnap.load_error) {
    projectModule = {
      id: "project_monetary_forecast",
      state: "limited",
      reasonKey: "finance.steeringSingleView.modules.inputContextError",
      sourceHintId: "pcaf_hours_monetary",
    };
  } else if (!projectSnap.hours_monetary_forecast) {
    projectModule = {
      id: "project_monetary_forecast",
      state: "limited",
      reasonKey: "finance.steeringSingleView.modules.p4MismatchOrMissing",
      sourceHintId: "pcaf_hours_monetary",
    };
  } else {
    const hm = projectSnap.hours_monetary_forecast;
    projectModule = {
      id: "project_monetary_forecast",
      state: "ok",
      totalMonetizedMinor: hm.total_monetized_minor.toString(),
      currencyCode: hm.primary_currency_code,
      sourceHintId: "pcaf_hours_monetary",
    };
  }

  const singleOpenCur = openAgg.byCurrency.length === 1 ? openAgg.byCurrency[0]!.currencyCode : tenantDisplay;

  const kpiOpenSum =
    openAgg.openCount === 0
      ? "—"
      : openAgg.sumOpenCents != null
        ? formatCurrency(openAgg.sumOpenCents, singleOpenCur)
        : openAgg.byCurrency
            .filter((s) => s.sumOpenMinor > 0)
            .map((s) => formatCurrency(s.sumOpenMinor, s.currencyCode))
            .join(" · ") || "—";

  const kpiOverdue =
    openAgg.overdueCount === 0
      ? "—"
      : openAgg.sumOverdueCents != null
        ? formatCurrency(openAgg.sumOverdueCents, singleOpenCur)
        : openAgg.byCurrency
            .filter((s) => s.sumOverdueMinor > 0)
            .map((s) => formatCurrency(s.sumOverdueMinor, s.currencyCode))
            .join(" · ") || "—";

  const kpiCashIn =
    payTotals.paymentCount === 0
      ? "—"
      : payTotals.unifiedTotalMinor != null && payTotals.unifiedTotalCurrencyCode
        ? payTotals.unifiedTotalMinor > 0
          ? formatCurrency(payTotals.unifiedTotalMinor, payTotals.unifiedTotalCurrencyCode)
          : "—"
        : payTotals.byCurrency
            .filter((s) => s.sumMinor > 0)
            .map((s) => formatCurrency(s.sumMinor, s.currencyCode))
            .join(" · ") || "—";

  const kpiCards: SteeringKpiCard[] = [
    {
      id: "kpi_open_sum",
      labelKey: "finance.steeringSingleView.kpi.openReceivablesSum",
      value: kpiOpenSum,
      definitionKey: "finance.steeringSingleView.kpi.definitions.openReceivablesSum",
      sourceHintId: "open_items_worklist",
    },
    {
      id: "kpi_overdue_sum",
      labelKey: "finance.steeringSingleView.kpi.overdueSum",
      value: kpiOverdue,
      definitionKey: "finance.steeringSingleView.kpi.definitions.overdueSum",
      sourceHintId: "open_items_worklist",
    },
    {
      id: "kpi_cash_in_window",
      labelKey: "finance.steeringSingleView.kpi.cashInWindow",
      value: kpiCashIn,
      hintKey: "finance.steeringSingleView.kpi.cashInWindowHint",
      definitionKey: "finance.steeringSingleView.kpi.definitions.cashInWindow",
      sourceHintId: "finance_payments_paid_at",
    },
    {
      id: "kpi_executed_outflow_window",
      labelKey: "finance.steeringSingleView.kpi.executedOutflowWindow",
      value:
        outflowSum.totalMinor > 0
          ? formatCurrency(outflowSum.totalMinor, outflowSeries.displayCurrencyCode)
          : "—",
      definitionKey: "finance.steeringSingleView.kpi.definitions.executedOutflowWindow",
      sourceHintId: "vendor_payment_run_items_executed",
    },
  ];

  const moduleSnapshots: SteeringModuleSnapshot[] = [
    cashInModule,
    executedOutflowModule,
    openModule,
    projectModule,
  ];

  return {
    effectiveFilters: effective,
    displayCurrencyCode: tenantDisplay,
    currencyNoticeState,
    kpiCards,
    primaryTrend,
    trendComparison,
    moduleSnapshots,
    sourceHints: [...STEERING_SINGLE_VIEW_SOURCE_HINTS],
    cashInWindowAggregate: payTotals,
  };
}

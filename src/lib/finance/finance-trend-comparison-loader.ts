/**
 * Lädt Daten für die Trend-/Comparison-Panel-Seite — komponiert bestehende Services und die Foundation.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  evaluateComparisonPair,
  isGranularityAllowedForTrendMetric,
  type ComparisonPairEvaluation,
} from "./finance-trend-comparison-foundation";
import { loadCashInVsCashOutPhase2Data } from "./cash-in-vs-cash-out-phase-2-service";
import {
  getPaymentInflowBuckets,
  type FinanceSteeringQuery,
  type PaymentInflowBucket,
} from "./finance-steering";
import { financeSteeringQueryToCentralSteeringQuery } from "./finance-trend-comparison-query";
import type { CashInVsCashOutPhase2Data } from "./cash-in-vs-cash-out-phase-2-service";
import { loadExecutedOutflowTimeSeriesForTrend } from "./finance-outflow-time-series-loader";
import type { ExecutedOutflowTimeSeriesResult } from "./finance-outflow-time-series-loader";
import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";

export type FinanceTrendComparisonPageData = {
  readonly cashInVsCashOutPair: ComparisonPairEvaluation;
  readonly granularityCheck: ReturnType<typeof isGranularityAllowedForTrendMetric>;
  readonly buckets: PaymentInflowBucket[];
  readonly phase2Snapshot: CashInVsCashOutPhase2Data;
  readonly executedOutflowSeries: ExecutedOutflowTimeSeriesResult;
};

function steeringToApWindowForOutflow(steering: FinanceSteeringQuery): ApLiabilitiesSteeringQuery {
  const central = financeSteeringQueryToCentralSteeringQuery(steering);
  return {
    asOf: central.asOf,
    processFrom: central.processFrom,
    processTo: central.processTo,
    vendorId: central.vendorId,
    legalEntityId: central.legalEntityId,
    apStatus: central.apStatus,
  };
}

export async function loadFinanceTrendComparisonPageData(
  supabase: SupabaseClient,
  tenantId: string,
  steering: FinanceSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<FinanceTrendComparisonPageData> {
  const cashInVsCashOutPair = evaluateComparisonPair("cash_in_vs_cash_out");
  const granularityCheck = isGranularityAllowedForTrendMetric(
    "cash_in_executed",
    steering.granularity === "month" ? "month" : "week"
  );

  const central = financeSteeringQueryToCentralSteeringQuery(steering);
  const apWindow = steeringToApWindowForOutflow(steering);

  const [buckets, phase2Snapshot, executedOutflowSeries] = await Promise.all([
    getPaymentInflowBuckets(supabase, tenantId, steering),
    loadCashInVsCashOutPhase2Data(supabase, tenantId, central, defaultDisplayCurrencyCode),
    loadExecutedOutflowTimeSeriesForTrend(
      supabase,
      tenantId,
      steering,
      apWindow,
      defaultDisplayCurrencyCode
    ),
  ]);

  return {
    cashInVsCashOutPair,
    granularityCheck,
    buckets,
    phase2Snapshot,
    executedOutflowSeries,
  };
}

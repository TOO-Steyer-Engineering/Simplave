/**
 * Snapshot-Bundle — komponiert bestehende Loader ohne neue KPI-Verdichtung.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CentralSteeringQuery } from "./central-steering-query";
import { loadCentralSteeringData } from "./finance-central-steering-service";
import { loadFinanceTrendComparisonPageData } from "./finance-trend-comparison-loader";
import { loadExpectedCashFlowsPageData } from "./finance-expected-cash-flows-loader";
import type { FinanceSteeringQuery } from "./finance-steering";
import type { FinanceSnapshotBundleQuery } from "./finance-snapshot-bundle-query";

export type FinanceSnapshotBundlePageData = {
  readonly query: FinanceSnapshotBundleQuery;
  readonly central: Awaited<ReturnType<typeof loadCentralSteeringData>>;
  readonly trend: Awaited<ReturnType<typeof loadFinanceTrendComparisonPageData>>;
  readonly expected: Awaited<ReturnType<typeof loadExpectedCashFlowsPageData>>;
};

export function snapshotBundleQueryToCentralSteeringQuery(q: FinanceSnapshotBundleQuery): CentralSteeringQuery {
  const { trendGranularity: _g, ...rest } = q;
  return rest;
}

/**
 * FMP2B: Snapshot-Bundle-Loader — gebündelte Referenz ohne neue Verdichtungslogik.
 * Snapshot-Bundle-Seite — gleiche Serialisierung wie `serializeFinanceSnapshotBundleQuery` für
 * Stichtag/Fenster/Kontext und Trend-`grain` (ohne doppelte Kanon-Quellen).
 */
export function financeSnapshotBundleQueryToCentralSteeringQueryForPhase2Hub(
  q: FinanceSnapshotBundleQuery
): CentralSteeringQuery {
  const base = snapshotBundleQueryToCentralSteeringQuery(q);
  return { ...base, trendGranularity: q.trendGranularity };
}

export function snapshotBundleQueryToFinanceSteeringQuery(q: FinanceSnapshotBundleQuery): FinanceSteeringQuery {
  return {
    from: q.processFrom,
    to: q.processTo,
    granularity: q.trendGranularity,
    customerId: q.customerId,
    paymentStatus: "succeeded",
  };
}

export async function loadFinanceSnapshotBundlePageData(
  supabase: SupabaseClient,
  tenantId: string,
  query: FinanceSnapshotBundleQuery,
  defaultDisplayCurrencyCode: string
): Promise<FinanceSnapshotBundlePageData> {
  const centralQuery = snapshotBundleQueryToCentralSteeringQuery(query);
  const steering = snapshotBundleQueryToFinanceSteeringQuery(query);

  const [central, trend, expected] = await Promise.all([
    loadCentralSteeringData(supabase, tenantId, centralQuery, defaultDisplayCurrencyCode),
    loadFinanceTrendComparisonPageData(supabase, tenantId, steering, defaultDisplayCurrencyCode),
    loadExpectedCashFlowsPageData(supabase, tenantId, centralQuery, defaultDisplayCurrencyCode),
  ]);

  return { query, central, trend, expected };
}

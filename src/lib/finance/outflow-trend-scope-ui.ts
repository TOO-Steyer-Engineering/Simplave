/**
 * FTOG1 — Maps loader/foundation scope reason codes to user-facing i18n keys for Trend/Outflow.
 * Keeps the visible explanation aligned with `finance-outflow-time-series-loader` / foundation.
 */

import { OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS } from "@/lib/finance/finance-outflow-time-series-foundation";
import type { ExecutedOutflowTimeSeriesResult } from "@/lib/finance/finance-outflow-time-series-loader";

export type TrendOutflowScopeGapFoundationDetailKey =
  "finance.trendComparison.outflowSeries.scopeGapFoundation";

/**
 * Single known mapping today: non-run payments stay outside executed vendor-run series (canonical, not a data expansion).
 */
export function trendOutflowScopeGapFoundationDetailI18nKey(
  code: ExecutedOutflowTimeSeriesResult["foundationScopeReasonCode"]
): TrendOutflowScopeGapFoundationDetailKey {
  if (code !== OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS) {
    const _exhaustive: never = code;
    return _exhaustive;
  }
  return "finance.trendComparison.outflowSeries.scopeGapFoundation";
}

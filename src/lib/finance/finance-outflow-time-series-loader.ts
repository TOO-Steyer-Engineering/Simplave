/**
 * Sichtbare Outflow-Zeitreihe (Vendor-Run executed) — Loader für Trend-&-Vergleich-Hub.
 * Nutzt finance-outflow-time-series-foundation.ts für Guards; keine Forecast-/Management-Logik.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  enumerateSteeringBuckets,
  type FinanceSteeringQuery,
  type SteeringGranularity,
  steeringBucketKeyForUtcDate,
} from "./finance-steering";
import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";
import { grossAmountGrossToMinor } from "./ap-liabilities-steering-service";
import {
  evaluateOutflowSeriesAxisGranularityPolicy,
  evaluateOutflowSeriesMultiCurrencySum,
  OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS,
} from "./finance-outflow-time-series-foundation";

export type ExecutedOutflowTimeSeriesBucket = {
  readonly key: string;
  readonly label: string;
  /** Minoreinheiten (wie AP-Steering), für Anzeige mit regionalFormatters.currency */
  readonly sumMinor: number;
  readonly count: number;
};

export type ExecutedOutflowTimeSeriesResult = {
  readonly metricId: "cash_out_executed";
  readonly timeAnchor: "executed_at";
  readonly granularity: SteeringGranularity;
  readonly buckets: ExecutedOutflowTimeSeriesBucket[];
  /** Für die Balken verwendet (bei gemischten Währungen: dominante Spaltenwährung). */
  readonly displayCurrencyCode: string;
  readonly mixedCurrencyInWindow: boolean;
  /** Foundation: gemischte Währungen nicht ohne Partition summieren — Balken nur für dominante Währung. */
  readonly mixedCurrencySeriesPolicyAllowed: boolean;
  readonly distinctCurrencyCodes: readonly string[];
  readonly foundationScopeReasonCode: typeof OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS;
};

/**
 * FROAD1 / Package A: Summe der bereits gebucketteten Serie (dominante Währung) — gleiche Datenbasis wie die Balken, keine neue Quelle.
 */
export function sumExecutedOutflowSeriesWindow(series: ExecutedOutflowTimeSeriesResult): {
  totalMinor: number;
  lineCount: number;
} {
  let totalMinor = 0;
  let lineCount = 0;
  for (const b of series.buckets) {
    totalMinor += b.sumMinor;
    lineCount += b.count;
  }
  return { totalMinor, lineCount };
}

type RawRow = {
  executed_at: string;
  amount_gross: unknown;
  currency_code: string | null;
};

function normalizeCurrency(
  c: string | null | undefined,
  fallbackCurrencyCode: string
): string {
  const t = (c ?? fallbackCurrencyCode).trim().toUpperCase();
  return t.length === 3 ? t : fallbackCurrencyCode;
}

/** Reine Aggregationslogik (Tests). */
export function aggregateExecutedOutflowRowsIntoBuckets(
  rows: readonly RawRow[],
  orderedKeys: readonly string[],
  granularity: SteeringGranularity,
  currencyFilter: string,
  fallbackCurrencyCode: string
): ExecutedOutflowTimeSeriesBucket[] {
  const acc = new Map<string, { sumMinor: number; count: number }>();
  for (const k of orderedKeys) acc.set(k, { sumMinor: 0, count: 0 });

  for (const row of rows) {
    if (!row.executed_at) continue;
    if (normalizeCurrency(row.currency_code, fallbackCurrencyCode) !== currencyFilter) continue;
    const d = new Date(row.executed_at);
    if (Number.isNaN(d.getTime())) continue;
    const key = steeringBucketKeyForUtcDate(d, granularity);
    if (!acc.has(key)) continue;
    const cur = acc.get(key)!;
    cur.count += 1;
    cur.sumMinor += grossAmountGrossToMinor(row.amount_gross);
  }

  return orderedKeys.map((key) => {
    const { sumMinor, count } = acc.get(key)!;
    const label = granularity === "month" && key.length === 7 ? key : key;
    return { key, label, sumMinor, count };
  });
}

function dominantCurrencyByVolume(rows: readonly RawRow[], fallbackCurrencyCode: string): string {
  const byCur = new Map<string, number>();
  for (const row of rows) {
    const c = normalizeCurrency(row.currency_code, fallbackCurrencyCode);
    const prev = byCur.get(c) ?? 0;
    byCur.set(c, prev + Math.abs(grossAmountGrossToMinor(row.amount_gross)));
  }
  let best = fallbackCurrencyCode;
  let bestSum = -1;
  for (const [c, s] of byCur) {
    if (s > bestSum) {
      bestSum = s;
      best = c;
    }
  }
  return best;
}

async function loadExecutedVendorRunItemRows(
  supabase: SupabaseClient,
  tenantId: string,
  processFrom: string,
  processTo: string,
  ap: Pick<ApLiabilitiesSteeringQuery, "vendorId">
): Promise<RawRow[]> {
  const fromIso = `${processFrom}T00:00:00.000Z`;
  const toIso = `${processTo}T23:59:59.999Z`;
  const out: RawRow[] = [];
  const pageSize = 1000;
  for (let offset = 0; ; offset += pageSize) {
    let q = supabase
      .from("vendor_payment_run_items")
      .select("executed_at, amount_gross, currency_code")
      .eq("tenant_id", tenantId)
      .eq("execution_status", "executed")
      .gte("executed_at", fromIso)
      .lte("executed_at", toIso)
      .order("executed_at", { ascending: true })
      .range(offset, offset + pageSize - 1);
    if (ap.vendorId) q = q.eq("payee_vendor_id", ap.vendorId);
    const { data, error } = await q;
    if (error) {
      console.error("loadExecutedVendorRunItemRows", error);
      break;
    }
    const chunk = (data ?? []) as RawRow[];
    out.push(...chunk);
    if (chunk.length < pageSize) break;
  }
  return out;
}

/**
 * Lädt die erste sichtbare Outflow-Serie: nur **cash_out_executed** / executed_at, Woche oder Monat.
 */
export async function loadExecutedOutflowTimeSeriesForTrend(
  supabase: SupabaseClient,
  tenantId: string,
  steering: FinanceSteeringQuery,
  apWindow: ApLiabilitiesSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<ExecutedOutflowTimeSeriesResult> {
  const policy = evaluateOutflowSeriesAxisGranularityPolicy("cash_out_executed", steering.granularity);
  if (!policy.foundationBucketAllowed) {
    return {
      metricId: "cash_out_executed",
      timeAnchor: "executed_at",
      granularity: steering.granularity,
      buckets: [],
      displayCurrencyCode: defaultDisplayCurrencyCode,
      mixedCurrencyInWindow: false,
      mixedCurrencySeriesPolicyAllowed: true,
      distinctCurrencyCodes: [],
      foundationScopeReasonCode: OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS,
    };
  }

  const rows = await loadExecutedVendorRunItemRows(supabase, tenantId, apWindow.processFrom, apWindow.processTo, {
    vendorId: apWindow.vendorId,
  });

  const distinctCurrencyCodes = [
    ...new Set(rows.map((r) => normalizeCurrency(r.currency_code, defaultDisplayCurrencyCode))),
  ].sort();
  const mcEval = evaluateOutflowSeriesMultiCurrencySum(distinctCurrencyCodes);
  const dominant = dominantCurrencyByVolume(rows, defaultDisplayCurrencyCode);
  const mixedCurrencyInWindow = distinctCurrencyCodes.length > 1;

  const orderedKeys = enumerateSteeringBuckets(steering.from, steering.to, steering.granularity);
  const buckets = aggregateExecutedOutflowRowsIntoBuckets(
    rows,
    orderedKeys,
    steering.granularity,
    dominant,
    defaultDisplayCurrencyCode
  );

  return {
    metricId: "cash_out_executed",
    timeAnchor: "executed_at",
    granularity: steering.granularity,
    buckets,
    displayCurrencyCode: dominant,
    mixedCurrencyInWindow,
    mixedCurrencySeriesPolicyAllowed: mcEval.allowed,
    distinctCurrencyCodes,
    foundationScopeReasonCode: OUTFLOW_SERIES_SCOPE_GAP_NON_RUN_PAYMENTS,
  };
}

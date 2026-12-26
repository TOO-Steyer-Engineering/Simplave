/**
 * Expected-nuancenah — komponiert Central-Steering-/AP-Pfade, keine Forecast-Engine.
 *
 * FFEC1: Inflows/Outflows aus bestehenden Open-Items-/AP-/Run-Pfaden; Kontrakte via `getExpectedMetricContract`.
 * @see docs/finance/FINANCE_FORECAST_EXPECTED_CASHFLOWS_PHASE1_IMPLEMENTATION.md
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountsPayableAggregates, AccountsPayableRow } from "./accounts-payable-types";
import type { CentralSteeringQuery } from "./central-steering-query";
import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";
import { loadApLiabilitiesSteeringData } from "./ap-liabilities-steering-service";
import {
  listAccountsPayableItems,
  reduceAccountsPayableAggregates,
  isOpenLiabilityRow,
} from "./accounts-payable-service";
import {
  computeArSnapshotFromItems,
  type CentralSteeringArSnapshot,
  type CentralSteeringData,
} from "./finance-central-steering-service";
import { listOpenItems, type OpenItemRow } from "./open-items-service";
import { getPaymentPeriodTotals } from "./finance-steering";
import {
  getExpectedMetricContract,
  evaluateExpectationMixedCurrencySum,
} from "./finance-expected-forecast-foundation";
import type {
  ExpectedCashFlowsApDisplay,
  ExpectedCashFlowsArDisplay,
  ExpectedCashFlowsPageData,
} from "./finance-expected-cash-flows-types";

export type {
  ExpectedCashFlowsApDisplay,
  ExpectedCashFlowsArDisplay,
  ExpectedCashFlowsPageData,
} from "./finance-expected-cash-flows-types";

function toApQuery(q: CentralSteeringQuery): ApLiabilitiesSteeringQuery {
  return {
    asOf: q.asOf,
    processFrom: q.processFrom,
    processTo: q.processTo,
    vendorId: q.vendorId,
    legalEntityId: q.legalEntityId,
    apStatus: q.apStatus,
  };
}

function normalizeCurrencyCode(c: string): string {
  return c.trim().toUpperCase();
}

function distinctSortedCurrencies(items: readonly OpenItemRow[], extra: readonly string[]): string[] {
  const s = new Set<string>();
  for (const i of items) {
    const c = normalizeCurrencyCode(i.currency_code);
    if (c.length === 3) s.add(c);
  }
  for (const e of extra) {
    const c = normalizeCurrencyCode(e);
    if (c.length === 3) s.add(c);
  }
  return [...s].sort();
}

function distinctCurrenciesFromOpenItems(items: readonly OpenItemRow[]): string[] {
  const s = new Set<string>();
  for (const i of items) {
    const c = normalizeCurrencyCode(i.currency_code);
    if (c.length === 3) s.add(c);
  }
  return [...s].sort();
}

function distinctCurrenciesFromApOpenRows(rows: readonly AccountsPayableRow[]): string[] {
  const s = new Set<string>();
  for (const r of rows) {
    if (!isOpenLiabilityRow(r.status, r.remainingMinor)) continue;
    const c = normalizeCurrencyCode(r.currencyCode);
    if (c.length === 3) s.add(c);
  }
  return [...s].sort();
}

function dominantCurrencyFromOpenItems(
  items: readonly OpenItemRow[],
  tenantDefaultCurrencyCode: string
): string {
  const by = new Map<string, number>();
  for (const i of items) {
    const c = normalizeCurrencyCode(i.currency_code);
    if (c.length !== 3) continue;
    const w = Math.abs(i.open_amount_cents);
    by.set(c, (by.get(c) ?? 0) + w);
  }
  if (by.size === 0) return tenantDefaultCurrencyCode;
  let best = tenantDefaultCurrencyCode;
  let bestW = -1;
  for (const [c, w] of by) {
    if (w > bestW) {
      bestW = w;
      best = c;
    }
  }
  return best;
}

function dominantCurrencyFromApRows(
  rows: readonly AccountsPayableRow[],
  tenantDefaultCurrencyCode: string
): string {
  const by = new Map<string, number>();
  for (const r of rows) {
    if (!isOpenLiabilityRow(r.status, r.remainingMinor)) continue;
    const c = normalizeCurrencyCode(r.currencyCode);
    if (c.length !== 3) continue;
    const w = Math.abs(r.remainingMinor);
    by.set(c, (by.get(c) ?? 0) + w);
  }
  if (by.size === 0) return tenantDefaultCurrencyCode;
  let best = tenantDefaultCurrencyCode;
  let bestW = -1;
  for (const [c, w] of by) {
    if (w > bestW) {
      bestW = w;
      best = c;
    }
  }
  return best;
}

/**
 * AR-KPIs: bei mehreren ISO-Codes nur dominante Währung (größtes offenes Volumen nach Absolutbetrag), sonst voller Snapshot.
 */
export function deriveArDisplayForExpectedCashFlows(
  items: readonly OpenItemRow[],
  asOf: string,
  fullSnapshot: CentralSteeringArSnapshot,
  tenantDefaultCurrencyCode: string
): ExpectedCashFlowsArDisplay {
  const currencies = distinctCurrenciesFromOpenItems(items);
  const mc = evaluateExpectationMixedCurrencySum(currencies);
  if (mc.allowed) {
    const currencyCode =
      currencies.length === 1 ? currencies[0]! : tenantDefaultCurrencyCode;
    return { snapshot: fullSnapshot, currencyCode, showDominantOnlyNote: false };
  }
  const dominant = dominantCurrencyFromOpenItems(items, tenantDefaultCurrencyCode);
  const filtered = items.filter((i) => normalizeCurrencyCode(i.currency_code) === dominant);
  return {
    snapshot: computeArSnapshotFromItems(filtered, asOf),
    currencyCode: dominant,
    showDominantOnlyNote: true,
  };
}

/**
 * AP-Bestands-KPIs: gleiche Logik wie AR, auf offenen Verbindlichkeitszeilen.
 */
export function deriveApDisplayForExpectedCashFlows(
  rows: readonly AccountsPayableRow[],
  asOf: string,
  fullAggregates: AccountsPayableAggregates,
  tenantDefaultCurrencyCode: string
): ExpectedCashFlowsApDisplay {
  const currencies = distinctCurrenciesFromApOpenRows(rows);
  const mc = evaluateExpectationMixedCurrencySum(currencies);
  if (mc.allowed) {
    const currencyCode =
      currencies.length === 1 ? currencies[0]! : tenantDefaultCurrencyCode;
    return { aggregates: fullAggregates, currencyCode, showDominantOnlyNote: false };
  }
  const dominant = dominantCurrencyFromApRows(rows, tenantDefaultCurrencyCode);
  const filtered = rows.filter((r) => normalizeCurrencyCode(r.currencyCode) === dominant);
  return {
    aggregates: reduceAccountsPayableAggregates(filtered, asOf),
    currencyCode: dominant,
    showDominantOnlyNote: true,
  };
}

export async function loadExpectedCashFlowsPageData(
  supabase: SupabaseClient,
  tenantId: string,
  query: CentralSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<ExpectedCashFlowsPageData> {
  const apQuery = toApQuery(query);
  const [arItems, ap, apRows, cashInTotals] = await Promise.all([
    listOpenItems(supabase, tenantId, {
      customerId: query.customerId,
      evaluationDate: query.asOf,
      limit: 2000,
    }),
    loadApLiabilitiesSteeringData(supabase, tenantId, apQuery, defaultDisplayCurrencyCode),
    listAccountsPayableItems(supabase, tenantId, {
      limit: 5000,
      vendorId: query.vendorId,
      legalEntityId: query.legalEntityId,
      status: query.apStatus,
      evaluationDate: query.asOf,
    }),
    getPaymentPeriodTotals(supabase, tenantId, {
      from: query.processFrom,
      to: query.processTo,
      customerId: query.customerId,
      paymentStatus: "succeeded",
    }),
  ]);

  const ar = computeArSnapshotFromItems(arItems, query.asOf);
  const central: CentralSteeringData = {
    query,
    ar,
    ap,
    cashIn: cashInTotals,
  };

  const arDisplay = deriveArDisplayForExpectedCashFlows(
    arItems,
    query.asOf,
    ar,
    defaultDisplayCurrencyCode
  );
  const apDisplay = deriveApDisplayForExpectedCashFlows(
    apRows,
    query.asOf,
    ap.stock.aggregates,
    defaultDisplayCurrencyCode
  );

  const extraCurrencies = [
    ap.plannedOutflow.currencyCode,
    ap.executedOutflow.currencyCode,
    ap.expensesRecorded.currencyCode,
  ];
  const arDistinctCurrencyCodes = distinctSortedCurrencies(arItems, extraCurrencies);
  const expectationMixedCurrency = evaluateExpectationMixedCurrencySum(arDistinctCurrencyCodes);

  const contracts = {
    ar: getExpectedMetricContract("expected_ar_due_window_open_amounts"),
    ap: getExpectedMetricContract("expected_ap_due_window_open_amounts"),
    planned: getExpectedMetricContract("expected_planned_outflow_process_window"),
    observedCashIn: getExpectedMetricContract("observed_cash_in_reference"),
    observedExecutedOutflow: getExpectedMetricContract("observed_executed_outflow_reference"),
  };

  return {
    query,
    central,
    arDistinctCurrencyCodes,
    expectationMixedCurrency,
    arDisplay,
    apDisplay,
    contracts,
  };
}

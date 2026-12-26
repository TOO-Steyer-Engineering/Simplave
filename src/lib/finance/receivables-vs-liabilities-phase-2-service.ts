/**
 * Receivables vs Liabilities — Phase 2 Vergleichsebene (Bestand).
 * Komponiert listOpenItems, getAccountsPayableAggregates/-Aging, listAccountsPayableItems.
 * Keine Netto-/Cash-/Saldo-Logik.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { CentralSteeringQuery } from "./central-steering-query";
import type { CentralSteeringArSnapshot } from "./finance-central-steering-service";
import { computeArSnapshotFromItems } from "./finance-central-steering-service";
import { aggregateAgingBucketsFromItems, listOpenItems } from "./open-items-service";
import type { AgingBucketSummary, OpenItemRow } from "./open-items-service";
import {
  getAccountsPayableAggregates,
  getAccountsPayableAgingSummary,
  listAccountsPayableItems,
} from "./accounts-payable-service";
import type {
  AccountsPayableAggregates,
  AccountsPayableAgingSummary,
  AccountsPayableRow,
} from "./accounts-payable-types";
import {
  evaluateCrossDomainMinorAmountAggregation,
  type CrossDomainMinorAggregationOutcome,
} from "./receivables-vs-liabilities-foundation";
import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";

export function aggregateArAgingFromOpenItems(items: OpenItemRow[]): AgingBucketSummary[] {
  return aggregateAgingBucketsFromItems(items);
}

function collectCurrencyCodes(arItems: OpenItemRow[], apRows: AccountsPayableRow[]): string[] {
  const codes: string[] = [];
  for (const r of arItems) codes.push(normalizeFinanceCurrencyCode(r.currency_code));
  for (const r of apRows) codes.push(normalizeFinanceCurrencyCode(r.currencyCode));
  return codes;
}

export type ReceivablesVsLiabilitiesPhase2Data = {
  query: CentralSteeringQuery;
  ar: CentralSteeringArSnapshot;
  arAging: AgingBucketSummary[];
  apAggregates: AccountsPayableAggregates;
  apTotalOpenMinor: number;
  apAging: AccountsPayableAgingSummary[];
  crossDomainCurrency: CrossDomainMinorAggregationOutcome;
};

export async function loadReceivablesVsLiabilitiesPhase2Data(
  supabase: SupabaseClient,
  tenantId: string,
  query: CentralSteeringQuery
): Promise<ReceivablesVsLiabilitiesPhase2Data> {
  const apOpt = {
    evaluationDate: query.asOf,
    vendorId: query.vendorId,
    legalEntityId: query.legalEntityId,
    status: query.apStatus,
  };

  const apListFilters = {
    limit: 5000,
    evaluationDate: query.asOf,
    vendorId: query.vendorId,
    legalEntityId: query.legalEntityId,
    status: query.apStatus,
    openLiabilityOnly: true as const,
  };

  const [arItems, aggregates, aging, apRowsForCurrency] = await Promise.all([
    listOpenItems(supabase, tenantId, {
      customerId: query.customerId,
      evaluationDate: query.asOf,
      limit: 2000,
    }),
    getAccountsPayableAggregates(supabase, tenantId, apOpt),
    getAccountsPayableAgingSummary(supabase, tenantId, apOpt),
    listAccountsPayableItems(supabase, tenantId, apListFilters),
  ]);

  const ar = computeArSnapshotFromItems(arItems, query.asOf);
  const arAging = aggregateArAgingFromOpenItems(arItems);
  const crossDomainCurrency = evaluateCrossDomainMinorAmountAggregation(
    collectCurrencyCodes(arItems, apRowsForCurrency)
  );

  const apTotalMinor =
    aggregates.openTotalMinor +
    aggregates.dueTodayTotalMinor +
    aggregates.overdueTotalMinor +
    aggregates.noDueDateTotalMinor;

  return {
    query,
    ar,
    arAging,
    apAggregates: aggregates,
    apTotalOpenMinor: apTotalMinor,
    apAging: aging,
    crossDomainCurrency,
  };
}

/**
 * AP-KPI-Auswertungshilfen: Drilldown-URLs, Statusprädikate, Zeit-/Aggregations-Metadaten.
 * Kein Steering-Dashboard — nur Definition Layer (siehe docs/finance/AP_KPI_DEFINITIONS.md).
 */

import { Routes } from "@/lib/routes";
import type {
  AccountsPayableAgingBucket,
  AccountsPayableDueSlice,
  AccountsPayableStatus,
} from "./accounts-payable-types";
import { isOpenLiabilityRow } from "./accounts-payable-service";
import { parseIsoDateOrNull } from "./receivables-vs-liabilities-foundation";
import {
  AP_KPI_CATALOG,
  type ApAggregationKind,
  type ApKpiId,
  type ApSourceDomain,
  getApKpiDefinition,
  isApStockKpiId,
  isSourceDomainAllowedForKpi,
} from "./ap-kpi-definitions";
import { AP_LIST_QUERY, isApListAgingParam, isApListDueSliceParam } from "./ap-filter-presets";

/** Unterstützte Aggregations-Zeiträume für späteres Steering (Metadaten). */
export const AP_KPI_AGGREGATION_GRAINS = ["day", "week", "month"] as const;
export type ApKpiAggregationGrain = (typeof AP_KPI_AGGREGATION_GRAINS)[number];

export function getApKpiCatalog(): typeof AP_KPI_CATALOG {
  return AP_KPI_CATALOG;
}

export function getApKpiAggregationKind(kpiId: ApKpiId): ApAggregationKind {
  return getApKpiDefinition(kpiId).defaultAggregation;
}

export function getApKpiSupportedGrains(): readonly ApKpiAggregationGrain[] {
  return AP_KPI_AGGREGATION_GRAINS;
}

export function isSourceDomainAllowedForApKpi(
  kpiId: ApKpiId,
  source: ApSourceDomain
): boolean {
  return isSourceDomainAllowedForKpi(kpiId, source);
}

/**
 * Runtime-Check: Bestands-KPI dürfen nicht aus Zahlungsläufen oder Spesen gespeist werden.
 */
export function assertApStockKpiDoesNotAllowProcessSources(kpiId: ApKpiId): void {
  if (!isApStockKpiId(kpiId)) return;
  const d = getApKpiDefinition(kpiId);
  for (const s of d.allowedSources) {
    if (s === "vendor_payment_runs" || s === "vendor_payment_run_items" || s === "expense_receipts") {
      throw new Error(`AP stock KPI ${kpiId} must not allow source ${s}`);
    }
  }
}

/** Offene Verbindlichkeit im Sinne der Statusregeln (open / partially_paid). */
export function isApOpenLikeStatus(status: AccountsPayableStatus): boolean {
  return status === "open" || status === "partially_paid";
}

export function isApDraftStatus(status: AccountsPayableStatus): boolean {
  return status === "draft";
}

export function isApClosedStatus(status: AccountsPayableStatus): boolean {
  return status === "paid" || status === "void";
}

export function isApOverdueCandidate(
  status: AccountsPayableStatus,
  remainingMinor: number,
  dueDate: string,
  today: string
): boolean {
  if (!isOpenLiabilityRow(status, remainingMinor)) return false;
  const d = parseIsoDateOrNull(dueDate);
  if (d === null) return false;
  return d < today;
}

/**
 * User-facing Drilldown-URL je KPI (Routen semantisch korrekt: AP-Bestand vs. Zahlungsprozess vs. Spesen).
 */
export function buildApKpiDrilldownUrl(kpiId: ApKpiId): string {
  const f = Routes.finance;
  const q = new URLSearchParams();

  switch (kpiId) {
    case "open_liabilities":
      q.set(AP_LIST_QUERY.openLiability, "1");
      return `${f.accountsPayable}?${q.toString()}`;
    case "due_today_liabilities":
      q.set(AP_LIST_QUERY.openLiability, "1");
      q.set(AP_LIST_QUERY.dueSlice, "due_today");
      return `${f.accountsPayable}?${q.toString()}`;
    case "overdue_liabilities":
      q.set(AP_LIST_QUERY.openLiability, "1");
      q.set(AP_LIST_QUERY.dueSlice, "overdue");
      return `${f.accountsPayable}?${q.toString()}`;
    case "not_due_liabilities":
      q.set(AP_LIST_QUERY.openLiability, "1");
      q.set(AP_LIST_QUERY.dueSlice, "not_due");
      return `${f.accountsPayable}?${q.toString()}`;
    case "no_due_date_liabilities":
      q.set(AP_LIST_QUERY.openLiability, "1");
      q.set(AP_LIST_QUERY.dueSlice, "no_due_date");
      return `${f.accountsPayable}?${q.toString()}`;
    case "ap_aging":
      q.set(AP_LIST_QUERY.openLiability, "1");
      return `${f.accountsPayable}?${q.toString()}`;
    case "planned_outflow":
      return f.vendorPaymentRuns;
    case "executed_outflow":
      return f.vendorPaymentReporting;
    case "expenses_recorded":
      return f.expenseReceipts;
    default: {
      const _e: never = kpiId;
      return _e;
    }
  }
}

/** Drilldown auf AP-Liste mit Aging-Bucket (align mit reduceAccountsPayableAgingSummary). */
export function buildApAgingBucketDrilldownUrl(bucket: AccountsPayableAgingBucket): string {
  const q = new URLSearchParams();
  q.set(AP_LIST_QUERY.openLiability, "1");
  q.set(AP_LIST_QUERY.agingBucket, bucket);
  return `${Routes.finance.accountsPayable}?${q.toString()}`;
}

/**
 * Parst Listenseiten-Query-Parameter (AP-Liste) in Filterfelder — strikt, ohne unsichere Casts.
 */
export function parseAccountsPayableListQuery(params: {
  apOpen?: string;
  apDueSlice?: string;
  apAging?: string;
}): {
  openLiabilityOnly: boolean;
  dueSlice?: AccountsPayableDueSlice;
  agingBucket?: AccountsPayableAgingBucket;
} {
  const openLiabilityOnly = params.apOpen === "1";
  let dueSlice: AccountsPayableDueSlice | undefined;
  if (params.apDueSlice && isApListDueSliceParam(params.apDueSlice)) {
    dueSlice = params.apDueSlice;
  }
  let agingBucket: AccountsPayableAgingBucket | undefined;
  if (params.apAging && isApListAgingParam(params.apAging)) {
    agingBucket = params.apAging;
  }
  return { openLiabilityOnly, dueSlice, agingBucket };
}

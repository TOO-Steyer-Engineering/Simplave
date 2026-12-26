/**
 * AP / Liabilities Steering Phase 1 — zusammengesetzte Kennzahlen.
 * Bestand ausschließlich über accounts-payable-service (finance_accounts_payable).
 * Prozess-/Spesen-Module: eigene Abschnitte, keine Vermischung der Quellen.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { AccountsPayableAgingSummary, AccountsPayableAggregates } from "./accounts-payable-types";
import { getAccountsPayableAggregates, getAccountsPayableAgingSummary } from "./accounts-payable-service";
import type { ApLiabilitiesSteeringQuery } from "./ap-liabilities-steering-query";

/** Welches Zeitfeld für processFrom/processTo bei diesem Prozess-KPI gilt (Doku/UI). */
export type CashProcessTimeWindowAnchor =
  | "vendor_payment_run_item_created_at"
  | "executed_at"
  | "expense_date";

export type ApLiabilitiesSteeringStockSection = {
  /** Summe aller offenen Verbindlichkeiten (nicht fällig + heute + überfällig). */
  totalOpenMinor: number;
  aggregates: AccountsPayableAggregates;
  aging: AccountsPayableAgingSummary[];
};

export type ApLiabilitiesSteeringProcessAmount = {
  sumMinor: number;
  currencyCode: string;
  rowCount: number;
  /** Zeitanker für das Prozessfenster (UTC), siehe docs/finance/CASH_FLOW_FOUNDATION.md */
  timeWindowAnchor?: CashProcessTimeWindowAnchor;
};

export type ApLiabilitiesSteeringData = {
  query: ApLiabilitiesSteeringQuery;
  stock: ApLiabilitiesSteeringStockSection;
  plannedOutflow: ApLiabilitiesSteeringProcessAmount;
  executedOutflow: ApLiabilitiesSteeringProcessAmount;
  expensesRecorded: ApLiabilitiesSteeringProcessAmount;
};

/** Export für Tests; gleiche Logik wie DB-Betrag `amount_gross` → Minoreinheiten. */
export function grossAmountGrossToMinor(amountGross: unknown): number {
  const n = typeof amountGross === "string" ? parseFloat(amountGross) : Number(amountGross);
  if (Number.isNaN(n)) return 0;
  return Math.round(n * 100);
}

/**
 * Nur `finance_accounts_payable` (über accounts-payable-service).
 */
async function loadApStockSection(
  supabase: SupabaseClient,
  tenantId: string,
  q: ApLiabilitiesSteeringQuery
): Promise<ApLiabilitiesSteeringStockSection> {
  const opt = {
    evaluationDate: q.asOf,
    vendorId: q.vendorId,
    legalEntityId: q.legalEntityId,
    status: q.apStatus,
  };
  const [aggregates, aging] = await Promise.all([
    getAccountsPayableAggregates(supabase, tenantId, opt),
    getAccountsPayableAgingSummary(supabase, tenantId, opt),
  ]);
  const totalOpenMinor =
    aggregates.openTotalMinor +
    aggregates.dueTodayTotalMinor +
    aggregates.overdueTotalMinor +
    aggregates.noDueDateTotalMinor;
  return { totalOpenMinor, aggregates, aging };
}

async function loadPlannedOutflow(
  supabase: SupabaseClient,
  tenantId: string,
  q: ApLiabilitiesSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<ApLiabilitiesSteeringProcessAmount> {
  const fromIso = `${q.processFrom}T00:00:00.000Z`;
  const toIso = `${q.processTo}T23:59:59.999Z`;
  let query = supabase
    .from("vendor_payment_run_items")
    .select("amount_gross, currency_code")
    .eq("tenant_id", tenantId)
    .neq("item_status", "cancelled")
    .in("execution_status", ["pending", "submitted"])
    .gte("created_at", fromIso)
    .lte("created_at", toIso);
  if (q.vendorId) query = query.eq("payee_vendor_id", q.vendorId);
  const { data, error } = await query;
  if (error) {
    console.error("loadPlannedOutflow", error);
    return {
      sumMinor: 0,
      currencyCode: defaultDisplayCurrencyCode,
      rowCount: 0,
      timeWindowAnchor: "vendor_payment_run_item_created_at",
    };
  }
  let sumMinor = 0;
  let cur = defaultDisplayCurrencyCode;
  const rows = (data ?? []) as { amount_gross: unknown; currency_code: string | null }[];
  for (const r of rows) {
    sumMinor += grossAmountGrossToMinor(r.amount_gross);
    if (r.currency_code) cur = r.currency_code;
  }
  return {
    sumMinor,
    currencyCode: cur,
    rowCount: rows.length,
    timeWindowAnchor: "vendor_payment_run_item_created_at",
  };
}

async function loadExecutedOutflow(
  supabase: SupabaseClient,
  tenantId: string,
  q: ApLiabilitiesSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<ApLiabilitiesSteeringProcessAmount> {
  const fromIso = `${q.processFrom}T00:00:00.000Z`;
  const toIso = `${q.processTo}T23:59:59.999Z`;
  let query = supabase
    .from("vendor_payment_run_items")
    .select("amount_gross, currency_code")
    .eq("tenant_id", tenantId)
    .eq("execution_status", "executed")
    .gte("executed_at", fromIso)
    .lte("executed_at", toIso);
  if (q.vendorId) query = query.eq("payee_vendor_id", q.vendorId);
  const { data, error } = await query;
  if (error) {
    console.error("loadExecutedOutflow", error);
    return {
      sumMinor: 0,
      currencyCode: defaultDisplayCurrencyCode,
      rowCount: 0,
      timeWindowAnchor: "executed_at",
    };
  }
  let sumMinor = 0;
  let cur = defaultDisplayCurrencyCode;
  const rows = (data ?? []) as { amount_gross: unknown; currency_code: string | null }[];
  for (const r of rows) {
    sumMinor += grossAmountGrossToMinor(r.amount_gross);
    if (r.currency_code) cur = r.currency_code;
  }
  return {
    sumMinor,
    currencyCode: cur,
    rowCount: rows.length,
    timeWindowAnchor: "executed_at",
  };
}

async function loadExpensesRecorded(
  supabase: SupabaseClient,
  tenantId: string,
  q: ApLiabilitiesSteeringQuery,
  defaultDisplayCurrencyCode: string
): Promise<ApLiabilitiesSteeringProcessAmount> {
  let query = supabase
    .schema("finance")
    .from("expense_receipts")
    .select("amount_minor, currency_code")
    .eq("tenant_id", tenantId)
    .neq("status", "void")
    .gte("expense_date", q.processFrom)
    .lte("expense_date", q.processTo);
  if (q.vendorId) query = query.eq("vendor_id", q.vendorId);
  if (q.legalEntityId) query = query.eq("legal_entity_id", q.legalEntityId);
  const { data, error } = await query;
  if (error) {
    console.error("loadExpensesRecorded", error);
    return {
      sumMinor: 0,
      currencyCode: defaultDisplayCurrencyCode,
      rowCount: 0,
      timeWindowAnchor: "expense_date",
    };
  }
  let sumMinor = 0;
  let cur = defaultDisplayCurrencyCode;
  const rows = (data ?? []) as { amount_minor: unknown; currency_code: string | null }[];
  for (const r of rows) {
    const m = typeof r.amount_minor === "number" ? r.amount_minor : Number(r.amount_minor);
    sumMinor += Number.isNaN(m) ? 0 : m;
    if (r.currency_code) cur = r.currency_code;
  }
  return {
    sumMinor,
    currencyCode: cur,
    rowCount: rows.length,
    timeWindowAnchor: "expense_date",
  };
}

export async function loadApLiabilitiesSteeringData(
  supabase: SupabaseClient,
  tenantId: string,
  query: ApLiabilitiesSteeringQuery,
  /** Tenant-Standard-Anzeigewährung (`loadEffectiveRegionalSettings`); kein stilles EUR-Fallback in Produktivpfaden. */
  defaultDisplayCurrencyCode: string
): Promise<ApLiabilitiesSteeringData> {
  const [stock, plannedOutflow, executedOutflow, expensesRecorded] = await Promise.all([
    loadApStockSection(supabase, tenantId, query),
    loadPlannedOutflow(supabase, tenantId, query, defaultDisplayCurrencyCode),
    loadExecutedOutflow(supabase, tenantId, query, defaultDisplayCurrencyCode),
    loadExpensesRecorded(supabase, tenantId, query, defaultDisplayCurrencyCode),
  ]);
  return {
    query,
    stock,
    plannedOutflow,
    executedOutflow,
    expensesRecorded,
  };
}

/**
 * Finance Steering Dashboard – Zahlungseingänge über Zeit (Bewegungsmetrik).
 * Quelle: public.finance_payments (paid_at, amount, status).
 * Kundensfilter über Rechnungs-Zuordnung (invoice_id → finance_invoices.customer_id).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  aggregatePaymentRowsToWindow,
  foldPaymentInflowBucketsWindow,
  normalizeFinanceCurrencyCode,
  type PaymentInflowWindowAggregate,
} from "./finance-currency-aggregation";
import type { ReceivablesStatus } from "./open-items-service";

export type SteeringGranularity = "week" | "month";

export type SteeringPreset = "30d" | "90d" | "12m" | "ytd";

export type FinanceSteeringQuery = {
  from: string;
  to: string;
  granularity: SteeringGranularity;
  customerId?: string;
  receivablesStatus?: ReceivablesStatus;
  paymentStatus: "succeeded" | "pending" | "failed" | "refunded" | "all";
};

export type PaymentInflowCurrencySlice = {
  readonly currencyCode: string;
  readonly sumMinor: number;
  readonly count: number;
};

/** Zeit-Bucket für Cash-In; Beträge strikt nach `currencyCode` gesplittet (A3). */
export type PaymentInflowBucket = {
  readonly key: string;
  readonly label: string;
  readonly byCurrency: readonly PaymentInflowCurrencySlice[];
};

const VALID_GRAIN = new Set<string>(["week", "month"]);
const VALID_REC = new Set<string>(["open", "partial", "overdue", ""]);
const VALID_PAY = new Set<string>(["succeeded", "pending", "failed", "refunded", "all"]);

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

/** Montag (UTC) als Wochenstart */
export function startOfUtcWeekMonday(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

function bucketKeyForDate(d: Date, granularity: SteeringGranularity): string {
  if (granularity === "month") {
    return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}`;
  }
  return startOfUtcWeekMonday(d).toISOString().slice(0, 10);
}

/** Öffentliche Hilfe für Outflow-/Zeitreihen-Loader (UTC-Wochenstart Montag, Monatskalender). */
export function steeringBucketKeyForUtcDate(d: Date, granularity: SteeringGranularity): string {
  return bucketKeyForDate(d, granularity);
}

function enumerateMonthKeys(from: string, to: string): string[] {
  const out: string[] = [];
  let y = Number.parseInt(from.slice(0, 4), 10);
  let m = Number.parseInt(from.slice(5, 7), 10) - 1;
  const endY = Number.parseInt(to.slice(0, 4), 10);
  const endM = Number.parseInt(to.slice(5, 7), 10) - 1;
  while (y < endY || (y === endY && m <= endM)) {
    out.push(`${y}-${pad2(m + 1)}`);
    m += 1;
    if (m > 11) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

function enumerateWeekKeys(from: string, to: string): string[] {
  const out: string[] = [];
  let cur = startOfUtcWeekMonday(new Date(`${from}T00:00:00.000Z`));
  const end = new Date(`${to}T23:59:59.000Z`);
  const seen = new Set<string>();
  while (cur <= end) {
    const k = cur.toISOString().slice(0, 10);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(k);
    }
    cur.setUTCDate(cur.getUTCDate() + 7);
  }
  return out;
}

export function enumerateSteeringBuckets(
  from: string,
  to: string,
  granularity: SteeringGranularity
): string[] {
  return granularity === "month" ? enumerateMonthKeys(from, to) : enumerateWeekKeys(from, to);
}

export function defaultSteeringDateRange(): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 90);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

export function steeringRangeFromPreset(preset: SteeringPreset): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to);
  switch (preset) {
    case "30d":
      from.setUTCDate(from.getUTCDate() - 30);
      break;
    case "12m":
      from.setUTCMonth(from.getUTCMonth() - 12);
      break;
    case "ytd":
      return {
        from: `${to.getUTCFullYear()}-01-01`,
        to: to.toISOString().slice(0, 10),
      };
    case "90d":
    default:
      from.setUTCDate(from.getUTCDate() - 90);
  }
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

export function steeringQueryMatchesPresetRange(
  query: Pick<FinanceSteeringQuery, "from" | "to">,
  range: Pick<FinanceSteeringQuery, "from" | "to">,
): boolean {
  return query.from === range.from && query.to === range.to;
}

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

export function parseFinanceSteeringQuery(
  sp: Record<string, string | string[] | undefined>
): FinanceSteeringQuery {
  const presetRaw = getSingle(sp, "preset") as SteeringPreset | "";
  const fromIn = getSingle(sp, "from").slice(0, 10);
  const toIn = getSingle(sp, "to").slice(0, 10);
  const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

  let from: string;
  let to: string;
  if (fromIn && toIn && isDate(fromIn) && isDate(toIn)) {
    from = fromIn;
    to = toIn;
    if (from > to) {
      const t = from;
      from = to;
      to = t;
    }
  } else if (presetRaw === "30d" || presetRaw === "90d" || presetRaw === "12m" || presetRaw === "ytd") {
    ({ from, to } = steeringRangeFromPreset(presetRaw));
  } else {
    ({ from, to } = defaultSteeringDateRange());
  }

  const grainRaw = getSingle(sp, "grain");
  const granularity = VALID_GRAIN.has(grainRaw) ? (grainRaw as SteeringGranularity) : "month";

  const cust = getSingle(sp, "customer").trim();
  const customerId = cust.length > 0 ? cust : undefined;

  const recRaw = getSingle(sp, "rec_status");
  const receivablesStatus =
    recRaw && VALID_REC.has(recRaw) && recRaw !== ""
      ? (recRaw as ReceivablesStatus)
      : undefined;

  const payRaw = getSingle(sp, "pay_status");
  const paymentStatus = VALID_PAY.has(payRaw) ? (payRaw as FinanceSteeringQuery["paymentStatus"]) : "succeeded";

  return {
    from,
    to,
    granularity,
    customerId,
    receivablesStatus,
    paymentStatus,
  };
}

export function financeSteeringQueryToSearchParams(q: FinanceSteeringQuery): URLSearchParams {
  const p = new URLSearchParams();
  p.set("from", q.from);
  p.set("to", q.to);
  p.set("grain", q.granularity);
  if (q.customerId) p.set("customer", q.customerId);
  if (q.receivablesStatus) p.set("rec_status", q.receivablesStatus);
  if (q.paymentStatus !== "succeeded") p.set("pay_status", q.paymentStatus);
  return p;
}

async function loadInvoiceIdsForCustomer(
  supabase: SupabaseClient,
  tenantId: string,
  customerId: string
): Promise<string[]> {
  const { data } = await supabase
    .from("finance_invoices")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("customer_id", customerId);
  return (data ?? []).map((r) => r.id as string).filter(Boolean);
}

type PaymentRow = {
  amount: number | null;
  paid_at: string | null;
  status: string;
  currency_code: string | null;
};

async function loadPaymentsInDateRange(
  supabase: SupabaseClient,
  tenantId: string,
  fromDate: string,
  toDate: string,
  paymentStatus: FinanceSteeringQuery["paymentStatus"],
  invoiceIds: string[] | null
): Promise<PaymentRow[]> {
  const fromIso = `${fromDate}T00:00:00.000Z`;
  const toIso = `${toDate}T23:59:59.999Z`;

  const baseSelect = () =>
    supabase
      .from("finance_payments")
      .select("amount, paid_at, status, currency_code")
      .eq("tenant_id", tenantId)
      .gte("paid_at", fromIso)
      .lte("paid_at", toIso)
      .not("paid_at", "is", null)
      .order("paid_at", { ascending: true });

  const applyStatus = (q: ReturnType<typeof baseSelect>) => {
    if (paymentStatus === "all") return q;
    return q.eq("status", paymentStatus);
  };

  const results: PaymentRow[] = [];

  if (invoiceIds !== null) {
    if (invoiceIds.length === 0) return [];
    const chunk = 400;
    for (let i = 0; i < invoiceIds.length; i += chunk) {
      const part = invoiceIds.slice(i, i + chunk);
      let q = applyStatus(baseSelect()).in("invoice_id", part);
      const { data, error } = await q;
      if (error) {
        console.error("finance-steering loadPayments (chunk):", error);
        return results;
      }
      results.push(...((data ?? []) as PaymentRow[]));
    }
    return results;
  }

  let offset = 0;
  const pageSize = 1000;
  for (;;) {
    let q = applyStatus(baseSelect()).range(offset, offset + pageSize - 1);
    const { data, error } = await q;
    if (error) {
      console.error("finance-steering loadPayments:", error);
      return results;
    }
    const rows = (data ?? []) as PaymentRow[];
    results.push(...rows);
    if (rows.length < pageSize) break;
    offset += pageSize;
  }
  return results;
}

/** Fensteraggregation aus gebucketteten Cash-In-Buckets (gleiche Bucket-Menge wie Chart). */
export function sumPaymentInflowBucketsWindow(
  buckets: readonly PaymentInflowBucket[]
): PaymentInflowWindowAggregate {
  return foldPaymentInflowBucketsWindow(buckets);
}

export type { PaymentInflowWindowAggregate } from "./finance-currency-aggregation";

function slicesForBucketMap(m: Map<string, { sumMinor: number; count: number }>): PaymentInflowCurrencySlice[] {
  return [...m.entries()]
    .map(([currencyCode, v]) => ({
      currencyCode: normalizeFinanceCurrencyCode(currencyCode),
      sumMinor: v.sumMinor,
      count: v.count,
    }))
    .filter((s) => s.sumMinor !== 0 || s.count > 0)
    .sort((a, b) => a.currencyCode.localeCompare(b.currencyCode));
}

export function aggregatePaymentsIntoBuckets(
  payments: PaymentRow[],
  orderedKeys: string[],
  granularity: SteeringGranularity
): PaymentInflowBucket[] {
  const acc = new Map<string, Map<string, { sumMinor: number; count: number }>>();
  for (const k of orderedKeys) acc.set(k, new Map());

  for (const row of payments) {
    if (!row.paid_at) continue;
    const d = new Date(row.paid_at);
    const key = bucketKeyForDate(d, granularity);
    if (!acc.has(key)) continue;
    const curMap = acc.get(key)!;
    const code = normalizeFinanceCurrencyCode(row.currency_code);
    const minor = Math.round((row.amount ?? 0) * 100);
    const cur = curMap.get(code) ?? { sumMinor: 0, count: 0 };
    cur.count += 1;
    cur.sumMinor += minor;
    curMap.set(code, cur);
  }

  return orderedKeys.map((key) => {
    const label = granularity === "month" ? key : key;
    return {
      key,
      label,
      byCurrency: slicesForBucketMap(acc.get(key)!),
    };
  });
}

export async function getPaymentInflowBuckets(
  supabase: SupabaseClient,
  tenantId: string,
  query: FinanceSteeringQuery
): Promise<PaymentInflowBucket[]> {
  const keys = enumerateSteeringBuckets(query.from, query.to, query.granularity);
  const invoiceIds = query.customerId
    ? await loadInvoiceIdsForCustomer(supabase, tenantId, query.customerId)
    : null;

  const payments = await loadPaymentsInDateRange(
    supabase,
    tenantId,
    query.from,
    query.to,
    query.paymentStatus,
    query.customerId ? invoiceIds : null
  );
  return aggregatePaymentsIntoBuckets(payments, keys, query.granularity);
}

export async function getPaymentPeriodTotals(
  supabase: SupabaseClient,
  tenantId: string,
  query: Pick<FinanceSteeringQuery, "from" | "to" | "customerId" | "paymentStatus">
): Promise<PaymentInflowWindowAggregate> {
  const invoiceIds = query.customerId
    ? await loadInvoiceIdsForCustomer(supabase, tenantId, query.customerId)
    : null;
  const payments = await loadPaymentsInDateRange(
    supabase,
    tenantId,
    query.from,
    query.to,
    query.paymentStatus,
    query.customerId ? invoiceIds : null
  );
  return aggregatePaymentRowsToWindow(payments);
}

export type FinanceCustomerOption = { id: string; name: string | null };

export async function listFinanceCustomersForSteering(
  supabase: SupabaseClient,
  tenantId: string,
  limit = 300
): Promise<FinanceCustomerOption[]> {
  const { data, error } = await supabase
    .from("finance_customers")
    .select("id, name")
    .eq("tenant_id", tenantId)
    .order("name", { ascending: true, nullsFirst: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as FinanceCustomerOption[];
}

/**
 * Finance-Plus Receivables Analytics – Aggregationen auf Basis von listOpenItems.
 * Kanonischer Pfad: open-items-service (public.finance_invoices, public.finance_payments).
 * Siehe COLLECTIONS_PRIORITIZATION.md, DUNNING_ELIGIBILITY_V2.md.
 */

import { normalizeFinanceCurrencyCode } from "./finance-currency-aggregation";
import type { AgingBucket, OpenItemRow, ReceivablesStatus } from "./open-items-service";
import {
  type PriorityBand,
  type PriorityBandSummary,
  buildPriorityBandSummaries,
  priorityBandForRow,
} from "./receivables-priority";

export type CustomerSegmentRow = {
  customerId: string;
  customerName: string | null;
  invoiceCount: number;
  sumOpenCents: number;
};

/** Offener Betrag in Cent – Schwellen für Collections-Relevanz (segmentiert). */
export type MinAmountSegmentKey = "lt_1k" | "1k_5k" | "5k_25k" | "gte_25k";

export type MinAmountSegmentRow = {
  key: MinAmountSegmentKey;
  count: number;
  sumCents: number;
};

export type { PriorityBand, PriorityBandSummary };

const MIN_1K = 100_000;
const MIN_5K = 500_000;
const MIN_25K = 2_500_000;

/**
 * Top-Kunden nach Summe offener Posten.
 */
export function buildCustomerSegments(items: OpenItemRow[], topN: number): CustomerSegmentRow[] {
  const byCustomer = new Map<string, { name: string | null; count: number; sum: number }>();
  for (const row of items) {
    const cur = byCustomer.get(row.customer_id) ?? {
      name: row.customer_name,
      count: 0,
      sum: 0,
    };
    cur.count += 1;
    cur.sum += row.open_amount_cents;
    if (!cur.name && row.customer_name) cur.name = row.customer_name;
    byCustomer.set(row.customer_id, cur);
  }
  return [...byCustomer.entries()]
    .map(([customerId, v]) => ({
      customerId,
      customerName: v.name,
      invoiceCount: v.count,
      sumOpenCents: v.sum,
    }))
    .sort((a, b) => b.sumOpenCents - a.sumOpenCents)
    .slice(0, topN);
}

/** Kanonische Mindestbetrag-Segmentierung pro Rechnung (Cent). */
export function getMinAmountSegmentKey(openCents: number): MinAmountSegmentKey {
  if (openCents < MIN_1K) return "lt_1k";
  if (openCents < MIN_5K) return "1k_5k";
  if (openCents < MIN_25K) return "5k_25k";
  return "gte_25k";
}

export { priorityBandForRow };

export type PlusAnalyticsViewFilters = {
  aging?: AgingBucket;
  minSeg?: MinAmountSegmentKey;
  priority?: PriorityBand;
  customerId?: string;
};

const AGING_SET: AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];
const MIN_SEG_SET: MinAmountSegmentKey[] = ["lt_1k", "1k_5k", "5k_25k", "gte_25k"];
const PRI_SET: PriorityBand[] = ["high", "medium", "low"];

/**
 * Parst URL-Query-Parameter für Plus-Analytics (UI + Export identisch).
 */
export function parsePlusAnalyticsViewFilters(
  sp: URLSearchParams | { get: (k: string) => string | null }
): PlusAnalyticsViewFilters {
  const agingRaw = sp.get("aging");
  const aging =
    agingRaw && (AGING_SET as string[]).includes(agingRaw) ? (agingRaw as AgingBucket) : undefined;
  const minSegRaw = sp.get("minSeg");
  const minSeg =
    minSegRaw && (MIN_SEG_SET as string[]).includes(minSegRaw)
      ? (minSegRaw as MinAmountSegmentKey)
      : undefined;
  const priorityRaw = sp.get("priority");
  const priority =
    priorityRaw && (PRI_SET as string[]).includes(priorityRaw) ? (priorityRaw as PriorityBand) : undefined;
  const customer = sp.get("customer")?.trim();
  const customerId = customer && customer.length > 0 ? customer : undefined;

  const out: PlusAnalyticsViewFilters = {};
  if (aging) out.aging = aging;
  if (minSeg) out.minSeg = minSeg;
  if (priority) out.priority = priority;
  if (customerId) out.customerId = customerId;
  return out;
}

/** Query-String für Links und CSV (gleiche Parameter wie parsePlusAnalyticsViewFilters). */
export function plusAnalyticsFiltersToQueryString(f: PlusAnalyticsViewFilters): string {
  const p = new URLSearchParams();
  if (f.aging) p.set("aging", f.aging);
  if (f.minSeg) p.set("minSeg", f.minSeg);
  if (f.priority) p.set("priority", f.priority);
  if (f.customerId) p.set("customer", f.customerId);
  return p.toString();
}

/** Anzahl je Receivables-Status innerhalb jedes Aging-Buckets (erweiterte Kreuztabelle). */
export function buildAgingStatusCrossCounts(
  items: OpenItemRow[]
): { aging: AgingBucket; open: number; partial: number; overdue: number }[] {
  const buckets: AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];
  const statuses: ReceivablesStatus[] = ["open", "partial", "overdue"];
  return buckets.map((aging) => {
    const sub = items.filter((i) => i.aging_bucket === aging);
    const count = (s: ReceivablesStatus) => sub.filter((i) => i.receivables_status === s).length;
    return {
      aging,
      open: count("open"),
      partial: count("partial"),
      overdue: count("overdue"),
    };
  });
}

/** Aging × Prioritätsband – gleiche Ableitung wie {@link priorityBandForRow}. */
export function buildAgingPriorityCrossCounts(
  items: OpenItemRow[]
): { aging: AgingBucket; high: number; medium: number; low: number }[] {
  const buckets: AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];
  return buckets.map((aging) => {
    const sub = items.filter((i) => i.aging_bucket === aging);
    return {
      aging,
      high: sub.filter((i) => priorityBandForRow(i) === "high").length,
      medium: sub.filter((i) => priorityBandForRow(i) === "medium").length,
      low: sub.filter((i) => priorityBandForRow(i) === "low").length,
    };
  });
}

/**
 * Mindestbetrag in EUR fürs Open-Items-Formularfeld `minAmount` (Untergrenze; kein Oberlimit im Basic-Filter).
 * `lt_1k`: kein passender Single-Parameter → null (Link nur zur ungefilterten Arbeitsliste).
 */
export function openItemsMinAmountEurForMinSeg(key: MinAmountSegmentKey): string | null {
  switch (key) {
    case "lt_1k":
      return null;
    case "1k_5k":
      return "1000";
    case "5k_25k":
      return "5000";
    case "gte_25k":
      return "25000";
    default:
      return null;
  }
}

/**
 * Filtert die Open-Item-Liste für Analytics-Ansicht und Export (nach listOpenItems).
 */
export function filterOpenItemsForPlusView(
  items: OpenItemRow[],
  f: PlusAnalyticsViewFilters
): OpenItemRow[] {
  let rows = items;
  if (f.customerId) rows = rows.filter((r) => r.customer_id === f.customerId);
  if (f.aging) rows = rows.filter((r) => r.aging_bucket === f.aging);
  if (f.minSeg) rows = rows.filter((r) => getMinAmountSegmentKey(r.open_amount_cents) === f.minSeg);
  if (f.priority) rows = rows.filter((r) => priorityBandForRow(r) === f.priority);
  return rows;
}

/**
 * Verteilung nach Mindestbetrag (offener Betrag pro Rechnung).
 */
export function buildMinAmountSegments(items: OpenItemRow[]): MinAmountSegmentRow[] {
  const keys: MinAmountSegmentKey[] = ["lt_1k", "1k_5k", "5k_25k", "gte_25k"];
  const acc = new Map<MinAmountSegmentKey, { count: number; sumCents: number }>();
  for (const k of keys) acc.set(k, { count: 0, sumCents: 0 });
  for (const row of items) {
    const k = getMinAmountSegmentKey(row.open_amount_cents);
    const cur = acc.get(k)!;
    cur.count += 1;
    cur.sumCents += row.open_amount_cents;
  }
  return keys.map((key) => {
    const { count, sumCents } = acc.get(key)!;
    return { key, count, sumCents };
  });
}

/** @deprecated Verwende buildPriorityBandSummaries aus receivables-priority.ts */
export function buildPriorityBands(items: OpenItemRow[]): PriorityBandSummary[] {
  return buildPriorityBandSummaries(items);
}

export function filterDunningEligibleSorted(items: OpenItemRow[], limit: number): OpenItemRow[] {
  return items
    .filter((r) => r.is_dunning_eligible)
    .sort((a, b) => {
      if (a.days_overdue !== b.days_overdue) return b.days_overdue - a.days_overdue;
      return b.open_amount_cents - a.open_amount_cents;
    })
    .slice(0, limit);
}

/** Summiert offene Beträge je Dokumentwährung — kein stiller FX (Steering-/Open-Items-Vertrag). */
export function sumOpenAmountsByCurrency(
  items: ReadonlyArray<{ open_amount_cents: number; currency_code: string }>
): Map<string, number> {
  const m = new Map<string, number>();
  for (const row of items) {
    const c = normalizeFinanceCurrencyCode(row.currency_code);
    m.set(c, (m.get(c) ?? 0) + row.open_amount_cents);
  }
  return m;
}

export function formatPlusOpenAmountsByCurrencyLine(
  byCur: ReadonlyMap<string, number>,
  formatCurrency: (cents: number, code: string) => string
): string {
  const codes = [...byCur.keys()].sort((a, b) => a.localeCompare(b));
  const nonZero = codes.filter((c) => (byCur.get(c) ?? 0) > 0);
  if (nonZero.length === 0) return "–";
  return nonZero.map((c) => formatCurrency(byCur.get(c)!, c)).join(" · ");
}

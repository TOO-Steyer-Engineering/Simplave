/**
 * Receivables Saved Views – Persistenz spiegelt ausschließlich kanonische URL-Parameter
 * (Open Items bzw. Plus Analytics), keine zweite Filtersemantik.
 */

import {
  parseOpenItemsDueSlice,
  parseOpenItemsSortMode,
  type AgingBucket,
  type OpenItemsSortMode,
  type ReceivablesStatus,
} from "./open-items-service";
import type { PlusAnalyticsViewFilters } from "./receivables-plus-analytics";
import {
  parsePlusAnalyticsViewFilters,
  plusAnalyticsFiltersToQueryString,
} from "./receivables-plus-analytics";
import type { PriorityBand } from "./receivables-priority";

export type ReceivablesSavedViewSurface = "plus_analytics" | "open_items";

/** Kanonische Open-Items-Query (gleiche Keys wie Export/UI). */
export type OpenItemsCanonicalQuery = {
  overdue?: "1";
  dunning?: "1";
  q?: string;
  customer?: string;
  aging?: AgingBucket;
  status?: ReceivablesStatus;
  minAmount?: string;
  priority?: PriorityBand;
  /** YYYY-MM-DD — gleicher Key wie Open-Items-Seite / Export */
  asOf?: string;
  /** due_today | overdue | due_soon | not_due | no_due_date — wie `parseOpenItemsDueSlice` */
  dueSlice?: string;
  /** Nur Zeilen mit aktiver Legacy-Mahnung (Brücke) — gleicher Key wie Open-Items-Seite / Export */
  legacyDunning?: "1";
  /** FARW2: priority | oldest_due | largest_open */
  sort?: OpenItemsSortMode;
};

const AGING: AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];
const STATUS: ReceivablesStatus[] = ["open", "partial", "overdue"];
const PRI: PriorityBand[] = ["high", "medium", "low"];
const SORT: OpenItemsSortMode[] = ["priority", "oldest_due", "largest_open"];
const ASOF_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(v: unknown): string | undefined {
  if (v === null || v === undefined) return undefined;
  if (typeof v !== "string") return undefined;
  const t = v.trim();
  return t.length ? t : undefined;
}

/**
 * Baut die kanonische Open-Items-Query aus dem gleichen Zustand wie die Open-Items-Seite / Export.
 * Keine zweite Semantik — nur dieselben Felder wie {@link openItemsCanonicalToQueryString}.
 */
export function buildOpenItemsCanonicalQueryFromPageParams(args: {
  overdueOne: boolean;
  dunningEligibleOnly: boolean;
  legacyDunningActiveOnly?: boolean;
  search?: string;
  customerId?: string;
  agingBucket?: AgingBucket;
  receivablesStatus?: ReceivablesStatus;
  minAmountRaw?: string | null;
  priorityBand?: PriorityBand;
  evaluationDate?: string;
  dueSlice?: string | null;
  dueSliceRaw?: string | null;
  /** FARW2 — gleiche Semantik wie `sort`-URL-Parameter */
  sortMode?: OpenItemsSortMode | null;
}): OpenItemsCanonicalQuery {
  const out: OpenItemsCanonicalQuery = {};
  if (args.overdueOne) out.overdue = "1";
  if (args.dunningEligibleOnly) out.dunning = "1";
  if (args.legacyDunningActiveOnly) out.legacyDunning = "1";
  const q = str(args.search);
  if (q) out.q = q;
  const customer = str(args.customerId);
  if (customer) out.customer = customer;
  if (args.agingBucket && AGING.includes(args.agingBucket)) out.aging = args.agingBucket;
  if (args.receivablesStatus && STATUS.includes(args.receivablesStatus)) out.status = args.receivablesStatus;
  const minAmount = str(args.minAmountRaw);
  if (minAmount) out.minAmount = minAmount;
  if (args.priorityBand && PRI.includes(args.priorityBand)) out.priority = args.priorityBand;
  const asOf = str(args.evaluationDate);
  if (asOf && ASOF_RE.test(asOf)) out.asOf = asOf;
  const dueRaw = str(args.dueSliceRaw);
  if (dueRaw && args.dueSlice && parseOpenItemsDueSlice(dueRaw)) out.dueSlice = dueRaw;
  if (args.sortMode && SORT.includes(args.sortMode)) out.sort = args.sortMode;
  return out;
}

/**
 * Liest gespeichertes JSON und validiert gegen dieselben Regeln wie Open-Items-Seite/Export.
 */
export function parseOpenItemsFiltersFromStored(filters: unknown): OpenItemsCanonicalQuery {
  if (filters === null || typeof filters !== "object") return {};
  const o = filters as Record<string, unknown>;
  const out: OpenItemsCanonicalQuery = {};
  if (o.overdue === "1") out.overdue = "1";
  if (o.dunning === "1") out.dunning = "1";
  if (o.legacyDunning === "1") out.legacyDunning = "1";
  const q = str(o.q);
  if (q) out.q = q;
  const customer = str(o.customer);
  if (customer) out.customer = customer;
  const agingRaw = str(o.aging);
  if (agingRaw && AGING.includes(agingRaw as AgingBucket)) out.aging = agingRaw as AgingBucket;
  const statusRaw = str(o.status);
  if (statusRaw && STATUS.includes(statusRaw as ReceivablesStatus)) out.status = statusRaw as ReceivablesStatus;
  const minAmount = str(o.minAmount);
  if (minAmount) out.minAmount = minAmount;
  const p = str(o.priority);
  if (p && PRI.includes(p as PriorityBand)) out.priority = p as PriorityBand;
  const asOf = str(o.asOf);
  if (asOf && ASOF_RE.test(asOf)) out.asOf = asOf;
  const dueSliceRaw = str(o.dueSlice);
  if (dueSliceRaw && parseOpenItemsDueSlice(dueSliceRaw)) out.dueSlice = dueSliceRaw;
  const sortRaw = str(o.sort);
  const sortParsed = sortRaw ? parseOpenItemsSortMode(sortRaw) : undefined;
  if (sortParsed) out.sort = sortParsed;
  return out;
}

export function openItemsCanonicalToQueryString(f: OpenItemsCanonicalQuery): string {
  const p = new URLSearchParams();
  if (f.overdue === "1") p.set("overdue", "1");
  if (f.dunning === "1") p.set("dunning", "1");
  if (f.aging) p.set("aging", f.aging);
  if (f.status) p.set("status", f.status);
  if (f.minAmount) p.set("minAmount", f.minAmount);
  if (f.q) p.set("q", f.q);
  if (f.customer) p.set("customer", f.customer);
  if (f.priority) p.set("priority", f.priority);
  if (f.asOf) p.set("asOf", f.asOf);
  if (f.dueSlice) p.set("dueSlice", f.dueSlice);
  if (f.legacyDunning === "1") p.set("legacyDunning", "1");
  if (f.sort && f.sort !== "priority") p.set("sort", f.sort);
  return p.toString();
}

/** Nur definierte Schlüssel für JSONB (kanonisch, ohne leere Strings). */
export function openItemsCanonicalToStorableJson(f: OpenItemsCanonicalQuery): Record<string, string> {
  const p = new URLSearchParams(openItemsCanonicalToQueryString(f));
  const out: Record<string, string> = {};
  p.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export function plusFiltersToStorableJson(f: PlusAnalyticsViewFilters): Record<string, string> {
  const qs = plusAnalyticsFiltersToQueryString(f);
  if (!qs) return {};
  const p = new URLSearchParams(qs);
  const out: Record<string, string> = {};
  p.forEach((v, k) => {
    out[k] = v;
  });
  return out;
}

export function parsePlusFiltersFromStored(filters: unknown): PlusAnalyticsViewFilters {
  if (filters === null || typeof filters !== "object") return {};
  const o = filters as Record<string, unknown>;
  const sp = new URLSearchParams();
  for (const k of ["aging", "minSeg", "priority", "customer"] as const) {
    const v = str(o[k]);
    if (v) sp.set(k, v);
  }
  return parsePlusAnalyticsViewFilters(sp);
}

export function storableJsonToPlusFilters(obj: Record<string, unknown>): PlusAnalyticsViewFilters {
  return parsePlusFiltersFromStored(obj);
}

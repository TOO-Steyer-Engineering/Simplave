import { Routes } from "@/lib/routes";
import type { AgingBucket, OpenItemsDueSlice, OpenItemsSortMode, PriorityBand, ReceivablesStatus } from "./open-items-service";
import { parseOpenItemsDueSlice, parseOpenItemsSortMode } from "./open-items-service";

export type OpenItemsPageQuery = {
  overdue?: boolean;
  dunning?: boolean;
  legacyDunning?: boolean;
  q?: string;
  customer?: string;
  aging?: AgingBucket;
  status?: ReceivablesStatus;
  minAmount?: string;
  priority?: PriorityBand;
  asOf?: string;
  dueSlice?: OpenItemsDueSlice;
  sort?: OpenItemsSortMode;
};

const AGING_BUCKETS: readonly AgingBucket[] = ["current", "1_30", "31_60", "61_90", "90_plus"];
const RECEIVABLES_STATUSES: readonly ReceivablesStatus[] = ["open", "partial", "overdue"];
const PRIORITY_BANDS: readonly PriorityBand[] = ["high", "medium", "low"];

function getSingle(sp: Record<string, string | string[] | undefined>, key: string): string {
  const v = sp[key];
  if (typeof v === "string") return v;
  if (Array.isArray(v) && v[0]) return v[0];
  return "";
}

function parseAging(raw: string): AgingBucket | undefined {
  return AGING_BUCKETS.includes(raw as AgingBucket) ? (raw as AgingBucket) : undefined;
}

function parseStatus(raw: string): ReceivablesStatus | undefined {
  return RECEIVABLES_STATUSES.includes(raw as ReceivablesStatus)
    ? (raw as ReceivablesStatus)
    : undefined;
}

function parsePriority(raw: string): PriorityBand | undefined {
  return PRIORITY_BANDS.includes(raw as PriorityBand) ? (raw as PriorityBand) : undefined;
}

function parseAsOf(raw: string): string | undefined {
  const t = raw.trim();
  return t && /^\d{4}-\d{2}-\d{2}$/.test(t) ? t : undefined;
}

export function parseOpenItemsPageQuery(
  sp: Record<string, string | string[] | undefined>,
): OpenItemsPageQuery {
  const dueSliceRaw = getSingle(sp, "dueSlice");
  const sortMode = parseOpenItemsSortMode(getSingle(sp, "sort") || undefined);

  return {
    overdue: getSingle(sp, "overdue") === "1" ? true : undefined,
    dunning: getSingle(sp, "dunning") === "1" ? true : undefined,
    legacyDunning: getSingle(sp, "legacyDunning") === "1" ? true : undefined,
    q: getSingle(sp, "q").trim() || undefined,
    customer: getSingle(sp, "customer").trim() || undefined,
    aging: parseAging(getSingle(sp, "aging")),
    status: parseStatus(getSingle(sp, "status")),
    minAmount: getSingle(sp, "minAmount").trim() || undefined,
    priority: parsePriority(getSingle(sp, "priority")),
    asOf: parseAsOf(getSingle(sp, "asOf")),
    dueSlice: parseOpenItemsDueSlice(dueSliceRaw || undefined),
    sort: sortMode && sortMode !== "priority" ? sortMode : undefined,
  };
}

export function serializeOpenItemsPageQuery(query: OpenItemsPageQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.overdue) params.set("overdue", "1");
  if (query.dunning) params.set("dunning", "1");
  if (query.legacyDunning) params.set("legacyDunning", "1");
  if (query.q?.trim()) params.set("q", query.q.trim());
  if (query.customer?.trim()) params.set("customer", query.customer.trim());
  if (query.aging) params.set("aging", query.aging);
  if (query.status) params.set("status", query.status);
  if (query.minAmount?.trim()) params.set("minAmount", query.minAmount.trim());
  if (query.priority) params.set("priority", query.priority);
  if (query.asOf) params.set("asOf", query.asOf);
  if (query.dueSlice) params.set("dueSlice", query.dueSlice);
  if (query.sort && query.sort !== "priority") params.set("sort", query.sort);
  return params;
}

export function buildOpenItemsHref(query: OpenItemsPageQuery): string {
  const qs = serializeOpenItemsPageQuery(query).toString();
  return qs ? `${Routes.finance.openItems}?${qs}` : Routes.finance.openItems;
}

export function openItemsFiltersActive(query: OpenItemsPageQuery): boolean {
  return Boolean(
    query.overdue ||
      query.dunning ||
      query.legacyDunning ||
      query.q?.trim() ||
      query.customer?.trim() ||
      query.aging ||
      query.status ||
      query.minAmount?.trim() ||
      query.priority ||
      query.asOf ||
      query.dueSlice ||
      (query.sort && query.sort !== "priority"),
  );
}

export function openItemsPageQueryToServiceFilters(query: OpenItemsPageQuery) {
  const minAmountCents =
    query.minAmount != null && query.minAmount !== ""
      ? Math.round(parseFloat(query.minAmount) * 100)
      : undefined;

  return {
    overdueOnly: Boolean(query.overdue),
    dunningEligibleOnly: Boolean(query.dunning),
    search: query.q?.trim(),
    customerId: query.customer?.trim() || undefined,
    agingBucket: query.aging,
    receivablesStatus: query.status,
    minAmountCents: minAmountCents != null && minAmountCents > 0 ? minAmountCents : undefined,
    priorityBand: query.priority,
    evaluationDate: query.asOf,
    dueSlice: query.dueSlice,
    limit: 500 as const,
    sortMode: query.sort ?? ("priority" as OpenItemsSortMode),
  };
}

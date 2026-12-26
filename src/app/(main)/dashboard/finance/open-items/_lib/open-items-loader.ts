import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReceivablesSavedViewRowDTO } from "@/app/(main)/dashboard/finance/_actions/receivables-saved-views";
import {
  enrichOpenItemsWithLegacyDunningBridge,
  legacyDunningClaimIsActiveDisplay,
} from "@/lib/finance/dunning-receivables-bridge-read";
import {
  getAgingBuckets,
  getPriorityBandSummariesForTenant,
  listOpenItems,
  summarizeOpenItemsMonetaryTotals,
  type AgingBucket,
  type OpenItemRow,
  type OpenItemsSortMode,
  type PriorityBand,
  type ReceivablesStatus,
} from "@/lib/finance/open-items-service";
import {
  openItemsPageQueryToServiceFilters,
  parseOpenItemsPageQuery,
  type OpenItemsPageQuery,
} from "@/lib/finance/open-items-query";
import { buildOpenItemsCanonicalQueryFromPageParams } from "@/lib/finance/receivables-saved-views";

export type OpenItemsPageData = {
  items: OpenItemRow[];
  query: OpenItemsPageQuery;
  sortMode: OpenItemsSortMode;
  legacyDunningActiveOnly: boolean;
  resultTotals: ReturnType<typeof summarizeOpenItemsMonetaryTotals>;
  agingBuckets: Awaited<ReturnType<typeof getAgingBuckets>>;
  prioritySummaries: Awaited<ReturnType<typeof getPriorityBandSummariesForTenant>>;
  savedViews: readonly ReceivablesSavedViewRowDTO[];
  currentOpenFilters: ReturnType<typeof buildOpenItemsCanonicalQueryFromPageParams>;
};

export async function loadOpenItemsPageData(
  supabase: SupabaseClient,
  tenantId: string,
  searchParams: Record<string, string | string[] | undefined>,
  savedViews: readonly ReceivablesSavedViewRowDTO[],
): Promise<OpenItemsPageData> {
  const query = parseOpenItemsPageQuery(searchParams);
  const legacyDunningActiveOnly = Boolean(query.legacyDunning);
  const filters = openItemsPageQueryToServiceFilters(query);
  const sortMode = filters.sortMode;

  const [rawItems, agingBuckets, prioritySummaries] = await Promise.all([
    listOpenItems(supabase, tenantId, filters),
    getAgingBuckets(supabase, tenantId),
    getPriorityBandSummariesForTenant(supabase, tenantId),
  ]);

  let items = await enrichOpenItemsWithLegacyDunningBridge(supabase, tenantId, rawItems);
  if (legacyDunningActiveOnly) {
    items = items.filter((r) =>
      legacyDunningClaimIsActiveDisplay(r.legacy_dunning_bridge?.claim ?? { kind: "unmapped" }),
    );
  }

  const currentOpenFilters = buildOpenItemsCanonicalQueryFromPageParams({
    overdueOne: filters.overdueOnly,
    dunningEligibleOnly: filters.dunningEligibleOnly,
    legacyDunningActiveOnly,
    search: query.q,
    customerId: query.customer,
    agingBucket: query.aging as AgingBucket | undefined,
    receivablesStatus: query.status as ReceivablesStatus | undefined,
    minAmountRaw: query.minAmount,
    priorityBand: query.priority as PriorityBand | undefined,
    evaluationDate: query.asOf,
    dueSlice: query.dueSlice,
    dueSliceRaw: query.dueSlice,
    sortMode: sortMode === "priority" ? null : sortMode,
  });

  return {
    items,
    query,
    sortMode,
    legacyDunningActiveOnly,
    resultTotals: summarizeOpenItemsMonetaryTotals(items),
    agingBuckets,
    prioritySummaries,
    savedViews,
    currentOpenFilters,
  };
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { enrichOpenItemsWithLegacyDunningBridge } from "@/lib/finance/dunning-receivables-bridge-read";
import {
  getAgingBuckets,
  getDunningEligibleSummary,
  getOpenItemsAggregates,
  getPriorityBandSummariesForTenant,
  getReceivablesStatusSummary,
  listOpenItems,
} from "@/lib/finance/open-items-service";
import type { ReceivablesReportingPageData } from "@/lib/finance/receivables-reporting-types";

export async function loadReceivablesReportingPageData(
  supabase: SupabaseClient,
  tenantId: string,
): Promise<ReceivablesReportingPageData> {
  const [
    aggregates,
    agingBuckets,
    statusSummary,
    prioritySummaries,
    dunningEligible,
    dunningEligibleListRaw,
  ] = await Promise.all([
    getOpenItemsAggregates(supabase, tenantId),
    getAgingBuckets(supabase, tenantId),
    getReceivablesStatusSummary(supabase, tenantId),
    getPriorityBandSummariesForTenant(supabase, tenantId),
    getDunningEligibleSummary(supabase, tenantId),
    listOpenItems(supabase, tenantId, { dunningEligibleOnly: true, limit: 10 }),
  ]);

  const dunningEligibleList = await enrichOpenItemsWithLegacyDunningBridge(
    supabase,
    tenantId,
    dunningEligibleListRaw,
  );

  return {
    aggregates,
    agingBuckets,
    statusSummary,
    prioritySummaries,
    dunningEligible,
    dunningEligibleList,
  };
}

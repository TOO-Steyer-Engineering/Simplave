import type { DunningEligibleSummary, OpenItemsAggregates } from "@/lib/finance/open-items-service";
import type { AgingBucketSummary, ReceivablesStatusSummary } from "@/lib/finance/open-items-service";
import type { OpenItemRow } from "@/lib/finance/open-items-service";
import type { PriorityBandSummary } from "@/lib/finance/receivables-priority";

export type ReceivablesReportingPageData = {
  aggregates: OpenItemsAggregates;
  agingBuckets: AgingBucketSummary[];
  statusSummary: ReceivablesStatusSummary[];
  prioritySummaries: PriorityBandSummary[];
  dunningEligible: DunningEligibleSummary;
  dunningEligibleList: OpenItemRow[];
};

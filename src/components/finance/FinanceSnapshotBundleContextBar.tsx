import { Badge } from "@/components/ui/badge";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";

export type FinanceSnapshotBundleContextBarLabels = {
  activeFiltersLabel: string;
  grainMonth: string;
  grainWeek: string;
  allCustomers: string;
  allVendors: string;
  allLegalEntities: string;
};

type Props = {
  query: CentralSteeringQuery;
  trendGrain?: "week" | "month" | null;
  displayCurrencyCode: string;
  customerLabel?: string | null;
  vendorLabel?: string | null;
  legalEntityLabel?: string | null;
  labels: FinanceSnapshotBundleContextBarLabels;
};

export function FinanceSnapshotBundleContextBar({
  query,
  trendGrain,
  displayCurrencyCode,
  customerLabel,
  vendorLabel,
  legalEntityLabel,
  labels,
}: Props) {
  const grainLabel =
    trendGrain === "week" ? labels.grainWeek : trendGrain === "month" ? labels.grainMonth : null;

  return (
    <div className="flex flex-col gap-2" role="region" aria-label={labels.activeFiltersLabel}>
      <span className="text-xs font-semibold ui-text-strong">{labels.activeFiltersLabel}</span>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="tabular-nums">
            {query.asOf}
          </Badge>
          <Badge variant="outline" className="tabular-nums">
            {query.processFrom} – {query.processTo}
          </Badge>
          {grainLabel ? <Badge variant="neutral">{grainLabel}</Badge> : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Badge variant="neutral">{customerLabel?.trim() || labels.allCustomers}</Badge>
            <Badge variant="neutral">{vendorLabel?.trim() || labels.allVendors}</Badge>
            <Badge variant="neutral">{legalEntityLabel?.trim() || labels.allLegalEntities}</Badge>
          </div>
          <Badge variant="outline" className="shrink-0 tabular-nums">
            {displayCurrencyCode}
          </Badge>
        </div>
      </div>
    </div>
  );
}

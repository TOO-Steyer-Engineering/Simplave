import { Badge } from "@/components/ui/badge";
import { FinanceSteeringCurrencyNoticesHint } from "@/components/finance/FinanceSteeringCurrencyNoticesHint";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";

export type FinanceSteeringQueryContextBarLabels = {
  activeFiltersLabel: string;
  grainMonth: string;
  grainWeek: string;
  allCustomers: string;
  projectNone: string;
  primaryCashIn: string;
  primaryOutflow: string;
  compareMetric: string;
  comparePeriod: string;
  currencyContextTitle: string;
};

type Props = {
  query: FinanceSteeringSingleViewQuery;
  displayCurrencyCode: string;
  customerLabel?: string | null;
  projectLabel?: string | null;
  currencyNotices?: readonly string[];
  labels: FinanceSteeringQueryContextBarLabels;
};

export function FinanceSteeringQueryContextBar({
  query,
  displayCurrencyCode,
  customerLabel,
  projectLabel,
  currencyNotices = [],
  labels,
}: Props) {
  const grainLabel = query.granularity === "week" ? labels.grainWeek : labels.grainMonth;
  const primaryLabel =
    query.primaryMetric === "cash_out_executed" ? labels.primaryOutflow : labels.primaryCashIn;
  const compareLabel =
    query.compareMode === "period_vs_period"
      ? labels.comparePeriod
      : query.compareMode === "metric_vs_metric"
        ? labels.compareMetric
        : null;

  return (
    <div className="flex flex-col gap-2" role="region" aria-label={labels.activeFiltersLabel}>
      <span className="text-xs font-semibold ui-text-strong">{labels.activeFiltersLabel}</span>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className="tabular-nums">
            {query.dateFrom} – {query.dateTo}
          </Badge>
          <Badge variant="neutral">{grainLabel}</Badge>
          <Badge variant="neutral">{primaryLabel}</Badge>
          {compareLabel ? <Badge variant="secondary">{compareLabel}</Badge> : null}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Badge variant="neutral">{customerLabel?.trim() || labels.allCustomers}</Badge>
            {query.project ? (
              <Badge variant="neutral">{projectLabel?.trim() || query.project.slice(0, 8)}</Badge>
            ) : (
              <Badge variant="ghost" className="ui-text-muted">
                {labels.projectNone}
              </Badge>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Badge variant="outline" className="tabular-nums">
              {displayCurrencyCode}
            </Badge>
            <FinanceSteeringCurrencyNoticesHint
              title={labels.currencyContextTitle}
              notices={currencyNotices}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

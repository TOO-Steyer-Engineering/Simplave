import { cn } from "@/lib/utils";
import { FINANCE_KPI_CARD_CLASS } from "@/lib/finance/finance-ui-patterns";
import type { FinanceSnapshotBundlePageData } from "@/lib/finance/finance-snapshot-bundle-loader";
import { snapshotBundleQueryToFinanceSteeringQuery } from "@/lib/finance/finance-snapshot-bundle-loader";
import {
  formatOpenAmountMinorAggregateForDisplay,
  summarizePaymentWindowForDisplay,
} from "@/lib/finance/finance-currency-aggregation";

type RegionalFmt = {
  currency: (amountMinorOrCents: number, currencyCode: string) => string;
};

type Labels = {
  kpiOverviewTitle: string;
  pageBoundaryHint: string;
  detailsBoundariesTitle: string;
  centralAsOf: string;
  centralWindow: string;
  centralArOpen: string;
  centralApOpen: string;
  centralCashIn: string;
  trendGrainLabel: string;
  trendCashInWindow: string;
  trendCellCashOutLabel: string;
  trendCellPlannedLabel: string;
  trendCellExpensesLabel: string;
  expectedMcBanner: string;
  expectedArLine: string;
  expectedApLine: string;
  printHint: string;
};

function KpiCard({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn(FINANCE_KPI_CARD_CLASS, "print:break-inside-avoid", className)}>
      <p className="ui-stat-card-label">{label}</p>
      <p className="ui-stat-card-value mt-1 text-lg ui-text-strong">{value}</p>
      {hint ? <p className="ui-text-faint mt-1 text-[11px]">{hint}</p> : null}
    </div>
  );
}

export function FinanceSnapshotBundleSection({
  data,
  fmt,
  labels,
  formatKpiCount,
  displayCurrencyCode,
  part = "all",
}: {
  data: FinanceSnapshotBundlePageData;
  fmt: RegionalFmt;
  labels: Labels;
  formatKpiCount: (count: number) => string;
  displayCurrencyCode: string;
  part?: "kpis" | "footnotes" | "all";
}) {
  const { central, trend, expected } = data;
  const d = central;
  const p2 = trend.phase2Snapshot;
  const ar = d.ar;
  const expAr = expected.arDisplay.snapshot;
  const expAp = expected.apDisplay.aggregates;
  const expApCur = expected.apDisplay.currencyCode;
  const steering = snapshotBundleQueryToFinanceSteeringQuery(data.query);

  const kpiSection = (
    <section aria-labelledby="snapshot-bundle-kpi-heading" className="space-y-3">
      <h2 id="snapshot-bundle-kpi-heading" className="text-sm font-semibold ui-text-strong">
        {labels.kpiOverviewTitle}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label={labels.centralArOpen}
          value={formatOpenAmountMinorAggregateForDisplay(ar.openTotal, (c, code) => fmt.currency(c, code))}
          hint={formatKpiCount(ar.openCount)}
        />
        <KpiCard
          label={labels.centralApOpen}
          value={fmt.currency(d.ap.stock.totalOpenMinor, displayCurrencyCode)}
          hint={formatKpiCount(d.ap.stock.aggregates.openCount)}
        />
        <KpiCard
          label={labels.centralCashIn}
          value={summarizePaymentWindowForDisplay(d.cashIn, (minor, code) => fmt.currency(minor, code))}
          hint={formatKpiCount(d.cashIn.paymentCount)}
        />
        <KpiCard
          label={labels.trendCashInWindow}
          value={summarizePaymentWindowForDisplay(p2.cashInExecuted, (minor, code) => fmt.currency(minor, code))}
          hint={formatKpiCount(p2.cashInExecuted.paymentCount)}
        />
        <KpiCard
          label={labels.trendCellCashOutLabel}
          value={fmt.currency(p2.cashOutExecuted.sumMinor, p2.cashOutExecuted.currencyCode)}
          hint={formatKpiCount(p2.cashOutExecuted.rowCount)}
        />
        <KpiCard
          label={labels.trendCellPlannedLabel}
          value={fmt.currency(p2.plannedOutflow.sumMinor, p2.plannedOutflow.currencyCode)}
          hint={formatKpiCount(p2.plannedOutflow.rowCount)}
        />
        <KpiCard
          label={labels.trendCellExpensesLabel}
          value={fmt.currency(p2.expensesRecorded.sumMinor, p2.expensesRecorded.currencyCode)}
          hint={formatKpiCount(p2.expensesRecorded.rowCount)}
        />
        <KpiCard
          label={labels.expectedArLine}
          value={formatOpenAmountMinorAggregateForDisplay(expAr.openTotal, (c, code) => fmt.currency(c, code))}
        />
        <KpiCard
          label={labels.expectedApLine}
          value={fmt.currency(expAp.openTotalMinor, expApCur)}
        />
      </div>
      <p className="text-xs ui-text-faint">
        {labels.centralAsOf}: {d.query.asOf} · {labels.centralWindow}: {d.query.processFrom} – {d.query.processTo} ·{" "}
        {labels.trendGrainLabel}: {steering.granularity}
      </p>
    </section>
  );

  const footnotes = (
    <>
      {!expected.expectationMixedCurrency.allowed ? (
        <p className="ui-theme-hint-panel-body text-xs ui-text-muted">{labels.expectedMcBanner}</p>
      ) : null}

      <p className="ui-theme-hint-panel-body text-xs ui-text-muted print:text-[var(--shell-text-primary)]">{labels.pageBoundaryHint}</p>

      <details className="ui-theme-hint-panel print:block">
        <summary className="cursor-pointer ui-theme-hint-panel-title">{labels.detailsBoundariesTitle}</summary>
        <p className="ui-theme-hint-panel-body mt-2">{labels.printHint}</p>
      </details>
    </>
  );

  if (part === "kpis") {
    return <div className="snapshot-bundle print:max-w-none">{kpiSection}</div>;
  }

  if (part === "footnotes") {
    return <div className="snapshot-bundle space-y-4 print:max-w-none">{footnotes}</div>;
  }

  return (
    <div className="snapshot-bundle space-y-4 print:max-w-none">
      {kpiSection}
      {footnotes}
    </div>
  );
}

import Link from "next/link";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import {
  sumExecutedOutflowSeriesWindow,
  type ExecutedOutflowTimeSeriesResult,
} from "@/lib/finance/finance-outflow-time-series-loader";
import type { CashInVsCashOutPhase2Data } from "@/lib/finance/cash-in-vs-cash-out-phase-2-service";
import { CentralSteeringModuleShell } from "@/components/finance/CentralSteeringModuleShell";
import { FinanceBoundaryCallout } from "@/components/finance/FinanceBoundaryCallout";
import { FinanceSteeringTrendPanel } from "@/components/finance/FinanceSteeringTrendPanel";
import type { PaymentInflowBucket } from "@/lib/finance/finance-steering";

type Labels = {
  moduleRole: string;
  sectionTitle: string;
  sectionSubtitle: string;
  scopeHint: string;
  anchorLabel: string;
  chartTitle: string;
  chartSubtitle: string;
  mixedCurrency: string;
  scopeGap: string;
  legendSum: string;
  legendMovement: string;
  empty: string;
  contextTitle: string;
  contextIntro: string;
  contextKpiHeading: string;
  contextKpiModuleRole: string;
  drilldownHeading: string;
  drilldownNote: string;
  kpiExecuted: string;
  kpiPlanned: string;
  kpiExpenses: string;
  anchorExecutedAt: string;
  anchorCreatedAt: string;
  anchorExpenseDate: string;
  drilldownRuns: string;
  drilldownReporting: string;
  drilldownExpense: string;
  grainLabelMonth: string;
  grainLabelWeek: string;
  windowSummaryTitle: string;
  windowSumLabel: string;
  windowLineCountLabel: string;
  windowNote: string;
};

type Props = {
  series: ExecutedOutflowTimeSeriesResult;
  phase2: CashInVsCashOutPhase2Data;
  labels: Labels;
  scopeGapFoundationDetail: string;
  formatCurrency: (amountMinor: number, currencyCode: string) => string;
  hrefs: {
    vendorRuns: string;
    vendorReporting: string;
    expenseReceipts: string;
  };
  /** `compact`: nur Chart + Kennzahlenzeile + Links (Executive-Dashboard). */
  variant?: "full" | "compact";
};

export function FinanceOutflowExecutedSeriesSection({
  series,
  phase2,
  labels,
  scopeGapFoundationDetail,
  formatCurrency,
  hrefs,
  variant = "full",
}: Props) {
  const windowAgg = sumExecutedOutflowSeriesWindow(series);
  const buckets: PaymentInflowBucket[] = series.buckets.map((b) => ({
    key: b.key,
    label: b.label,
    byCurrency: [{ currencyCode: series.displayCurrencyCode, sumMinor: b.sumMinor, count: b.count }],
  }));

  const scopeHintParts = [
    labels.scopeHint,
    labels.anchorLabel,
    labels.scopeGap,
    series.mixedCurrencyInWindow ? labels.mixedCurrency : "",
  ]
    .filter(Boolean)
    .join(" ");

  const trendPanel = (
    <FinanceSteeringTrendPanel
      buckets={buckets}
      granularity={series.granularity}
      barAmountCurrencyCode={series.displayCurrencyCode}
      usePaymentCountBars={false}
      formatCurrency={(cents, code) => formatCurrency(cents, code)}
      title={labels.chartTitle}
      subtitle={labels.chartSubtitle}
      legendSum={labels.legendSum}
      legendMovement={labels.legendMovement}
      empty={labels.empty}
      grainLabelMonth={labels.grainLabelMonth}
      grainLabelWeek={labels.grainLabelWeek}
      presentation={variant === "compact" ? "embedded" : "callout"}
    />
  );

  if (variant === "compact") {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex min-h-[11rem] flex-1 flex-col">{trendPanel}</div>
        <div className="mt-auto shrink-0 space-y-2 border-t border-[var(--shell-border-subtle)] pt-3">
          <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>
              {labels.windowSumLabel}{" "}
              <span className="font-medium tabular-nums text-[var(--shell-text-primary)]">
                {formatCurrency(windowAgg.totalMinor, series.displayCurrencyCode)}
              </span>
            </span>
            <span>
              {labels.windowLineCountLabel}{" "}
              <span className="font-medium tabular-nums text-[var(--shell-text-primary)]">{windowAgg.lineCount}</span>
            </span>
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href={hrefs.vendorRuns} className={shellInlineLinkClasses("text-sm")}>
              {labels.drilldownRuns}
            </Link>
            <Link href={hrefs.vendorReporting} className={shellInlineLinkClasses("text-sm")}>
              {labels.drilldownReporting}
            </Link>
            <Link href={hrefs.expenseReceipts} className={shellInlineLinkClasses("text-sm")}>
              {labels.drilldownExpense}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <p
        className="text-[10px] font-semibold uppercase tracking-wide text-[var(--status-warn-fg)]"
        aria-label={labels.moduleRole}
      >
        {labels.moduleRole}
      </p>
      <CentralSteeringModuleShell
        variant="movement"
        title={labels.sectionTitle}
        description={labels.sectionSubtitle}
        scopeHint={scopeHintParts}
        scopeHintTone="warning"
      >
        {trendPanel}
      </CentralSteeringModuleShell>

      <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-3 py-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
          {labels.windowSummaryTitle}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--shell-text-primary)]">
          <span>
            <span className="text-xs text-[var(--shell-text-muted)]">{labels.windowSumLabel} </span>
            <span className="font-semibold tabular-nums">
              {formatCurrency(windowAgg.totalMinor, series.displayCurrencyCode)}
            </span>
          </span>
          <span>
            <span className="text-xs text-[var(--shell-text-muted)]">{labels.windowLineCountLabel} </span>
            <span className="font-semibold tabular-nums">{windowAgg.lineCount}</span>
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-[var(--shell-text-secondary)]">{labels.windowNote}</p>
      </div>

      <FinanceBoundaryCallout variant="boundary">
        <p className="text-xs leading-relaxed">{scopeGapFoundationDetail}</p>
      </FinanceBoundaryCallout>

      <FinanceBoundaryCallout variant="context">
        <p className="font-medium">{labels.contextTitle}</p>
        <p className="mt-1 opacity-90">{labels.contextIntro}</p>
      </FinanceBoundaryCallout>

      <div className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-2">
          <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.contextKpiHeading}</h3>
          <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--shell-text-muted)]">
            {labels.contextKpiModuleRole}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 p-3">
            <p className="text-xs font-medium text-[var(--shell-text-muted)]">{labels.kpiExecuted}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--shell-text-primary)]">
              {formatCurrency(phase2.cashOutExecuted.sumMinor, phase2.cashOutExecuted.currencyCode)}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.anchorExecutedAt}</p>
          </div>
          <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 p-3">
            <p className="text-xs font-medium text-[var(--shell-text-muted)]">{labels.kpiPlanned}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--shell-text-primary)]">
              {formatCurrency(phase2.plannedOutflow.sumMinor, phase2.plannedOutflow.currencyCode)}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.anchorCreatedAt}</p>
          </div>
          <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 p-3">
            <p className="text-xs font-medium text-[var(--shell-text-muted)]">{labels.kpiExpenses}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-[var(--shell-text-primary)]">
              {formatCurrency(phase2.expensesRecorded.sumMinor, phase2.expensesRecorded.currencyCode)}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.anchorExpenseDate}</p>
          </div>
        </div>
      </div>

      <div className="space-y-2 border-t border-[var(--shell-border-subtle)] pt-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.drilldownHeading}</h3>
        <div className="flex flex-wrap gap-2">
          <Link href={hrefs.vendorRuns} className={financeHubNavLinkClass}>
            {labels.drilldownRuns}
          </Link>
          <Link href={hrefs.vendorReporting} className={financeHubNavLinkClass}>
            {labels.drilldownReporting}
          </Link>
          <Link href={hrefs.expenseReceipts} className={financeHubNavLinkClass}>
            {labels.drilldownExpense}
          </Link>
        </div>
        <p className="text-xs leading-relaxed text-[var(--shell-text-secondary)]">{labels.drilldownNote}</p>
      </div>
    </div>
  );
}

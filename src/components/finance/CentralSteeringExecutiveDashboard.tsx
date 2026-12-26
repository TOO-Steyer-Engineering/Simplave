/**
 * FSML1/FSML2 — Finance Executive Dashboard (Central Steering): KPI-Leiste + Trend-/Vergleichspanel.
 */

import Link from "next/link";
import { Routes } from "@/lib/routes";
import type { CentralSteeringData } from "@/lib/finance/finance-central-steering-service";
import type { FinanceTrendComparisonPageData } from "@/lib/finance/finance-trend-comparison-loader";
import type { FinanceSteeringQuery } from "@/lib/finance/finance-steering";
import { sumPaymentInflowBucketsWindow } from "@/lib/finance/finance-steering";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import { buildBasicSteeringKpiStripReadModel } from "@/lib/finance/finance-steering-foundation-basic";
import {
  buildAccountsPayableListDrilldownHref,
  buildOpenItemsDrilldownHref,
} from "@/lib/finance/central-steering-drilldowns";
import { CentralSteeringModuleShell } from "@/components/finance/CentralSteeringModuleShell";
import { FinanceOutflowExecutedSeriesSection } from "@/components/finance/FinanceOutflowExecutedSeriesSection";
import { FinancePrimaryCashInWindowSummary } from "@/components/finance/FinancePrimaryCashInWindowSummary";
import { FinanceSteeringTrendPanel } from "@/components/finance/FinanceSteeringTrendPanel";
import { OverviewKpiStatCard } from "@/components/ui/overview-kpi-stat-card";
import { trendOutflowScopeGapFoundationDetailI18nKey } from "@/lib/finance/outflow-trend-scope-ui";
import {
  OVERVIEW_KPI_GRID_CLASS,
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_SECTION_TITLE_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { shellInlineLinkClasses } from "@/lib/ui/shell-inline-link-classes";

type RegionalFmt = {
  currency: (amount: number, code: string) => string;
};

type Translate = (key: string, vars?: Record<string, string | number>) => string;

type Props = {
  data: CentralSteeringData;
  trendData: FinanceTrendComparisonPageData;
  steering: FinanceSteeringQuery;
  fmt: RegionalFmt;
  t: Translate;
  trendComparisonHref: string;
  paymentsHref: string;
  displayCurrencyCode: string;
};

type KpiStripProps = {
  data: CentralSteeringData;
  fmt: RegionalFmt;
  t: Translate;
  query: CentralSteeringQuery;
  displayCurrencyCode: string;
};

function paymentsWindowHref(q: CentralSteeringQuery) {
  const p = new URLSearchParams();
  p.set("date_from", q.processFrom);
  p.set("date_to", q.processTo);
  p.set("status", "succeeded");
  return `${Routes.finance.payments}?${p.toString()}`;
}

export function ExecutiveDashboardKpiStrip({ data, fmt, t, query, displayCurrencyCode }: KpiStripProps) {
  const strip = buildBasicSteeringKpiStripReadModel(data);

  const arMixedNote =
    strip.arOpen.aggregate.valuationMode === "mixed_without_total" && strip.arOpen.openCount > 0
      ? t("financeCentralSteering.kpiStripArMixedNote")
      : undefined;

  const cashInValue =
    strip.cashInWindow.paymentCount === 0
      ? "–"
      : strip.cashInWindow.unifiedTotalMinor != null && strip.cashInWindow.unifiedTotalCurrencyCode
        ? fmt.currency(strip.cashInWindow.unifiedTotalMinor, strip.cashInWindow.unifiedTotalCurrencyCode)
        : strip.cashInWindow.byCurrency
            .filter((s) => s.sumMinor > 0)
            .map((s) => fmt.currency(s.sumMinor, s.currencyCode))
            .join(" · ") || "–";

  return (
    <section className={OVERVIEW_KPI_STRIP_CLASS} aria-labelledby="fsml2-kpi-strip-heading">
      <h2 id="fsml2-kpi-strip-heading" className={OVERVIEW_SECTION_TITLE_CLASS}>
        {t("financeCentralSteering.kpiStripTitle")}
      </h2>

      <div className={OVERVIEW_KPI_GRID_CLASS}>
        <OverviewKpiStatCard
          href={buildOpenItemsDrilldownHref(query)}
          label={t("financeCentralSteering.kpiStripArOpen")}
          value={formatOpenAmountMinorAggregateForDisplay(strip.arOpen.aggregate, (cents, code) =>
            fmt.currency(cents, code),
          )}
          countLabel={
            arMixedNote ??
            t("financeCentralSteering.kpiCount", { count: strip.arOpen.openCount })
          }
        />
        <OverviewKpiStatCard
          href={buildAccountsPayableListDrilldownHref(query)}
          label={t("financeCentralSteering.kpiStripApOpen")}
          value={fmt.currency(strip.apOpenStockMinor, displayCurrencyCode)}
          countLabel={`${t("financeCentralSteering.filterAsOf")}: ${query.asOf}`}
        />
        <OverviewKpiStatCard
          href={paymentsWindowHref(query)}
          label={t("financeCentralSteering.kpiStripCashIn")}
          value={cashInValue}
          countLabel={t("financeCentralSteering.moduleRows", { count: strip.cashInWindow.paymentCount })}
        />
        <OverviewKpiStatCard
          href={Routes.finance.vendorPaymentReporting}
          label={t("financeCentralSteering.kpiStripCashOutExecuted")}
          value={fmt.currency(strip.cashOutExecutedWindow.sumMinor, strip.cashOutExecutedWindow.currencyCode)}
          countLabel={t("financeCentralSteering.moduleRows", { count: strip.cashOutExecutedWindow.rowCount })}
        />
      </div>
    </section>
  );
}

export function ExecutiveDashboardTrendSection({
  trendData,
  steering,
  fmt,
  t,
  trendComparisonHref,
  paymentsHref,
}: Omit<Props, "data" | "displayCurrencyCode">) {
  const cashInWindowAgg = sumPaymentInflowBucketsWindow(trendData.buckets);
  const outflowSeries = trendData.executedOutflowSeries;
  const p2 = trendData.phase2Snapshot;

  const grainLabel =
    steering.granularity === "month"
      ? t("financeCentralSteering.filterGrainMonth")
      : t("financeCentralSteering.filterGrainWeek");

  const outflowLabels = {
    moduleRole: t("finance.trendComparison.outflowSeries.moduleRole"),
    sectionTitle: t("finance.trendComparison.outflowSeries.sectionTitle"),
    sectionSubtitle: t("finance.trendComparison.outflowSeries.sectionSubtitle"),
    scopeHint: t("finance.trendComparison.outflowSeries.scopeHint"),
    anchorLabel: t("finance.trendComparison.outflowSeries.anchorLabel"),
    chartTitle: t("finance.trendComparison.outflowSeries.chartTitle"),
    chartSubtitle: t("finance.trendComparison.outflowSeries.chartSubtitle"),
    mixedCurrency: t("finance.trendComparison.outflowSeries.mixedCurrency"),
    scopeGap: t("finance.trendComparison.outflowSeries.scopeGap"),
    legendSum: t("finance.trendComparison.outflowSeries.legendSum"),
    legendMovement: t("finance.trendComparison.outflowSeries.legendMovement"),
    empty: t("finance.trendComparison.outflowSeries.empty"),
    contextTitle: t("finance.trendComparison.outflowSeries.contextTitle"),
    contextIntro: t("finance.trendComparison.outflowSeries.contextIntro"),
    contextKpiHeading: t("finance.trendComparison.outflowPolish.contextKpiHeading"),
    contextKpiModuleRole: t("finance.trendComparison.outflowPolish.contextKpiModuleRole"),
    drilldownHeading: t("finance.trendComparison.outflowPolish.drilldownHeading"),
    drilldownNote: t("finance.trendComparison.outflowPolish.drilldownNote"),
    kpiExecuted: t("finance.trendComparison.comparison.kpiCashOut"),
    kpiPlanned: t("finance.trendComparison.comparison.kpiPlanned"),
    kpiExpenses: t("finance.trendComparison.comparison.kpiExpenses"),
    anchorExecutedAt: t("finance.trendComparison.comparison.anchorExecutedAt"),
    anchorCreatedAt: t("finance.trendComparison.comparison.anchorCreatedAt"),
    anchorExpenseDate: t("finance.trendComparison.comparison.anchorExpenseDate"),
    drilldownRuns: t("finance.trendComparison.outflowSeries.drilldownRuns"),
    drilldownReporting: t("finance.trendComparison.outflowSeries.drilldownReporting"),
    drilldownExpense: t("finance.trendComparison.outflowSeries.drilldownExpense"),
    grainLabelMonth: t("finance.overview.steering.filters.grainMonth"),
    grainLabelWeek: t("finance.overview.steering.filters.grainWeek"),
    windowSummaryTitle: t("finance.trendComparison.outflowSeries.windowSummaryTitle"),
    windowSumLabel: t("finance.trendComparison.outflowSeries.windowSumLabel"),
    windowLineCountLabel: t("finance.trendComparison.outflowSeries.windowLineCountLabel"),
    windowNote: t("finance.trendComparison.outflowSeries.windowNote"),
  };

  return (
    <section className={OVERVIEW_PANEL_CLASS} aria-labelledby="fsml2-trend-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="fsml2-trend-heading" className={OVERVIEW_SECTION_TITLE_CLASS}>
          {t("financeCentralSteering.trendSectionTitle")}
        </h2>
        <Link href={trendComparisonHref} className={shellInlineLinkClasses("shrink-0 text-sm")}>
          {t("financeCentralSteering.trendFullPageLink")}
        </Link>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
        <CentralSteeringModuleShell
          dense
          stretch
          variant="movement"
          title={t("finance.trendComparison.primary.chartTitle")}
          description={t("finance.trendComparison.primary.chartSubtitle")}
          footer={
            <Link href={paymentsHref} className={shellInlineLinkClasses("text-sm")}>
              {t("finance.trendComparison.primary.drilldownPayments")}
            </Link>
          }
        >
          <div className="flex min-h-[11rem] flex-1 flex-col">
            <FinanceSteeringTrendPanel
              buckets={trendData.buckets}
              granularity={steering.granularity}
              barAmountCurrencyCode={cashInWindowAgg.unifiedTotalCurrencyCode ?? outflowSeries.displayCurrencyCode}
              usePaymentCountBars={cashInWindowAgg.valuationMode === "mixed_without_total"}
              mixedCurrencyFootnote={
                cashInWindowAgg.valuationMode === "mixed_without_total"
                  ? t("finance.steeringSingleView.trend.cashInMixedBarsFootnote")
                  : undefined
              }
              formatCurrency={(cents, code) => fmt.currency(cents, code)}
              title={t("finance.trendComparison.primary.chartTitle")}
              subtitle={t("finance.trendComparison.primary.chartSubtitle")}
              legendSum={t("finance.trendComparison.primary.legendSum")}
              legendMovement={t("finance.trendComparison.primary.legendMovement")}
              empty={t("finance.trendComparison.primary.empty")}
              grainLabelMonth={t("finance.overview.steering.filters.grainMonth")}
              grainLabelWeek={t("finance.overview.steering.filters.grainWeek")}
              presentation="embedded"
            />
          </div>
          <FinancePrimaryCashInWindowSummary
            buckets={trendData.buckets}
            formatCurrency={(cents, code) => fmt.currency(cents, code)}
            variant="compact"
            labels={{
              windowSummaryTitle: t("finance.trendComparison.primary.windowSummaryTitle"),
              windowSumLabel: t("finance.trendComparison.primary.windowSumLabel"),
              windowPaymentCountLabel: t("finance.trendComparison.primary.windowPaymentCountLabel"),
              windowNote: t("finance.trendComparison.primary.windowNote"),
              mixedCurrencySumNote: t("finance.trendComparison.primary.mixedCurrencyWindowNote"),
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t("financeCentralSteering.trendPanelGrainNote", { grain: grainLabel })}
          </p>
        </CentralSteeringModuleShell>

        <CentralSteeringModuleShell
          dense
          stretch
          variant="movement"
          title={t("finance.trendComparison.outflowSeries.chartTitle")}
          description={t("finance.trendComparison.outflowSeries.chartSubtitle")}
          scopeHint={t("finance.trendComparison.outflowSeries.scopeHint")}
          scopeHintTone="warning"
        >
          <FinanceOutflowExecutedSeriesSection
            variant="compact"
            series={outflowSeries}
            phase2={p2}
            scopeGapFoundationDetail={t(
              trendOutflowScopeGapFoundationDetailI18nKey(outflowSeries.foundationScopeReasonCode),
            )}
            formatCurrency={(amountMinor, code) => fmt.currency(amountMinor, code)}
            hrefs={{
              vendorRuns: Routes.finance.vendorPaymentRuns,
              vendorReporting: Routes.finance.vendorPaymentReporting,
              expenseReceipts: Routes.finance.expenseReceipts,
            }}
            labels={outflowLabels}
          />
        </CentralSteeringModuleShell>
      </div>
    </section>
  );
}

import { getServerTranslator } from "@/i18n/server";
import type { EffectiveRegionalSettings } from "@/lib/regional";
import { regionalFormatters } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import { loadExpectedCashFlowsPageData } from "@/lib/finance/finance-expected-cash-flows-loader";
import { loadCashInVsCashOutPhase2Data } from "@/lib/finance/cash-in-vs-cash-out-phase-2-service";
import { loadReceivablesVsLiabilitiesPhase2Data } from "@/lib/finance/receivables-vs-liabilities-phase-2-service";
import { serializeCentralSteeringQuery } from "@/lib/finance/central-steering-query";
import {
  buildAccountsPayableListDrilldownHref,
  buildOpenItemsDrilldownHref,
} from "@/lib/finance/central-steering-drilldowns";
import { appendApAccountsPayableListContext } from "@/lib/finance/ap-liabilities-steering-query";
import { buildApKpiDrilldownUrl } from "@/lib/finance/ap-kpi-service";
import { FinanceExpectedCashFlowsSection } from "@/components/finance/FinanceExpectedCashFlowsSection";
import { FinanceCashInVsCashOutPhase2Section } from "@/components/finance/FinanceCashInVsCashOutPhase2Section";
import { OverviewKpiStatCard } from "@/components/ui/overview-kpi-stat-card";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import {
  OVERVIEW_KPI_GRID_CLASS,
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_SECTION_TITLE_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import type { SupabaseClient } from "@supabase/supabase-js";

function paymentsListHref(q: { processFrom: string; processTo: string }): string {
  const p = new URLSearchParams();
  p.set("date_from", q.processFrom);
  p.set("date_to", q.processTo);
  p.set("status", "succeeded");
  return `${Routes.finance.payments}?${p.toString()}`;
}

type Props = {
  supabase: SupabaseClient;
  tenantId: string;
  centralQuery: CentralSteeringQuery;
  regionalSettings: EffectiveRegionalSettings;
};

/** Cash / Bestand / Bewegung unter der Analyse — gleicher Central-Query, keine eigenen Filterleisten. */
export async function FinanceSteeringDesktopCompanion({
  supabase,
  tenantId,
  centralQuery,
  regionalSettings,
}: Props) {
  const { t } = await getServerTranslator();
  const fmt = regionalFormatters(regionalSettings);
  const displayCurrency = regionalSettings.defaultCurrencyCode;

  const [cashData, stockData, movementData] = await Promise.all([
    loadExpectedCashFlowsPageData(supabase, tenantId, centralQuery, displayCurrency),
    loadReceivablesVsLiabilitiesPhase2Data(supabase, tenantId, centralQuery),
    loadCashInVsCashOutPhase2Data(supabase, tenantId, centralQuery, displayCurrency),
  ]);

  const ctx = {
    vendorId: centralQuery.vendorId,
    legalEntityId: centralQuery.legalEntityId,
    asOf: centralQuery.asOf,
  };

  const cashHrefs = {
    openItems: buildOpenItemsDrilldownHref(centralQuery),
    openItemsOverdue: buildOpenItemsDrilldownHref(centralQuery, { dueSlice: "overdue" }),
    openItemsNotDue: buildOpenItemsDrilldownHref(centralQuery, { dueSlice: "not_due" }),
    openItemsNoDueDate: buildOpenItemsDrilldownHref(centralQuery, { dueSlice: "no_due_date" }),
    apNotYetDue: appendApAccountsPayableListContext(buildApKpiDrilldownUrl("not_due_liabilities"), ctx),
    apDueToday: appendApAccountsPayableListContext(buildApKpiDrilldownUrl("due_today_liabilities"), ctx),
    apOverdue: appendApAccountsPayableListContext(buildApKpiDrilldownUrl("overdue_liabilities"), ctx),
    apNoDueDate: appendApAccountsPayableListContext(buildApKpiDrilldownUrl("no_due_date_liabilities"), ctx),
    apSteering: Routes.finance.apLiabilitiesSteering,
    drillApList: buildAccountsPayableListDrilldownHref(centralQuery),
    paymentsList: paymentsListHref(centralQuery),
    vendorRuns: Routes.finance.vendorPaymentRuns,
    cashPhase2: "#bewegung",
    trendComparison: "#analyse",
    receivablesVsLiabilitiesPhase2: "#bestand",
  };

  const cashLabels = {
    tierBadgeExpectedCandidate: t("finance.expectedCashFlows.tierBadgeExpectedCandidate"),
    tierBadgeExpectedLimited: t("finance.expectedCashFlows.tierBadgeExpectedLimited"),
    tierBadgeObservedOnly: t("finance.expectedCashFlows.tierBadgeObservedOnly"),
    timeBucketContractLine: t("finance.expectedCashFlows.timeBucketContractLine"),
    inflowTitle: t("finance.expectedCashFlows.inflowTitle"),
    inflowBody: t("finance.expectedCashFlows.inflowBody"),
    inflowDueToday: t("finance.expectedCashFlows.inflowDueToday"),
    inflowOverdue: t("finance.expectedCashFlows.inflowOverdue"),
    inflowNotDue: t("finance.expectedCashFlows.inflowNotDue"),
    inflowNoDueDate: t("finance.expectedCashFlows.inflowNoDueDate"),
    inflowOpenTotal: t("finance.expectedCashFlows.inflowOpenTotal"),
    outflowTitle: t("finance.expectedCashFlows.outflowTitle"),
    outflowBody: t("finance.expectedCashFlows.outflowBody"),
    outNotYetDue: t("finance.expectedCashFlows.outNotYetDue"),
    outDueToday: t("finance.expectedCashFlows.outDueToday"),
    outOverdue: t("finance.expectedCashFlows.outOverdue"),
    outNoDueDate: t("finance.expectedCashFlows.outNoDueDate"),
    plannedTitle: t("finance.expectedCashFlows.plannedTitle"),
    plannedBody: t("finance.expectedCashFlows.plannedBody"),
    plannedAnchorNote: t("finance.expectedCashFlows.plannedAnchorNote"),
    boundaryScopeAr: t("finance.expectedCashFlows.boundaryScopeAr"),
    boundaryScopeAp: t("finance.expectedCashFlows.boundaryScopeAp"),
    boundaryScopePlanned: t("finance.expectedCashFlows.boundaryScopePlanned"),
    kpiDominantCurrencyNote: (currency: string) =>
      t("finance.expectedCashFlows.kpiDominantCurrencyNote", { currency }),
    boundariesTitle: t("finance.expectedCashFlows.boundariesTitle"),
    boundariesBody: t("finance.expectedCashFlows.boundariesBody"),
    boundariesNotForecast: t("finance.expectedCashFlows.boundariesNotForecast"),
    boundariesUncertainty: t("finance.expectedCashFlows.boundariesUncertainty"),
    boundariesClosureNonGoals: t("finance.expectedCashFlows.boundariesClosureNonGoals"),
    mcBanner: t("finance.expectedCashFlows.mcBanner"),
    noDueBanner: t("finance.expectedCashFlows.noDueBanner"),
    observedReferenceTitle: t("finance.expectedCashFlows.observedReferenceTitle"),
    observedReferenceBody: t("finance.expectedCashFlows.observedReferenceBody"),
    observedMovementStripTitle: t("finance.expectedCashFlows.observedMovementStripTitle"),
    observedStripCashInLabel: t("finance.expectedCashFlows.observedStripCashInLabel"),
    observedStripCashInHint: t("finance.expectedCashFlows.observedStripCashInHint"),
    observedStripExecutedLabel: t("finance.expectedCashFlows.observedStripExecutedLabel"),
    observedStripExecutedHint: t("finance.expectedCashFlows.observedStripExecutedHint"),
    observedStripAsymmetryNote: t("finance.expectedCashFlows.observedStripAsymmetryNote"),
    observedReferenceTrend: t("finance.expectedCashFlows.observedReferenceTrend"),
    observedReferenceCash: t("finance.expectedCashFlows.observedReferenceCash"),
    observedReferenceRvl: t("finance.expectedCashFlows.observedReferenceRvl"),
    drillOpenItems: t("finance.expectedCashFlows.drillOpenItems"),
    drillApList: t("finance.expectedCashFlows.drillApList"),
    drillApSteering: t("finance.expectedCashFlows.drillApSteering"),
    drillCashPhase2: t("finance.expectedCashFlows.drillCashPhase2"),
    drillPaymentsList: t("finance.expectedCashFlows.drillPaymentsList"),
    drillVendorRuns: t("finance.expectedCashFlows.drillVendorRuns"),
    deepLinkHelpLine: t("finance.expectedCashFlows.deepLinkHelpLine"),
    observedReferenceFootnote: t("finance.expectedCashFlows.observedReferenceFootnote"),
    partialPaymentReminder: t("finance.expectedCashFlows.partialPaymentReminder"),
    vendorRunsBaseRouteExplanation: t("finance.expectedCashFlows.vendorRunsBaseRouteExplanation"),
  };

  const filterQs = serializeCentralSteeringQuery(centralQuery).toString();
  const movementShareable =
    filterQs.length > 0
      ? `${Routes.finance.steering}?${filterQs}#bewegung`
      : `${Routes.finance.steering}#bewegung`;

  const movementLabels = {
    sectionComparisonTitle: t("financeCashInVsCashOutPhase2.sectionComparisonTitle"),
    sectionComparisonBody: t("financeCashInVsCashOutPhase2.sectionComparisonBody"),
    pageBoundaryHint: t("financeCashInVsCashOutPhase2.subtitle"),
    asymmetryHint: t("financeCashInVsCashOutPhase2.asymmetryBanner"),
    detailsBoundariesTitle: t("financeCashInVsCashOutPhase2.detailsBoundariesTitle"),
    scopeIntro: t("financeCashInVsCashOutPhase2.scopeIntro"),
    footerNoNet: t("financeCashInVsCashOutPhase2.footerNoNet"),
    footerShareable: t("financeCashInVsCashOutPhase2.footerShareable"),
    centralAsOf: t("finance.snapshotBundle.centralAsOf"),
    centralWindow: t("finance.snapshotBundle.centralWindow"),
    moduleCashInTitle: t("financeCashInVsCashOutPhase2.moduleCashInTitle"),
    moduleCashInBody: t("financeCashInVsCashOutPhase2.moduleCashInBody"),
    moduleCashInScope: t("financeCashInVsCashOutPhase2.moduleCashInScope"),
    moduleCashOutExecutedTitle: t("financeCashInVsCashOutPhase2.moduleCashOutExecutedTitle"),
    moduleCashOutExecutedBody: t("financeCashInVsCashOutPhase2.moduleCashOutExecutedBody"),
    moduleCashOutExecutedScope: t("financeCashInVsCashOutPhase2.moduleCashOutExecutedScope"),
    modulePlannedTitle: t("financeCashInVsCashOutPhase2.modulePlannedTitle"),
    modulePlannedBody: t("financeCashInVsCashOutPhase2.modulePlannedBody"),
    modulePlannedScope: t("financeCashInVsCashOutPhase2.modulePlannedScope"),
    moduleExpensesTitle: t("financeCashInVsCashOutPhase2.moduleExpensesTitle"),
    moduleExpensesBody: t("financeCashInVsCashOutPhase2.moduleExpensesBody"),
    moduleExpensesScope: t("financeCashInVsCashOutPhase2.moduleExpensesScope"),
    anchorPaidAt: t("financeCashInVsCashOutPhase2.anchorPaidAt"),
    anchorExecutedAt: t("financeCashInVsCashOutPhase2.anchorExecutedAt"),
    anchorExpenseDate: t("financeCashInVsCashOutPhase2.anchorExpenseDate"),
    plannedOutflowHint: t("financeCashFlowFoundation.plannedOutflowProcessWindowHint"),
    ctaPayments: t("financeCashInVsCashOutPhase2.ctaPayments"),
    ctaVendorReporting: t("financeCashInVsCashOutPhase2.ctaVendorReporting"),
    ctaVendorRuns: t("financeCashInVsCashOutPhase2.ctaVendorRuns"),
    ctaExpenseReceipts: t("financeCashInVsCashOutPhase2.ctaExpenseReceipts"),
    emptyMovementHint: t("financeCentralSteering.emptyMovementHint"),
  };

  const arOpenLabel = t("financeReceivablesVsLiabilitiesPhase2.tableReceivables");
  const apOpenLabel = t("financeReceivablesVsLiabilitiesPhase2.tableLiabilities");
  const overdueSlice = t("financeReceivablesVsLiabilitiesPhase2.rowOverdue");
  const apOpenCount =
    stockData.apAggregates.openCount +
    stockData.apAggregates.dueTodayCount +
    stockData.apAggregates.overdueCount +
    stockData.apAggregates.noDueDateCount;
  const kpiCount = (count: number) => t("finance.steeringSingleView.layout.kpiCount", { count: String(count) });

  return (
    <>
      <section id="cash" className={`scroll-mt-16 ${OVERVIEW_KPI_STRIP_CLASS}`}>
        <h2 className={OVERVIEW_SECTION_TITLE_CLASS}>{t("finance.steeringView.soonDue")}</h2>
        <FinanceExpectedCashFlowsSection
          compact
          data={cashData}
          fmt={fmt}
          labels={cashLabels}
          hrefs={cashHrefs}
          formatKpiCount={(count) => t("financeCentralSteering.kpiCount", { count })}
          displayCurrencyCode={displayCurrency}
        />
      </section>

      <section id="bestand" className={`scroll-mt-16 ${OVERVIEW_KPI_STRIP_CLASS}`}>
        <h2 className={OVERVIEW_SECTION_TITLE_CLASS}>{t("finance.steeringView.stock")}</h2>
        <div className={OVERVIEW_KPI_GRID_CLASS}>
          <OverviewKpiStatCard
            href={cashHrefs.openItems}
            label={arOpenLabel}
            value={formatOpenAmountMinorAggregateForDisplay(stockData.ar.openTotal, (c, code) =>
              fmt.currency(c, code)
            )}
            countLabel={kpiCount(stockData.ar.openCount)}
          />
          <OverviewKpiStatCard
            href={cashHrefs.openItemsOverdue}
            label={`${arOpenLabel} · ${overdueSlice}`}
            value={formatOpenAmountMinorAggregateForDisplay(stockData.ar.overdue, (c, code) =>
              fmt.currency(c, code)
            )}
            countLabel={kpiCount(stockData.ar.overdueCount)}
          />
          <OverviewKpiStatCard
            href={cashHrefs.drillApList}
            label={apOpenLabel}
            value={fmt.currency(stockData.apTotalOpenMinor, displayCurrency)}
            countLabel={kpiCount(apOpenCount)}
          />
          <OverviewKpiStatCard
            href={cashHrefs.apOverdue}
            label={`${apOpenLabel} · ${overdueSlice}`}
            value={fmt.currency(stockData.apAggregates.overdueTotalMinor, displayCurrency)}
            countLabel={kpiCount(stockData.apAggregates.overdueCount)}
          />
        </div>
      </section>

      <section id="bewegung" className={`scroll-mt-16 ${OVERVIEW_KPI_STRIP_CLASS}`}>
        <h2 className={OVERVIEW_SECTION_TITLE_CLASS}>{t("finance.steeringView.movement")}</h2>
        <FinanceCashInVsCashOutPhase2Section
          compact
          data={movementData}
          fmt={fmt}
          labels={movementLabels}
          formatRowCount={(count) => t("financeCentralSteering.moduleRows", { count })}
          shareableHref={movementShareable}
        />
      </section>
    </>
  );
}

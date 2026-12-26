import Link from "next/link";
import { CentralSteeringModuleShell } from "@/components/finance/CentralSteeringModuleShell";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import { FinanceBoundaryCallout } from "@/components/finance/FinanceBoundaryCallout";
import { FINANCE_KPI_CARD_CLASS, FINANCE_KPI_CARD_WARNING_CLASS } from "@/lib/finance/finance-ui-patterns";
import { OverviewKpiStatCard } from "@/components/ui/overview-kpi-stat-card";
import { OVERVIEW_KPI_GRID_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import type { ExpectedCashFlowsPageData } from "@/lib/finance/finance-expected-cash-flows-types";
import {
  formatOpenAmountMinorAggregateForDisplay,
  summarizePaymentWindowForDisplay,
} from "@/lib/finance/finance-currency-aggregation";

type RegionalFmt = {
  currency: (amountMinorOrCents: number, currencyCode: string) => string;
};

function FoundationTierBadge({
  variant,
  label,
}: {
  variant: "expected" | "limited" | "reference";
  label: string;
}) {
  const base =
    "inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold tracking-wide max-w-[min(100%,20rem)] text-left leading-snug";
  const byVariant =
    variant === "reference"
      ? "border border-dashed border-input bg-transparent text-[var(--shell-text-muted)] font-medium normal-case"
      : variant === "limited"
        ? "border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/80 text-[var(--status-warn-fg)] uppercase"
        : "border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)] uppercase";
  return <span className={`${base} ${byVariant}`}>{label}</span>;
}

type Labels = {
  tierBadgeExpectedCandidate: string;
  tierBadgeExpectedLimited: string;
  tierBadgeObservedOnly: string;
  timeBucketContractLine: string;
  inflowTitle: string;
  inflowBody: string;
  inflowDueToday: string;
  inflowOverdue: string;
  inflowNotDue: string;
  inflowNoDueDate: string;
  inflowOpenTotal: string;
  outflowTitle: string;
  outflowBody: string;
  outNotYetDue: string;
  outDueToday: string;
  outOverdue: string;
  outNoDueDate: string;
  plannedTitle: string;
  plannedBody: string;
  plannedAnchorNote: string;
  boundaryScopeAr: string;
  boundaryScopeAp: string;
  boundaryScopePlanned: string;
  kpiDominantCurrencyNote: (currency: string) => string;
  boundariesTitle: string;
  boundariesBody: string;
  boundariesNotForecast: string;
  boundariesUncertainty: string;
  boundariesClosureNonGoals: string;
  mcBanner: string;
  noDueBanner: string;
  observedReferenceTitle: string;
  observedReferenceBody: string;
  observedMovementStripTitle: string;
  observedStripCashInLabel: string;
  observedStripCashInHint: string;
  observedStripExecutedLabel: string;
  observedStripExecutedHint: string;
  observedStripAsymmetryNote: string;
  observedReferenceTrend: string;
  observedReferenceCash: string;
  observedReferenceRvl: string;
  drillOpenItems: string;
  drillApList: string;
  drillApSteering: string;
  drillCashPhase2: string;
  drillPaymentsList: string;
  drillVendorRuns: string;
  deepLinkHelpLine: string;
  observedReferenceFootnote: string;
  partialPaymentReminder: string;
  vendorRunsBaseRouteExplanation: string;
};

type Hrefs = {
  openItems: string;
  openItemsOverdue: string;
  openItemsNotDue: string;
  openItemsNoDueDate: string;
  apNotYetDue: string;
  apDueToday: string;
  apOverdue: string;
  apNoDueDate: string;
  apSteering: string;
  drillApList: string;
  paymentsList: string;
  vendorRuns: string;
  cashPhase2: string;
  trendComparison: string;
  receivablesVsLiabilitiesPhase2: string;
};

export function FinanceExpectedCashFlowsSection({
  data,
  fmt,
  labels,
  hrefs,
  formatKpiCount,
  compact = false,
}: {
  data: ExpectedCashFlowsPageData;
  fmt: RegionalFmt;
  labels: Labels;
  hrefs: Hrefs;
  formatKpiCount: (count: number) => string;
  displayCurrencyCode?: string;
  compact?: boolean;
}) {
  const { central: d, expectationMixedCurrency, arDisplay, apDisplay } = data;
  const ar = arDisplay.snapshot;
  const arCur = arDisplay.currencyCode;
  const agg = apDisplay.aggregates;
  const apCur = apDisplay.currencyCode;
  const planned = d.ap.plannedOutflow;
  const executed = d.ap.executedOutflow;
  const cashIn = d.cashIn;

  if (compact) {
    return (
      <div className={OVERVIEW_KPI_GRID_CLASS}>
        <OverviewKpiStatCard
          href={hrefs.openItemsOverdue}
          label={labels.inflowOverdue}
          value={formatOpenAmountMinorAggregateForDisplay(ar.overdue, (c, code) => fmt.currency(c, code))}
          countLabel={formatKpiCount(ar.overdueCount)}
        />
        <OverviewKpiStatCard
          href={hrefs.openItems}
          label={labels.inflowDueToday}
          value={formatOpenAmountMinorAggregateForDisplay(ar.dueToday, (c, code) => fmt.currency(c, code))}
          countLabel={formatKpiCount(ar.dueTodayCount)}
        />
        <OverviewKpiStatCard
          href={hrefs.apOverdue}
          label={labels.outOverdue}
          value={fmt.currency(agg.overdueTotalMinor, apCur)}
          countLabel={formatKpiCount(agg.overdueCount)}
        />
        <OverviewKpiStatCard
          href={hrefs.apDueToday}
          label={labels.outDueToday}
          value={fmt.currency(agg.dueTodayTotalMinor, apCur)}
          countLabel={formatKpiCount(agg.dueTodayCount)}
        />
      </div>
    );
  }

  const kpiCardClass = FINANCE_KPI_CARD_CLASS;
  const kpiCardWarning = FINANCE_KPI_CARD_WARNING_CLASS;

  const hasNoDueAnywhere =
    d.ar.openNoDueDateCount > 0 || d.ap.stock.aggregates.noDueDateCount > 0;

  return (
    <div className="w-full min-w-0 space-y-6">
      <div className="rounded-[5px] border border-dashed border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-4 py-3 text-xs text-[var(--shell-text-secondary)] space-y-2">
        <p>{labels.timeBucketContractLine}</p>
        <p className="border-t border-[var(--shell-border-subtle)]/80/80 pt-2">{labels.deepLinkHelpLine}</p>
      </div>

      <FinanceBoundaryCallout variant="boundary">
        <p className="font-medium">{labels.boundariesNotForecast}</p>
        <p className="mt-1 text-xs opacity-90">{labels.boundariesUncertainty}</p>
      </FinanceBoundaryCallout>

      {!expectationMixedCurrency.allowed ? (
        <FinanceBoundaryCallout variant="mixedCurrency">{labels.mcBanner}</FinanceBoundaryCallout>
      ) : null}

      {hasNoDueAnywhere ? (
        <FinanceBoundaryCallout variant="noDueDate">{labels.noDueBanner}</FinanceBoundaryCallout>
      ) : null}

      <FinanceBoundaryCallout variant="neutralInfo">
        <p className="font-medium text-[var(--shell-text-primary)]">{labels.observedReferenceTitle}</p>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{labels.observedReferenceBody}</p>
        <p className="mt-3 text-xs font-medium text-[var(--shell-text-primary)]">{labels.observedMovementStripTitle}</p>
        <p className="mt-2 flex flex-wrap items-center gap-2">
          <FoundationTierBadge variant="reference" label={labels.tierBadgeObservedOnly} />
        </p>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">{labels.observedReferenceFootnote}</p>
        <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]/40 p-3">
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.observedStripCashInLabel}</p>
            <p className="text-lg font-semibold mt-0.5">
              {summarizePaymentWindowForDisplay(cashIn, (minor, code) => fmt.currency(minor, code))}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)] mt-1">{formatKpiCount(cashIn.paymentCount)}</p>
            <p className="text-xs text-[var(--shell-text-muted)] mt-2 leading-snug">{labels.observedStripCashInHint}</p>
            <div className="mt-2">
              <Link href={hrefs.paymentsList} className={financeHubNavLinkClass}>
                {labels.drillPaymentsList}
              </Link>
            </div>
          </div>
          <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)]/40 p-3">
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.observedStripExecutedLabel}</p>
            <p className="text-lg font-semibold mt-0.5">{fmt.currency(executed.sumMinor, executed.currencyCode)}</p>
            <p className="text-xs text-[var(--shell-text-muted)] mt-1">{formatKpiCount(executed.rowCount)}</p>
            <p className="text-xs text-[var(--shell-text-muted)] mt-2 leading-snug">{labels.observedStripExecutedHint}</p>
            <div className="mt-2">
              <Link href={hrefs.vendorRuns} className={financeHubNavLinkClass}>
                {labels.drillVendorRuns}
              </Link>
            </div>
            <p className="mt-1 text-[11px] text-[var(--shell-text-muted)]">{labels.vendorRunsBaseRouteExplanation}</p>
          </div>
        </div>
        <p className="mt-3 text-xs text-[var(--shell-text-secondary)]">{labels.observedStripAsymmetryNote}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Link href={hrefs.trendComparison} className={financeHubNavLinkClass}>
            {labels.observedReferenceTrend}
          </Link>
          <Link href={hrefs.cashPhase2} className={financeHubNavLinkClass}>
            {labels.observedReferenceCash}
          </Link>
          <Link href={hrefs.receivablesVsLiabilitiesPhase2} className={financeHubNavLinkClass}>
            {labels.observedReferenceRvl}
          </Link>
        </div>
      </FinanceBoundaryCallout>

      <CentralSteeringModuleShell
        variant="snapshot"
        title={labels.inflowTitle}
        titleAccessory={<FoundationTierBadge variant="expected" label={labels.tierBadgeExpectedCandidate} />}
        description={labels.inflowBody}
        scopeHint={labels.boundaryScopeAr}
        scopeHintTone="warning"
        footer={
          <Link href={hrefs.openItems} className={financeHubNavLinkClass}>
            {labels.drillOpenItems}
          </Link>
        }
      >
        {arDisplay.showDominantOnlyNote ? (
          <p className="text-xs text-[var(--status-warn-fg)] mb-2">{labels.kpiDominantCurrencyNote(arCur)}</p>
        ) : null}
        <p className="text-xs text-[var(--shell-text-muted)] mb-3">{labels.partialPaymentReminder}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link href={hrefs.openItems} className={kpiCardClass}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.inflowOpenTotal}</p>
            <p className="text-lg font-semibold">
              {formatOpenAmountMinorAggregateForDisplay(ar.openTotal, (c, code) => fmt.currency(c, code))}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(ar.openCount)}</p>
          </Link>
          <Link href={hrefs.openItemsOverdue} className={kpiCardWarning}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.inflowOverdue}</p>
            <p className="text-lg font-semibold text-[var(--status-warn-fg)]">
              {formatOpenAmountMinorAggregateForDisplay(ar.overdue, (c, code) => fmt.currency(c, code))}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(ar.overdueCount)}</p>
          </Link>
          <Link href={hrefs.openItems} className={kpiCardClass}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.inflowDueToday}</p>
            <p className="text-lg font-semibold">
              {formatOpenAmountMinorAggregateForDisplay(ar.dueToday, (c, code) => fmt.currency(c, code))}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(ar.dueTodayCount)}</p>
          </Link>
          <Link href={hrefs.openItemsNotDue} className={kpiCardClass}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.inflowNotDue}</p>
            <p className="text-lg font-semibold">
              {formatOpenAmountMinorAggregateForDisplay(ar.notDueYet, (c, code) => fmt.currency(c, code))}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(ar.notDueYetCount)}</p>
          </Link>
        </div>
        {ar.openNoDueDateCount > 0 ? (
          <div className="mt-2">
            <Link href={hrefs.openItemsNoDueDate} className={financeHubNavLinkClass}>
              {labels.inflowNoDueDate}:{" "}
              {formatOpenAmountMinorAggregateForDisplay(ar.openNoDueDate, (c, code) => fmt.currency(c, code))} (
              {formatKpiCount(ar.openNoDueDateCount)})
            </Link>
          </div>
        ) : null}
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell
        variant="snapshot"
        title={labels.outflowTitle}
        titleAccessory={<FoundationTierBadge variant="expected" label={labels.tierBadgeExpectedCandidate} />}
        description={labels.outflowBody}
        scopeHint={labels.boundaryScopeAp}
        scopeHintTone="warning"
        footer={
          <div className="flex flex-wrap gap-2">
            <Link href={hrefs.drillApList} className={financeHubNavLinkClass}>
              {labels.drillApList}
            </Link>
            <Link href={hrefs.apSteering} className={financeHubNavLinkClass}>
              {labels.drillApSteering}
            </Link>
          </div>
        }
      >
        {apDisplay.showDominantOnlyNote ? (
          <p className="text-xs text-[var(--status-warn-fg)] mb-2">{labels.kpiDominantCurrencyNote(apCur)}</p>
        ) : null}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link href={hrefs.apNotYetDue} className={kpiCardClass}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.outNotYetDue}</p>
            <p className="text-lg font-semibold">{fmt.currency(agg.openTotalMinor, apCur)}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(agg.openCount)}</p>
          </Link>
          <Link href={hrefs.apDueToday} className={kpiCardClass}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.outDueToday}</p>
            <p className="text-lg font-semibold">{fmt.currency(agg.dueTodayTotalMinor, apCur)}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(agg.dueTodayCount)}</p>
          </Link>
          <Link href={hrefs.apOverdue} className={kpiCardWarning}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.outOverdue}</p>
            <p className="text-lg font-semibold text-[var(--status-warn-fg)]">
              {fmt.currency(agg.overdueTotalMinor, apCur)}
            </p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(agg.overdueCount)}</p>
          </Link>
          <Link href={hrefs.apNoDueDate} className={kpiCardClass}>
            <p className="text-xs text-[var(--shell-text-muted)]">{labels.outNoDueDate}</p>
            <p className="text-lg font-semibold">{fmt.currency(agg.noDueDateTotalMinor, apCur)}</p>
            <p className="text-xs text-[var(--shell-text-muted)]">{formatKpiCount(agg.noDueDateCount)}</p>
          </Link>
        </div>
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell
        variant="movement"
        title={labels.plannedTitle}
        titleAccessory={<FoundationTierBadge variant="limited" label={labels.tierBadgeExpectedLimited} />}
        description={labels.plannedBody}
        scopeHint={labels.boundaryScopePlanned}
        scopeHintTone="warning"
        footer={
          <div className="space-y-2">
            <Link href={hrefs.vendorRuns} className={financeHubNavLinkClass}>
              {labels.drillVendorRuns}
            </Link>
            <p className="text-[11px] text-[var(--shell-text-muted)]">{labels.vendorRunsBaseRouteExplanation}</p>
          </div>
        }
      >
        <p className="text-xs text-[var(--status-warn-fg)] mb-2">{labels.plannedAnchorNote}</p>
        <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
          <p className="text-sm font-semibold">{fmt.currency(planned.sumMinor, planned.currencyCode)}</p>
          <p className="text-xs text-[var(--shell-text-muted)] mt-1">{formatKpiCount(planned.rowCount)}</p>
        </div>
      </CentralSteeringModuleShell>

      <CentralSteeringModuleShell variant="snapshot" title={labels.boundariesTitle} description={labels.boundariesBody}>
        <ul className="list-disc pl-5 space-y-1 text-sm text-[var(--shell-text-secondary)]">
          <li>{labels.boundariesNotForecast}</li>
          <li>{labels.boundariesUncertainty}</li>
          <li>{labels.boundariesClosureNonGoals}</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={hrefs.cashPhase2} className={financeHubNavLinkClass}>
            {labels.drillCashPhase2}
          </Link>
        </div>
      </CentralSteeringModuleShell>
    </div>
  );
}

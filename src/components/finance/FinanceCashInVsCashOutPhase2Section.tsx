import Link from "next/link";
import { CentralSteeringModuleShell } from "@/components/finance/CentralSteeringModuleShell";
import { OverviewKpiStatCard } from "@/components/ui/overview-kpi-stat-card";
import { OVERVIEW_KPI_GRID_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import type { CashInVsCashOutPhase2Data } from "@/lib/finance/cash-in-vs-cash-out-phase-2-service";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import { Routes } from "@/lib/routes";

type RegionalFmt = {
  currency: (amountMinorOrCents: number, currencyCode: string) => string;
};

type Labels = {
  sectionComparisonTitle: string;
  sectionComparisonBody: string;
  pageBoundaryHint: string;
  asymmetryHint: string;
  detailsBoundariesTitle: string;
  scopeIntro: string;
  footerNoNet: string;
  footerShareable: string;
  centralAsOf: string;
  centralWindow: string;
  moduleCashInTitle: string;
  moduleCashInBody: string;
  moduleCashInScope: string;
  moduleCashOutExecutedTitle: string;
  moduleCashOutExecutedBody: string;
  moduleCashOutExecutedScope: string;
  modulePlannedTitle: string;
  modulePlannedBody: string;
  modulePlannedScope: string;
  moduleExpensesTitle: string;
  moduleExpensesBody: string;
  moduleExpensesScope: string;
  anchorPaidAt: string;
  anchorExecutedAt: string;
  anchorExpenseDate: string;
  plannedOutflowHint: string;
  ctaPayments: string;
  ctaVendorReporting: string;
  ctaVendorRuns: string;
  ctaExpenseReceipts: string;
  emptyMovementHint: string;
};

function paymentsHref(q: CentralSteeringQuery) {
  const p = new URLSearchParams();
  p.set("date_from", q.processFrom);
  p.set("date_to", q.processTo);
  p.set("status", "succeeded");
  return `${Routes.finance.payments}?${p.toString()}`;
}

function formatCashInValue(
  data: CashInVsCashOutPhase2Data["cashInExecuted"],
  fmt: RegionalFmt
): string {
  if (data.paymentCount === 0) return "–";
  if (data.unifiedTotalMinor != null && data.unifiedTotalCurrencyCode) {
    return fmt.currency(data.unifiedTotalMinor, data.unifiedTotalCurrencyCode);
  }
  return (
    data.byCurrency
      .filter((s) => s.sumMinor > 0)
      .map((s) => fmt.currency(s.sumMinor, s.currencyCode))
      .join(" · ") || "–"
  );
}

function ModuleValueBlock({
  value,
  countLabel,
  anchorHint,
  extraHint,
}: {
  value: string;
  countLabel: string;
  anchorHint?: string;
  extraHint?: string;
}) {
  return (
    <div className="rounded-[5px] border border-[var(--shell-border-subtle)] p-4">
      {anchorHint ? <p className="ui-text-faint text-[11px]">{anchorHint}</p> : null}
      <p className="ui-stat-card-value mt-1 text-2xl tabular-nums">{value}</p>
      <p className="ui-text-faint mt-1 text-xs">{countLabel}</p>
      {extraHint ? <p className="ui-text-faint mt-2 text-[11px] leading-relaxed">{extraHint}</p> : null}
    </div>
  );
}

function CurrencyBreakdown({
  slices,
  fmt,
}: {
  slices: readonly { currencyCode: string; sumMinor: number; count: number }[];
  fmt: RegionalFmt;
}) {
  const active = slices.filter((s) => s.sumMinor > 0);
  if (active.length <= 1) return null;
  return (
    <ul className="mt-3 space-y-1.5 border-t border-[var(--shell-border-subtle)] pt-3 text-xs">
      {active.map((s) => (
        <li key={s.currencyCode} className="flex items-baseline justify-between gap-3">
          <span className="font-medium ui-text-muted">{s.currencyCode}</span>
          <span className="tabular-nums ui-text-strong">
            {fmt.currency(s.sumMinor, s.currencyCode)} · {s.count}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function FinanceCashInVsCashOutPhase2Section({
  data,
  fmt,
  labels,
  formatRowCount,
  shareableHref,
  part = "all",
  compact = false,
}: {
  data: CashInVsCashOutPhase2Data;
  fmt: RegionalFmt;
  labels: Labels;
  formatRowCount: (count: number) => string;
  shareableHref: string;
  part?: "kpis" | "footnotes" | "all";
  compact?: boolean;
}) {
  const q = data.query;
  const cashInEmpty = data.cashInExecuted.paymentCount === 0;
  const executedEmpty = data.cashOutExecuted.rowCount === 0 && data.cashOutExecuted.sumMinor === 0;
  const plannedEmpty = data.plannedOutflow.rowCount === 0 && data.plannedOutflow.sumMinor === 0;
  const expensesEmpty = data.expensesRecorded.rowCount === 0 && data.expensesRecorded.sumMinor === 0;

  if (compact) {
    return (
      <div className={OVERVIEW_KPI_GRID_CLASS}>
        <OverviewKpiStatCard
          href={paymentsHref(q)}
          label={labels.moduleCashInTitle}
          value={formatCashInValue(data.cashInExecuted, fmt)}
          countLabel={cashInEmpty ? labels.emptyMovementHint : formatRowCount(data.cashInExecuted.paymentCount)}
        />
        <OverviewKpiStatCard
          href={Routes.finance.vendorPaymentReporting}
          label={labels.moduleCashOutExecutedTitle}
          value={
            executedEmpty
              ? "–"
              : fmt.currency(data.cashOutExecuted.sumMinor, data.cashOutExecuted.currencyCode)
          }
          countLabel={executedEmpty ? labels.emptyMovementHint : formatRowCount(data.cashOutExecuted.rowCount)}
        />
        <OverviewKpiStatCard
          href={Routes.finance.vendorPaymentRuns}
          label={labels.modulePlannedTitle}
          value={
            plannedEmpty ? "–" : fmt.currency(data.plannedOutflow.sumMinor, data.plannedOutflow.currencyCode)
          }
          countLabel={plannedEmpty ? labels.emptyMovementHint : formatRowCount(data.plannedOutflow.rowCount)}
        />
        <OverviewKpiStatCard
          href={Routes.finance.expenseReceipts}
          label={labels.moduleExpensesTitle}
          value={
            expensesEmpty
              ? "–"
              : fmt.currency(data.expensesRecorded.sumMinor, data.expensesRecorded.currencyCode)
          }
          countLabel={expensesEmpty ? labels.emptyMovementHint : formatRowCount(data.expensesRecorded.rowCount)}
        />
      </div>
    );
  }

  const moduleDetailSection = (
    <>
      <p className="text-xs ui-text-faint">
        {labels.centralAsOf}: {q.asOf} · {labels.centralWindow}: {q.processFrom} – {q.processTo}
      </p>
      <section aria-labelledby="cash-in-out-comparison-heading" className="space-y-3">
        <div className="space-y-1">
          <h2 id="cash-in-out-comparison-heading" className="text-sm font-semibold ui-text-strong">
            {labels.sectionComparisonTitle}
          </h2>
          <p className="text-xs ui-text-muted">{labels.sectionComparisonBody}</p>
        </div>
        <div className="grid auto-rows-fr gap-4 lg:grid-cols-2">
          <CentralSteeringModuleShell
            variant="movement"
            stretch
            dense
            title={labels.moduleCashInTitle}
            description={labels.moduleCashInBody}
            scopeHint={labels.moduleCashInScope}
            scopeHintTone="warning"
            footer={
              <Link href={paymentsHref(q)} className={financeHubNavLinkClass}>
                {labels.ctaPayments}
              </Link>
            }
          >
            <ModuleValueBlock
              anchorHint={labels.anchorPaidAt}
              value={formatCashInValue(data.cashInExecuted, fmt)}
              countLabel={
                cashInEmpty
                  ? labels.emptyMovementHint
                  : formatRowCount(data.cashInExecuted.paymentCount)
              }
            />
            <CurrencyBreakdown slices={data.cashInExecuted.byCurrency} fmt={fmt} />
          </CentralSteeringModuleShell>

          <CentralSteeringModuleShell
            variant="movement"
            stretch
            dense
            title={labels.moduleCashOutExecutedTitle}
            description={labels.moduleCashOutExecutedBody}
            scopeHint={labels.moduleCashOutExecutedScope}
            scopeHintTone="warning"
            footer={
              <Link href={Routes.finance.vendorPaymentReporting} className={financeHubNavLinkClass}>
                {labels.ctaVendorReporting}
              </Link>
            }
          >
            <ModuleValueBlock
              anchorHint={labels.anchorExecutedAt}
              value={
                executedEmpty
                  ? "–"
                  : fmt.currency(data.cashOutExecuted.sumMinor, data.cashOutExecuted.currencyCode)
              }
              countLabel={
                executedEmpty
                  ? labels.emptyMovementHint
                  : formatRowCount(data.cashOutExecuted.rowCount)
              }
            />
          </CentralSteeringModuleShell>
        </div>
      </section>

      <section aria-labelledby="cash-in-out-supplementary-heading" className="space-y-3">
        <h2 id="cash-in-out-supplementary-heading" className="sr-only">
          {labels.modulePlannedTitle} / {labels.moduleExpensesTitle}
        </h2>
        <div className="grid auto-rows-fr gap-4 lg:grid-cols-2">
          <CentralSteeringModuleShell
            variant="movement"
            stretch
            dense
            title={labels.modulePlannedTitle}
            description={labels.modulePlannedBody}
            scopeHint={labels.modulePlannedScope}
            scopeHintTone="warning"
            footer={
              <Link href={Routes.finance.vendorPaymentRuns} className={financeHubNavLinkClass}>
                {labels.ctaVendorRuns}
              </Link>
            }
          >
            <ModuleValueBlock
              value={
                plannedEmpty
                  ? "–"
                  : fmt.currency(data.plannedOutflow.sumMinor, data.plannedOutflow.currencyCode)
              }
              countLabel={
                plannedEmpty
                  ? labels.emptyMovementHint
                  : formatRowCount(data.plannedOutflow.rowCount)
              }
              extraHint={labels.plannedOutflowHint}
            />
          </CentralSteeringModuleShell>

          <CentralSteeringModuleShell
            variant="movement"
            stretch
            dense
            title={labels.moduleExpensesTitle}
            description={labels.moduleExpensesBody}
            scopeHint={labels.moduleExpensesScope}
            footer={
              <Link href={Routes.finance.expenseReceipts} className={financeHubNavLinkClass}>
                {labels.ctaExpenseReceipts}
              </Link>
            }
          >
            <ModuleValueBlock
              anchorHint={labels.anchorExpenseDate}
              value={
                expensesEmpty
                  ? "–"
                  : fmt.currency(data.expensesRecorded.sumMinor, data.expensesRecorded.currencyCode)
              }
              countLabel={
                expensesEmpty
                  ? labels.emptyMovementHint
                  : formatRowCount(data.expensesRecorded.rowCount)
              }
            />
          </CentralSteeringModuleShell>
        </div>
      </section>
    </>
  );

  const footnotes = (
    <>
      <p className="ui-theme-hint-panel-body text-xs ui-text-muted">{labels.asymmetryHint}</p>
      <p className="ui-theme-hint-panel-body text-xs ui-text-muted">{labels.pageBoundaryHint}</p>
      <details className="ui-theme-hint-panel">
        <summary className="cursor-pointer ui-theme-hint-panel-title">{labels.detailsBoundariesTitle}</summary>
        <div className="ui-theme-hint-panel-body mt-2 space-y-2 text-xs">
          <p>{labels.scopeIntro}</p>
          <p>{labels.footerNoNet}</p>
          <p>
            {labels.footerShareable}{" "}
            <Link href={shareableHref} className="ui-link break-all">
              {shareableHref}
            </Link>
          </p>
        </div>
      </details>
    </>
  );

  if (part === "kpis") {
    return <div className="cash-in-vs-cash-out-phase-2 space-y-6 print:max-w-none">{moduleDetailSection}</div>;
  }

  if (part === "footnotes") {
    return <div className="cash-in-vs-cash-out-phase-2 space-y-4 print:max-w-none">{footnotes}</div>;
  }

  return (
    <div className="cash-in-vs-cash-out-phase-2 space-y-6 print:max-w-none">
      {moduleDetailSection}
      {footnotes}
    </div>
  );
}

import Link from "next/link";
import { financeHubNavLinkClass } from "@/lib/finance/finance-hub-nav";
import {
  formatOpenAmountMinorAggregateForDisplay,
  type OpenAmountMinorByCurrencyAggregate,
  type PaymentInflowWindowAggregate,
} from "@/lib/finance/finance-currency-aggregation";

export type FinanceSteeringDetailModulesLabels = {
  sectionTitle: string;
  receivablesTitle: string;
  receivablesBody: string;
  receivablesOpen: string;
  receivablesOverdue: string;
  receivablesCtaWorklist: string;
  receivablesCtaOverdue: string;
  receivablesCtaReporting: string;
  dunningTitle: string;
  dunningBody: string;
  dunningEligible: string;
  dunningEligibleMixedHint: string;
  dunningCtaWorklist: string;
  dunningCtaNotices: string;
  dunningCtaReporting: string;
  paymentsTitle: string;
  paymentsBody: string;
  paymentsCta: string;
};

type Props = {
  labels: FinanceSteeringDetailModulesLabels;
  /** Tenant-Standard-Anzeigewährung (ISO 4217) für aggregierte Summen ohne Zeilenwährung. */
  displayCurrencyCode: string;
  receivables: {
    openCount: number;
    overdueCount: number;
    sumOpenCents: number | null;
    sumOverdueCents: number | null;
    byCurrency: readonly {
      currencyCode: string;
      sumOpenMinor: number;
      sumOverdueMinor: number;
    }[];
    hrefWorklist: string;
    hrefOverdue: string;
    hrefReporting: string;
    formatCurrency: (cents: number, code: string) => string;
  };
  dunning: {
    eligibleCount: number;
  } & OpenAmountMinorByCurrencyAggregate & {
    hrefWorklist: string;
    hrefDunning: string;
    hrefReporting: string;
    formatCurrency: (cents: number, code: string) => string;
  };
  payments: PaymentInflowWindowAggregate & {
    hrefPayments: string;
    formatCurrency: (cents: number, code: string) => string;
  };
};

const moduleCtaLinkClass = financeHubNavLinkClass;

export function FinanceSteeringDetailModules({
  labels,
  displayCurrencyCode,
  receivables,
  dunning,
  payments,
}: Props) {
  return (
    <section className="space-y-4">
      <h2 className="text-base font-semibold text-[var(--shell-text-primary)]">{labels.sectionTitle}</h2>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col ui-section p-4">
          <h3 className="font-medium text-[var(--shell-text-primary)]">{labels.receivablesTitle}</h3>
          <p className="mt-2 text-sm text-[var(--shell-text-secondary)]">{labels.receivablesBody}</p>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--shell-text-muted)]">{labels.receivablesOpen}</dt>
              <dd className="font-semibold tabular-nums">{receivables.openCount}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[var(--shell-text-muted)]">{labels.receivablesOverdue}</dt>
              <dd className="font-semibold tabular-nums">{receivables.overdueCount}</dd>
            </div>
            <div className="flex justify-between gap-2 text-xs text-[var(--shell-text-secondary)]">
              <span>
                {receivables.openCount === 0
                  ? "–"
                  : receivables.sumOpenCents != null
                    ? receivables.formatCurrency(
                        receivables.sumOpenCents,
                        receivables.byCurrency[0]?.currencyCode ?? displayCurrencyCode
                      )
                    : receivables.byCurrency
                        .filter((s) => s.sumOpenMinor > 0)
                        .map((s) => receivables.formatCurrency(s.sumOpenMinor, s.currencyCode))
                        .join(" · ") || "–"}
              </span>
              <span>
                {receivables.overdueCount === 0
                  ? "–"
                  : receivables.sumOverdueCents != null
                    ? receivables.formatCurrency(
                        receivables.sumOverdueCents,
                        receivables.byCurrency[0]?.currencyCode ?? displayCurrencyCode
                      )
                    : receivables.byCurrency
                        .filter((s) => s.sumOverdueMinor > 0)
                        .map((s) => receivables.formatCurrency(s.sumOverdueMinor, s.currencyCode))
                        .join(" · ") || "–"}
              </span>
            </div>
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={receivables.hrefWorklist} className={moduleCtaLinkClass}>
              {labels.receivablesCtaWorklist}
            </Link>
            <Link href={receivables.hrefOverdue} className={moduleCtaLinkClass}>
              {labels.receivablesCtaOverdue}
            </Link>
            <Link href={receivables.hrefReporting} className={moduleCtaLinkClass}>
              {labels.receivablesCtaReporting}
            </Link>
          </div>
        </div>

        <div className="flex flex-col rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/50 p-4">
          <h3 className="font-medium text-[var(--status-warn-fg)]">{labels.dunningTitle}</h3>
          <p className="mt-2 text-sm text-[var(--status-warn-fg)]/90">{labels.dunningBody}</p>
          <p className="mt-3 text-lg font-semibold tabular-nums text-[var(--status-warn-fg)]">
            {dunning.eligibleCount}{" "}
            <span className="text-sm font-normal text-[var(--status-warn-fg)]">
              ·{" "}
              {formatOpenAmountMinorAggregateForDisplay(dunning, (c, code) => dunning.formatCurrency(c, code))}
            </span>
          </p>
          {dunning.valuationMode === "mixed_without_total" && dunning.eligibleCount > 0 ? (
            <p className="mt-1 text-xs text-[var(--status-warn-fg)]">{labels.dunningEligibleMixedHint}</p>
          ) : null}
          <p className="mt-1 text-xs text-[var(--status-warn-fg)]">{labels.dunningEligible}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={dunning.hrefWorklist} className={moduleCtaLinkClass}>
              {labels.dunningCtaWorklist}
            </Link>
            <Link href={dunning.hrefDunning} className={moduleCtaLinkClass}>
              {labels.dunningCtaNotices}
            </Link>
            <Link href={dunning.hrefReporting} className={moduleCtaLinkClass}>
              {labels.dunningCtaReporting}
            </Link>
          </div>
        </div>

        <div className="flex flex-col rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]/40 p-4">
          <h3 className="font-medium text-[var(--status-ok-fg)]">{labels.paymentsTitle}</h3>
          <p className="mt-2 text-sm text-[var(--status-ok-fg)]/85">{labels.paymentsBody}</p>
          <p className="mt-3 text-lg font-semibold tabular-nums text-[var(--status-ok-fg)]">
            {payments.paymentCount}{" "}
            <span className="text-sm font-normal text-[var(--status-ok-fg)]">
              ·{" "}
              {payments.paymentCount === 0
                ? "–"
                : payments.unifiedTotalMinor != null && payments.unifiedTotalCurrencyCode
                  ? payments.unifiedTotalMinor > 0
                    ? payments.formatCurrency(payments.unifiedTotalMinor, payments.unifiedTotalCurrencyCode)
                    : "–"
                  : payments.byCurrency
                      .filter((s) => s.sumMinor > 0)
                      .map((s) => payments.formatCurrency(s.sumMinor, s.currencyCode))
                      .join(" · ") || "–"}
            </span>
          </p>
          <Link href={payments.hrefPayments} className={`mt-4 inline-flex ${moduleCtaLinkClass}`}>
            {labels.paymentsCta}
          </Link>
        </div>
      </div>
    </section>
  );
}

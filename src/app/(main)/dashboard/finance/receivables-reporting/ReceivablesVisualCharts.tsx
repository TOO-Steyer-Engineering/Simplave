/**
 * Visual Receivables Reporting – Plus-Block.
 * Balkendiagramme über die zentrale BarList (shadcn/ui-Chart-Basis).
 * Kritische Buckets tragen die Warnfarbe (--chart-3) als Status, nicht als Serie.
 * Siehe docs/finance/BASIC_VS_PLUS_RECEIVABLES_DUNNING.md.
 */

import Link from "next/link";
import type {
  AgingBucket,
  AgingBucketSummary,
  DunningEligibleSummary,
  ReceivablesStatus,
  ReceivablesStatusSummary,
} from "@/lib/finance/open-items-service";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import { Routes } from "@/lib/routes";
import { BarList, type BarItem } from "@/components/charts/BarList";

type Props = {
  agingBuckets: AgingBucketSummary[];
  statusSummary: ReceivablesStatusSummary[];
  dunningEligible: DunningEligibleSummary;
  agingLabels: Record<AgingBucket, string>;
  statusLabels: Record<ReceivablesStatus, string>;
  formatCurrency: (cents: number, currency: string) => string;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

export function ReceivablesVisualCharts({
  agingBuckets,
  statusSummary,
  dunningEligible,
  agingLabels,
  statusLabels,
  formatCurrency,
  t,
}: Props) {
  const agingChartMixed = agingBuckets.some((b) => b.count > 0 && b.valuationMode === "mixed_without_total");
  const statusChartMixed = statusSummary.some((s) => s.count > 0 && s.valuationMode === "mixed_without_total");

  const agingItems: BarItem[] = agingBuckets.map((row) => {
    const isCritical = row.bucket === "90_plus" || row.bucket === "61_90";
    const amountLabel = formatOpenAmountMinorAggregateForDisplay(row, formatCurrency);
    return {
      label: agingLabels[row.bucket],
      value: row.count,
      tone: isCritical ? "warning" : "neutral",
      hint:
        row.valuationMode === "mixed_without_total" && row.count > 0
          ? t("financeReceivablesReporting.visualBarTooltipMixed", { count: row.count, amounts: amountLabel })
          : amountLabel,
    };
  });

  const statusItems: BarItem[] = statusSummary.map((row) => {
    const amountLabel = formatOpenAmountMinorAggregateForDisplay(row, formatCurrency);
    return {
      label: statusLabels[row.status],
      value: row.count,
      tone: row.status === "overdue" ? "warning" : "neutral",
      hint:
        row.valuationMode === "mixed_without_total" && row.count > 0
          ? t("financeReceivablesReporting.visualBarTooltipMixed", { count: row.count, amounts: amountLabel })
          : amountLabel,
    };
  });

  return (
    <section
      className="space-y-6 rounded-[5px] border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/50 p-6 dark:border-[var(--theme-brand-primary)] dark:bg-[var(--theme-tint)]/10"
      aria-labelledby="receivables-visual-title"
    >
      <div className="flex items-center gap-2">
        <h2 id="receivables-visual-title" className="text-lg font-medium text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
          {t("financeReceivablesReporting.visualTitle")}
        </h2>
        <span className="ui-status ui-status--info">
          Plus
        </span>
      </div>
      <p className="text-sm text-[var(--theme-ink)] dark:text-[var(--theme-ink)]">
        {t("financeReceivablesReporting.visualSubtitle")}
      </p>
      <p className="text-xs text-[var(--theme-ink)]/90 dark:text-[var(--theme-ink)]/90">{t("financeReceivablesReporting.visualPlusBridgeScopeNote")}</p>
      {agingChartMixed || statusChartMixed ? (
        <p className="text-xs text-[var(--theme-ink)]/85 dark:text-[var(--theme-ink)]/85 font-medium">{t("financeReceivablesReporting.visualChartsMixedFootnote")}</p>
      ) : null}

      {/* Aging-Verteilung */}
      <div>
        <h3 className="mb-3 text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("financeReceivablesReporting.visualAgingTitle")}
        </h3>
        <BarList items={agingItems} emptyLabel={t("financeReceivablesPlusAnalytics.emptyState")} />
      </div>

      {/* Status-Verteilung */}
      <div>
        <h3 className="mb-3 text-sm font-medium text-[var(--shell-text-secondary)]">
          {t("financeReceivablesReporting.visualStatusTitle")}
        </h3>
        <BarList items={statusItems} emptyLabel={t("financeReceivablesPlusAnalytics.emptyState")} />
      </div>

      {/* Mahnfähige – kompakte visuelle Summary */}
      {dunningEligible.eligibleCount > 0 && (
        <div>
          <h3 className="mb-3 text-sm font-medium text-[var(--shell-text-secondary)]">
            {t("financeReceivablesReporting.visualDunningTitle")}
          </h3>
          <Link
            href={`${Routes.finance.openItems}?dunning=1`}
            className="block rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/80 p-4 text-left hover:bg-[var(--status-warn-bg)]/80"
          >
            <div className="flex items-center justify-between">
              <span className="font-medium text-[var(--status-warn-fg)]">
                {dunningEligible.eligibleCount} {t("financeReceivablesReporting.dunningEligibleCount")}
              </span>
              <span className="text-sm font-medium text-[var(--status-warn-fg)]">
                {formatOpenAmountMinorAggregateForDisplay(dunningEligible, formatCurrency)}
              </span>
            </div>
            {dunningEligible.valuationMode === "mixed_without_total" ? (
              <p className="mt-1 text-xs text-[var(--status-warn-fg)]">
                {t("financeReceivablesReporting.dunningEligibleMixedHint")}
              </p>
            ) : null}
            <p className="mt-1 text-xs text-[var(--status-warn-fg)]">
              {t("financeReceivablesReporting.visualDunningDesc")}
            </p>
          </Link>
        </div>
      )}
    </section>
  );
}

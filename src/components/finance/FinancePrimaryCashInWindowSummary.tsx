import type { PaymentInflowBucket } from "@/lib/finance/finance-steering";
import { sumPaymentInflowBucketsWindow } from "@/lib/finance/finance-steering";

type Labels = {
  windowSummaryTitle: string;
  windowSumLabel: string;
  windowPaymentCountLabel: string;
  windowNote: string;
  mixedCurrencySumNote: string;
};

type Props = {
  buckets: readonly PaymentInflowBucket[];
  formatCurrency: (cents: number, currencyCode: string) => string;
  labels: Labels;
  /** `compact`: eine Zeile unter dem Chart (Executive-Dashboard); `full`: Kasten (Trend-Vollseite). */
  variant?: "full" | "compact";
};

export function FinancePrimaryCashInWindowSummary({
  buckets,
  formatCurrency,
  labels,
  variant = "full",
}: Props) {
  const agg = sumPaymentInflowBucketsWindow(buckets);

  const sumDisplay =
    agg.unifiedTotalMinor != null && agg.unifiedTotalCurrencyCode
      ? formatCurrency(agg.unifiedTotalMinor, agg.unifiedTotalCurrencyCode)
      : agg.byCurrency.length > 0
        ? agg.byCurrency
            .filter((s) => s.sumMinor > 0)
            .map((s) => formatCurrency(s.sumMinor, s.currencyCode))
            .join(" · ") || "—"
        : "—";

  if (variant === "compact") {
    return (
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          {labels.windowSumLabel}{" "}
          <span className="font-medium tabular-nums text-[var(--shell-text-primary)]">{sumDisplay}</span>
        </span>
        <span>
          {labels.windowPaymentCountLabel}{" "}
          <span className="font-medium tabular-nums text-[var(--shell-text-primary)]">{agg.paymentCount}</span>
        </span>
      </p>
    );
  }

  return (
    <div className="rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/80 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--shell-text-secondary)]">
        {labels.windowSummaryTitle}
      </p>
      <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-[var(--shell-text-primary)]">
        <span>
          <span className="text-xs text-[var(--shell-text-muted)]">{labels.windowSumLabel} </span>
          <span className="font-semibold tabular-nums">{sumDisplay}</span>
        </span>
        <span>
          <span className="text-xs text-[var(--shell-text-muted)]">{labels.windowPaymentCountLabel} </span>
          <span className="font-semibold tabular-nums">{agg.paymentCount}</span>
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-[var(--shell-text-secondary)]">
        {agg.valuationMode === "mixed_without_total" ? labels.mixedCurrencySumNote : labels.windowNote}
      </p>
    </div>
  );
}

import type { PaymentInflowBucket, SteeringGranularity } from "@/lib/finance/finance-steering";
import { paymentCountInBucket, sumMinorForCurrencyInBucket } from "@/lib/finance/finance-currency-aggregation";
import { cn } from "@/lib/utils";

type Props = {
  buckets: PaymentInflowBucket[];
  granularity: SteeringGranularity;
  formatCurrency: (cents: number, currencyCode: string) => string;
  /** Balkenhöhe: Betrag in dieser ISO-4217-Währung (nur wenn `usePaymentCountBars` false). */
  barAmountCurrencyCode: string;
  /** Gemischtes Cash-In-Fenster: keine kombinierte Betragsskala — Balken nach Zahlungsanzahl. */
  usePaymentCountBars: boolean;
  mixedCurrencyFootnote?: string;
  /** A4: zweite Serie (Vorperiode oder zweite Metrik), gleiche Bucket-Anzahl wie `buckets`. */
  compareBuckets?: PaymentInflowBucket[] | null;
  compareBarCurrencyCode?: string;
  compareUsePaymentCountBars?: boolean;
  primaryLegendLabel?: string;
  compareLegendLabel?: string;
  rowSubLabels?: string[];
  trendFootnote?: string;
  title: string;
  subtitle: string;
  legendSum: string;
  legendMovement: string;
  empty: string;
  grainLabelMonth: string;
  grainLabelWeek: string;
  /** `embedded`: schlanke Karte ohne Callout-Titel (Überschrift kommt von der Spalte). */
  presentation?: "callout" | "embedded";
};

function barPct(value: number, max: number): number {
  if (max <= 0) return 0;
  return Math.max(2, Math.round((value / max) * 100));
}

function bucketHasActivity(b: PaymentInflowBucket): boolean {
  return paymentCountInBucket(b) > 0 || b.byCurrency.some((s) => s.sumMinor > 0);
}

function formatBucketAmountsLine(
  b: PaymentInflowBucket,
  formatCurrency: (minor: number, code: string) => string
): string {
  const parts = b.byCurrency
    .filter((s) => s.sumMinor > 0)
    .map((s) => formatCurrency(s.sumMinor, s.currencyCode));
  return parts.length > 0 ? parts.join(" · ") : "–";
}

export function FinanceSteeringTrendPanel({
  buckets,
  granularity,
  formatCurrency,
  barAmountCurrencyCode,
  usePaymentCountBars,
  mixedCurrencyFootnote,
  compareBuckets,
  compareBarCurrencyCode,
  compareUsePaymentCountBars = false,
  primaryLegendLabel,
  compareLegendLabel,
  rowSubLabels,
  trendFootnote,
  title,
  subtitle,
  legendSum,
  legendMovement,
  empty,
  grainLabelMonth,
  grainLabelWeek,
  presentation = "callout",
}: Props) {
  const embedded = presentation === "embedded";
  const hasCompare =
    compareBuckets != null &&
    compareBuckets.length === buckets.length &&
    compareBarCurrencyCode != null &&
    compareBarCurrencyCode.length > 0;

  const primaryValues = buckets.map((b) =>
    usePaymentCountBars ? paymentCountInBucket(b) : sumMinorForCurrencyInBucket(b, barAmountCurrencyCode)
  );
  const compareValues = hasCompare
    ? compareBuckets!.map((b) =>
        compareUsePaymentCountBars
          ? paymentCountInBucket(b)
          : sumMinorForCurrencyInBucket(b, compareBarCurrencyCode!)
      )
    : [];

  const maxSumSingle = Math.max(1, ...primaryValues);

  const isEmpty = buckets.length === 0 || buckets.every((b) => !bucketHasActivity(b));

  return (
    <section
      className={cn(
        "w-full min-w-0",
        embedded
          ? "flex h-full min-h-0 flex-col"
          : "ui-callout ui-callout-brand p-6",
      )}
      aria-labelledby={embedded ? undefined : "finance-steering-chart-title"}
    >
      {embedded ? (
        <p className="text-xs text-muted-foreground">
          {granularity === "month" ? grainLabelMonth : grainLabelWeek}
        </p>
      ) : (
        <>
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="finance-steering-chart-title" className="text-lg font-semibold ui-text-strong">
              {title}
            </h2>
            <span className="ui-shell-brand-chip text-xs font-medium">
              {granularity === "month" ? grainLabelMonth : grainLabelWeek}
            </span>
          </div>
          <p className="text-sm ui-text-secondary">{subtitle}</p>
        </>
      )}
      <p className={cn("text-xs text-muted-foreground", embedded ? "mt-1" : "mt-2")}>
        <span className="font-medium text-[var(--shell-text-secondary)]">{legendMovement}</span>
        {" · "}
        {usePaymentCountBars ? mixedCurrencyFootnote ?? legendSum : legendSum}
      </p>
      {hasCompare && primaryLegendLabel && compareLegendLabel ? (
        <p className="mt-1 text-xs ui-text-secondary">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-[5px] ui-chart-legend-brand" />
            {primaryLegendLabel}
          </span>
          {" · "}
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-[5px]" style={{ backgroundColor: "var(--chart-3)" }} />
            {compareLegendLabel}
          </span>
        </p>
      ) : null}
      {trendFootnote ? (
        <p className="mt-1 text-[11px] ui-text-muted">{trendFootnote}</p>
      ) : null}

      {isEmpty ? (
        <p className={cn("text-sm text-muted-foreground", embedded ? "mt-4 flex-1" : "mt-6")}>{empty}</p>
      ) : (
        <div className={cn("w-full min-w-0 space-y-2", embedded ? "mt-3 flex-1" : "mt-6")}>
          {buckets.map((b, idx) => {
            const barMetric = primaryValues[idx] ?? 0;
            const cmpMetric = hasCompare ? (compareValues[idx] ?? 0) : 0;
            const rowMax = hasCompare ? Math.max(1, barMetric, cmpMetric) : maxSumSingle;
            const pctPrimary = barPct(barMetric, rowMax);
            const pctCompare = hasCompare ? barPct(cmpMetric, rowMax) : 0;
            const label =
              granularity === "month" && b.label.length === 7
                ? `${b.label.slice(0, 4)}-${b.label.slice(5, 7)}`
                : b.label;
            const subLabel = rowSubLabels?.[idx];
            const count = paymentCountInBucket(b);
            const rightCell = usePaymentCountBars
              ? formatBucketAmountsLine(b, formatCurrency)
              : barMetric > 0
                ? formatCurrency(barMetric, barAmountCurrencyCode)
                : "–";
            const compareBucket = hasCompare ? compareBuckets![idx] : null;
            const rightCompare =
              hasCompare && compareBucket
                ? compareUsePaymentCountBars
                  ? formatBucketAmountsLine(compareBucket, formatCurrency)
                  : cmpMetric > 0
                    ? formatCurrency(cmpMetric, compareBarCurrencyCode!)
                    : "–"
                : null;
            return (
              <div key={b.key} className="flex min-w-0 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                <span
                  className="min-w-0 shrink text-xs font-medium tabular-nums ui-text-secondary sm:max-w-[33%]"
                  title={`${count}`}
                >
                  {label}
                  {subLabel ? (
                    <span className="mt-0.5 block text-[10px] font-normal ui-text-muted">
                      {subLabel}
                    </span>
                  ) : null}
                </span>
                <div className="min-w-0 flex-1">
                  {hasCompare ? (
                    <div className="flex gap-1">
                      <div className="h-7 min-w-0 flex-1 overflow-hidden rounded-[5px] bg-[var(--shell-muted-bg)]">
                        <div
                          className="h-full rounded-[5px] transition-all ui-chart-bar-brand"
                          style={{ width: `${pctPrimary}%` }}
                          title={
                            usePaymentCountBars
                              ? `${count} payments`
                              : `${formatCurrency(barMetric, barAmountCurrencyCode)} · ${count}`
                          }
                        />
                      </div>
                      <div className="h-7 min-w-0 flex-1 overflow-hidden rounded-[5px] bg-[var(--shell-muted-bg)]">
                        <div
                          className="h-full rounded-[5px] transition-all"
                          style={{ width: `${pctCompare}%`, backgroundColor: "var(--chart-3)" }}
                          title={
                            compareUsePaymentCountBars
                              ? `${paymentCountInBucket(compareBucket!)} payments`
                              : `${formatCurrency(cmpMetric, compareBarCurrencyCode!)} · ${paymentCountInBucket(compareBucket!)}`
                          }
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="h-7 min-w-0 flex-1 overflow-hidden rounded-[5px] bg-[var(--shell-muted-bg)]">
                      <div
                        className="h-full rounded-[5px] transition-all ui-chart-bar-brand"
                        style={{ width: `${pctPrimary}%` }}
                        title={
                          usePaymentCountBars
                            ? `${count} payments`
                            : `${formatCurrency(barMetric, barAmountCurrencyCode)} · ${count}`
                        }
                      />
                    </div>
                  )}
                </div>
                <span className="min-w-0 shrink truncate text-right text-xs font-medium tabular-nums sm:max-w-[40%]">
                  {hasCompare && rightCompare != null ? (
                    <>
                      <span className="block">{rightCell}</span>
                      <span className="block text-[10px] ui-text-muted">{rightCompare}</span>
                    </>
                  ) : (
                    rightCell
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

"use client";

import {
  buildFinanceSteeringWatchlistQuerySummaryLines,
  formatFinanceSteeringWatchlistQuerySummaryCompact,
  pickWatchlistQuerySummaryCompactLines,
  renderFinanceSteeringWatchlistQuerySummaryLine,
  type FinanceSteeringWatchlistQueryContextLabels,
} from "@/lib/finance/finance-steering-watchlist-query-summary";
import type { FinanceSteeringSingleViewQuery } from "@/lib/finance/finance-steering-single-view-query";
import { useT } from "@/i18n/useT";
import { cn } from "@/lib/utils";

type Props = {
  query: FinanceSteeringSingleViewQuery | null | undefined;
  labels?: FinanceSteeringWatchlistQueryContextLabels;
  variant: "preview" | "compact" | "inline";
  className?: string;
  source?: "overview" | "steering";
};

export function FinanceSteeringWatchlistQuerySummary({
  query,
  labels,
  variant,
  className,
  source = "steering",
}: Props) {
  const t = useT();
  const summaryLines = buildFinanceSteeringWatchlistQuerySummaryLines(query, labels);

  if (variant === "compact") {
    const text = formatFinanceSteeringWatchlistQuerySummaryCompact(query, t, labels);
    return (
      <span className={cn("text-[10px] font-normal text-muted-foreground", className)} title={text}>
        {text}
      </span>
    );
  }

  if (variant === "inline") {
    const compactLines = pickWatchlistQuerySummaryCompactLines(summaryLines, 4);
    const text = compactLines
      .map((line) => renderFinanceSteeringWatchlistQuerySummaryLine(line, t))
      .join(t("finance.steeringA9.watchlistQuerySummary.compactSeparator"));
    return (
      <p className={cn("text-[10px] text-muted-foreground", className)} title={text}>
        {text}
      </p>
    );
  }

  return (
    <div
      className={cn(
        "rounded-[5px] border border-border bg-muted/40 px-3 py-2 text-xs",
        className,
      )}
      data-testid="finance-steering-watchlist-query-preview"
    >
      <p className="font-semibold text-foreground">
        {t("finance.steeringA9.watchlistQuerySummary.previewHeading")}
      </p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">
        {t(
          source === "overview"
            ? "finance.steeringA9.watchlistQuerySummary.previewIntroOverview"
            : "finance.steeringA9.watchlistQuerySummary.previewIntroSteering"
        )}
      </p>
      <ul className="mt-2 space-y-0.5" aria-label={t("finance.steeringA9.watchlistQuerySummary.previewListLabel")}>
        {summaryLines.map((line) => (
          <li key={line.i18nKey} className="text-[11px] text-foreground/90">
            {renderFinanceSteeringWatchlistQuerySummaryLine(line, t)}
          </li>
        ))}
      </ul>
    </div>
  );
}

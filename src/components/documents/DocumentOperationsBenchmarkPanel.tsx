"use client";

import type { ScorecardViewModel, TrendWidgetViewModel } from "@/lib/documents/document-operations-benchmark-view-model";

export type DocumentOperationsBenchmarkPanelLabels = {
  title: string;
  healthIndices: string;
  maturityDomains: string;
  totalScore: string;
  trendComparison: string;
  empty: string;
  badgeLabels: Record<string, string>;
};

type Props = {
  scorecard: ScorecardViewModel | null;
  trendWidget: TrendWidgetViewModel | null;
  labels: DocumentOperationsBenchmarkPanelLabels;
};

export function DocumentOperationsBenchmarkPanel({
  scorecard,
  trendWidget,
  labels,
}: Props) {
  if (!scorecard) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <div className="mt-3 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">{scorecard.totalScore}</span>
          <span className="text-xs text-[var(--shell-text-secondary)]">/ 100</span>
          <span
            className={`px-1.5 py-0.5 rounded text-xs ${
              scorecard.badge === "healthy"
                ? "bg-[var(--status-ok-bg)]"
                : scorecard.badge === "improving"
                  ? "bg-[var(--theme-badge-soft-bg)]"
                  : scorecard.badge === "attention"
                    ? "bg-[var(--status-warn-bg)]"
                    : "bg-[var(--status-bad-bg)]"
            }`}
          >
            {labels.badgeLabels[scorecard.badge] ?? scorecard.badge}
          </span>
        </div>
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.healthIndices}</h4>
          <ul className="mt-1 space-y-1 max-h-32 overflow-y-auto">
            {scorecard.domainScores.map((d) => (
              <li key={d.domain} className="flex items-center justify-between text-xs">
                <span>{d.label}</span>
                <span>{d.score}</span>
              </li>
            ))}
          </ul>
        </div>
        {trendWidget && trendWidget.comparisons.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.trendComparison}</h4>
            <ul className="mt-1 space-y-1">
              {trendWidget.comparisons.map((c) => (
                <li key={c.domain} className="flex items-center gap-2 text-xs">
                  <span>{c.domain}</span>
                  <span className={c.trend === "up" ? "text-[var(--status-ok-fg)]" : c.trend === "down" ? "text-[var(--status-bad-fg)]" : "text-[var(--shell-text-muted)]"}>
                    {c.delta >= 0 ? "+" : ""}{c.delta}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

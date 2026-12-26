"use client";

import type { DocumentResolutionSummary } from "@/lib/documents/document-resolution-types";

export type DocumentResolutionSummaryPanelLabels = {
  title: string;
  empty: string;
  outcomeLabels: Record<string, string>;
  closureLabels: Record<string, string>;
  stats: { recommended: string; outcome: string; remaining: string };
};

type Props = {
  summary: DocumentResolutionSummary | null;
  labels: DocumentResolutionSummaryPanelLabels;
};

export function DocumentResolutionSummaryPanel({ summary, labels }: Props) {
  if (!summary) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className={`text-xs font-semibold ${summary.overallOutcome === "resolved" ? "text-[var(--status-ok-fg)]" : summary.overallOutcome === "escalated" ? "text-destructive" : "text-[var(--status-warn-fg)]"}`}>
          {labels.outcomeLabels[summary.overallOutcome] ?? summary.overallOutcome}
        </span>
      </div>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>{labels.stats.recommended}: {summary.plan.totalRecommended}</span>
        <span>{labels.stats.outcome}: {labels.closureLabels[summary.closure.code] ?? summary.closure.code}</span>
        <span>{labels.stats.remaining}: {summary.closure.remainingIssueCount}</span>
      </div>
    </div>
  );
}

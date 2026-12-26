"use client";

import type { ScorecardWidgetViewModel } from "@/lib/documents/document-operations-visualization-view-model";

export type OperationScorecardWidgetLabels = {
  title: string;
  fallbackTitle: string;
  empty: string;
};

type Props = {
  viewModel: ScorecardWidgetViewModel;
  labels: OperationScorecardWidgetLabels;
};

export function OperationScorecardWidget({ viewModel, labels }: Props) {
  if (viewModel.items.length === 0) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-3">
        <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.title}</h4>
        <p className="text-xs text-muted-foreground mt-1">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)] p-3">
      <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.title}</h4>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {viewModel.items.map((i) => (
          <div
            key={i.dimension}
            className={`rounded p-2 text-xs ${
              i.severity === "critical" ? "bg-[var(--status-bad-bg)]" : i.severity === "warning" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--status-ok-bg)]"
            }`}
          >
            <span className="font-medium">{i.label}</span>
            <span className="ml-1">{i.value}</span>
          </div>
        ))}
      </div>
      <details className="mt-2 text-xs text-[var(--shell-text-muted)]">
        <summary>{labels.fallbackTitle}</summary>
        <ul className="mt-1 space-y-0.5">
          {viewModel.fallbackSummary.items.map((x, idx) => (
            <li key={idx}>{x.label}: {x.value}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

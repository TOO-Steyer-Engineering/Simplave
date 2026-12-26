"use client";

import type { RiskProgressViewModel } from "@/lib/documents/document-operations-visualization-view-model";

export type OperationRiskProgressWidgetLabels = {
  title: string;
  progress: string;
  fallbackTitle: string;
  empty: string;
};

type Props = {
  viewModel: RiskProgressViewModel;
  labels: OperationRiskProgressWidgetLabels;
};

export function OperationRiskProgressWidget({ viewModel, labels }: Props) {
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
      <div className="mt-2 space-y-2">
        {viewModel.items.map((i) => (
          <div key={i.id} className="text-xs">
            <div className="flex justify-between">
              <span className="font-medium">{i.label}</span>
              <span>{i.progressPercent}%</span>
            </div>
            <div className="mt-0.5 h-1.5 rounded-full bg-[var(--shell-muted-bg)] overflow-hidden">
              <div
                className="h-full bg-[var(--status-ok)] rounded-full"
                style={{ width: `${Math.min(100, i.progressPercent)}%` }}
              />
            </div>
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

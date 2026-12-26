"use client";

import type { TrendWidgetViewModel } from "@/lib/documents/document-operations-visualization-view-model";

export type OperationTrendWidgetLabels = {
  title: string;
  fallbackTitle: string;
  empty: string;
};

type Props = {
  viewModel: TrendWidgetViewModel;
  labels: OperationTrendWidgetLabels;
};

export function OperationTrendWidget({ viewModel, labels }: Props) {
  if (viewModel.series.length === 0) {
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
        {viewModel.series.slice(0, 3).map((s) => (
          <div key={s.id} className="text-xs">
            <span className="font-medium">{s.label}</span>
            <div className="mt-0.5 flex gap-1 overflow-x-auto">
              {s.dataPoints.slice(-5).map((p, i) => (
                <span key={i} className="px-1.5 py-0.5 rounded bg-[var(--shell-muted-bg)] text-[var(--shell-text-secondary)] whitespace-nowrap">
                  {p.period}: {p.value}
                </span>
              ))}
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

"use client";

import type { DocumentExceptionSummary } from "@/lib/documents/document-work-queue-types";

export type DocumentExceptionPanelLabels = {
  title: string;
  empty: string;
  totalExceptions: string;
  categoryLabels: Record<string, string>;
  severityLabels: Record<string, string>;
};

type Props = {
  summary: DocumentExceptionSummary;
  labels: DocumentExceptionPanelLabels;
};

export function DocumentExceptionPanel({ summary, labels }: Props) {
  if (summary.totalExceptions === 0) {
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
        <span className="text-xs text-destructive font-semibold">{labels.totalExceptions}: {summary.totalExceptions}</span>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        {Object.entries(summary.byCategory).map(([cat, count]) => (
          <span key={cat} className="px-2 py-0.5 rounded-full bg-destructive/10 text-destructive">
            {labels.categoryLabels[cat] ?? cat}: {count}
          </span>
        ))}
      </div>
    </div>
  );
}

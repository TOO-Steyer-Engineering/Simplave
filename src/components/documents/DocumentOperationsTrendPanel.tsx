"use client";

import type { DocumentOperationsTrendSeries } from "@/lib/documents/document-operations-cockpit-types";

type Props = { trends: DocumentOperationsTrendSeries[]; labels: { title: string; seriesLabels: Record<string, string> } };

export function DocumentOperationsTrendPanel({ trends, labels }: Props) {
  if (trends.length === 0) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-4">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      {trends.map((series) => (
        <div key={series.seriesKey} className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">{labels.seriesLabels[series.seriesKey] ?? series.titleKey}</h4>
          <div className="flex gap-1 items-end h-16">
            {series.buckets.map((b, i) => {
              const maxVal = Math.max(...series.buckets.map((x) => x.value), 1);
              const heightPct = (b.value / maxVal) * 100;
              return (
                <div key={i} className="flex flex-col items-center flex-1 min-w-0">
                  <div className="w-full bg-primary/20 rounded-t" style={{ height: `${heightPct}%`, minHeight: b.value > 0 ? "4px" : "1px" }} />
                  <span className="text-[9px] text-muted-foreground truncate w-full text-center mt-0.5">{b.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

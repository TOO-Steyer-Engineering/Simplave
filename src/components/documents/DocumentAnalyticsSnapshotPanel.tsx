"use client";

import type { AnalyticsSnapshotViewModel } from "@/lib/documents/document-analytics-view-model";

export type DocumentAnalyticsSnapshotPanelLabels = {
  title: string;
  empty: string;
  period: string;
  generatedAt: string;
  metricLabels: Record<string, string>;
  delta: string;
  bottlenecks: string;
  severityLabels: Record<string, string>;
};

type Props = {
  snapshots: AnalyticsSnapshotViewModel[];
  labels: DocumentAnalyticsSnapshotPanelLabels;
};

export function DocumentAnalyticsSnapshotPanel({ snapshots, labels }: Props) {
  if (snapshots.length === 0) {
    return (
      <section className="rounded-lg border bg-card p-4">
        <h3 className="text-sm font-semibold mb-2">{labels.title}</h3>
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      </section>
    );
  }

  const latest = snapshots[0];

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <p className="text-xs text-muted-foreground">{labels.period}: {latest.periodStart.substring(0, 10)} – {latest.periodEnd.substring(0, 10)}</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
        {Object.entries(latest.metrics).map(([key, value]) => (
          <div key={key} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs">
            <div className="text-muted-foreground">{labels.metricLabels[key] ?? key}</div>
            <div className="text-lg font-semibold">{value}</div>
            {latest.deltas?.[key] && (
              <div className={`text-[10px] ${latest.deltas[key].delta >= 0 ? "text-[var(--status-bad-fg)]" : "text-[var(--status-ok-fg)]"}`}>
                {latest.deltas[key].delta >= 0 ? "+" : ""}{latest.deltas[key].delta} ({latest.deltas[key].deltaPercent}%)
              </div>
            )}
          </div>
        ))}
      </div>

      {latest.bottlenecks.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold mb-1">{labels.bottlenecks}</h4>
          <ul className="space-y-1">
            {latest.bottlenecks.map((b, i) => (
              <li key={i} className="flex items-center gap-2 text-xs">
                <span className={`rounded px-1 py-0.5 text-[10px] font-medium ${
                  b.severity === "critical" ? "ui-status ui-status--bad" :
                  b.severity === "high" ? "ui-status ui-status--warn" :
                  "bg-muted text-muted-foreground"
                }`}>{labels.severityLabels[b.severity] ?? b.severity}</span>
                <span>{labels.metricLabels[b.metric] ?? b.metric}: {b.value}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

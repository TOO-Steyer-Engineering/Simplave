"use client";

import type { DocumentWorkQueueStats, DocumentExceptionSummary } from "@/lib/documents/document-work-queue-types";

export type DocumentInboxSummaryPanelLabels = {
  title: string;
  totalItems: string;
  totalOpen: string;
  totalResolved: string;
  byPriority: string;
  exceptions: string;
  priorityLabels: Record<string, string>;
  severityLabels: Record<string, string>;
};

type Props = {
  stats: DocumentWorkQueueStats;
  exceptions: DocumentExceptionSummary;
  labels: DocumentInboxSummaryPanelLabels;
};

export function DocumentInboxSummaryPanel({ stats, exceptions, labels }: Props) {
  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <div className="grid grid-cols-3 gap-4 text-sm">
        <div><span className="text-muted-foreground">{labels.totalItems}:</span> {stats.totalItems}</div>
        <div><span className="text-muted-foreground">{labels.totalOpen}:</span> <span className="font-semibold">{stats.totalOpen}</span></div>
        <div><span className="text-muted-foreground">{labels.totalResolved}:</span> {stats.totalResolved}</div>
      </div>
      <div className="flex gap-3 text-xs">
        {Object.entries(stats.byPriority).map(([p, count]) => (
          <span key={p} className={p === "critical" ? "text-destructive font-semibold" : p === "high" ? "text-destructive" : "text-muted-foreground"}>
            {labels.priorityLabels[p] ?? p}: {count}
          </span>
        ))}
      </div>
      {exceptions.totalExceptions > 0 && (
        <div className="text-xs text-destructive">{labels.exceptions}: {exceptions.totalExceptions}</div>
      )}
    </div>
  );
}

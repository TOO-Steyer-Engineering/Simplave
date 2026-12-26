"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { OperationalHistoryViewModel } from "@/lib/documents/document-operational-state-view-model";

export type DocumentOperationalHistoryPanelLabels = {
  title: string;
  empty: string;
  actionLabels: Record<string, string>;
};

type Props = {
  history: OperationalHistoryViewModel;
  labels: DocumentOperationalHistoryPanelLabels;
};

export function DocumentOperationalHistoryPanel({ history, labels }: Props) {
  const fmt = useRegionalFormatters();
  if (history.totalEvents === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <div className="space-y-1">
        {history.events.map((e, i) => (
          <div key={i} className="flex items-start gap-2 text-xs">
            <span className="text-muted-foreground whitespace-nowrap">{fmt.dateTime(e.createdAt)}</span>
            <span className="font-medium">{labels.actionLabels[e.actionCode] ?? e.actionCode}</span>
            {e.actorLabel && <span className="text-muted-foreground">– {e.actorLabel}</span>}
            {e.comment && (
              <span className="text-muted-foreground italic">
                {'"'}
                {e.comment}
                {'"'}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

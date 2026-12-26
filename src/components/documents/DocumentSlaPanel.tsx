"use client";

import type { SlaViewModel } from "@/lib/documents/document-sla-view-model";

export type DocumentSlaPanelLabels = {
  title: string;
  noSla: string;
  remaining: string;
  timer: string;
  targets: string;
  breachLabels: Record<string, string>;
  dueBucketLabels: Record<string, string>;
};

type Props = { sla: SlaViewModel | null; labels: DocumentSlaPanelLabels };

export function DocumentSlaPanel({ sla, labels }: Props) {
  if (!sla || sla.breachState === "not_applicable") {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.noSla}</p>
      </div>
    );
  }

  const isBreached = sla.breachState === "breached" || sla.breachState === "severely_breached";

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className={`text-xs font-semibold ${isBreached ? "text-destructive" : sla.breachState === "completed" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-warn-fg)]"}`}>
          {labels.breachLabels[sla.breachState] ?? sla.breachState}
        </span>
      </div>
      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>{labels.remaining}: {sla.remainingLabel}</span>
        <span>{labels.timer}: {sla.timerState}</span>
        <span>{labels.targets}: {sla.targetCount}</span>
      </div>
    </div>
  );
}

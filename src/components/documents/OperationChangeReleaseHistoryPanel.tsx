"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { RolloutTimelineViewModel } from "@/lib/documents/document-operations-change-view-model";

export type OperationChangeReleaseHistoryPanelLabels = {
  title: string;
  eventType: string;
  actor: string;
  date: string;
  empty: string;
  eventTypeLabels: Record<string, string>;
};

type Props = {
  timeline: RolloutTimelineViewModel;
  labels: OperationChangeReleaseHistoryPanelLabels;
};

export function OperationChangeReleaseHistoryPanel({ timeline, labels }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {timeline.events.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {timeline.events.map((e, i) => (
            <li
              key={`${e.eventType}-${e.createdAt}-${i}`}
              className="flex items-center gap-2 rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <span className="font-medium">
                {labels.eventTypeLabels[e.eventType] ?? e.eventType}
              </span>
              {e.actorLabel && (
                <span className="text-[var(--shell-text-secondary)]">· {e.actorLabel}</span>
              )}
              <span className="text-[var(--shell-text-muted)] ml-auto">
                {fmt.date(e.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

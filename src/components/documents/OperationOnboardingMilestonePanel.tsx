"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { MilestoneTimelineViewModel } from "@/lib/documents/document-operations-adoption-view-model";

export type OperationOnboardingMilestonePanelLabels = {
  title: string;
  milestoneCode: string;
  status: string;
  completedAt: string;
  empty: string;
  statusLabels: Record<string, string>;
};

type Props = {
  timeline: MilestoneTimelineViewModel;
  labels: OperationOnboardingMilestonePanelLabels;
};

export function OperationOnboardingMilestonePanel({ timeline, labels }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {timeline.milestones.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {timeline.milestones.map((m) => (
            <li
              key={m.code}
              className="flex items-center justify-between rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <span className="font-medium">{m.code}</span>
              <span
                className={`px-1.5 py-0.5 rounded ${
                  m.status === "completed" ? "bg-[var(--status-ok-bg)]" : m.status === "blocked" ? "bg-[var(--status-bad-bg)]" : "bg-[var(--color-neutral-100)]"
                }`}
              >
                {labels.statusLabels[m.status] ?? m.status}
              </span>
              {m.completedAt && (
                <span className="text-[var(--shell-text-muted)]">{fmt.date(m.completedAt)}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

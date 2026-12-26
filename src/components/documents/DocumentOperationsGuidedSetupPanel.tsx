"use client";

import type { SetupCardViewModel } from "@/lib/documents/document-operations-setup-view-model";

export type DocumentOperationsGuidedSetupPanelLabels = {
  title: string;
  progress: string;
  blockers: string;
  nextActions: string;
  empty: string;
  badgeLabels: Record<string, string>;
};

type Props = {
  setupCard: SetupCardViewModel;
  labels: DocumentOperationsGuidedSetupPanelLabels;
};

export function DocumentOperationsGuidedSetupPanel({ setupCard, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--shell-text-secondary)]">{labels.progress}</span>
          <span className="text-sm font-medium">
            {setupCard.completedCount} / {setupCard.totalCount}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-xs ${
              setupCard.badge === "ready" ? "bg-[var(--status-ok-bg)]" : setupCard.badge === "in_progress" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--color-neutral-100)]"
            }`}
          >
            {labels.badgeLabels[setupCard.badge] ?? setupCard.badge}
          </span>
        </div>
        {setupCard.blockers.length > 0 && (
          <div>
            <span className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.blockers}</span>
            <ul className="mt-0.5 text-xs text-[var(--status-warn-fg)]">
              {setupCard.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

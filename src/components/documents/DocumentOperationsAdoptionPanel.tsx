"use client";

import type { AdoptionBlockerDto } from "@/lib/documents/document-operations-adoption-types";

export type DocumentOperationsAdoptionPanelLabels = {
  title: string;
  onboardingProgress: string;
  adoptionCheckpoints: string;
  blockers: string;
  recommendedNextSteps: string;
  empty: string;
};

type Props = {
  progressWidget: {
    progressPercent: number;
    completedCount: number;
    totalCount: number;
    blockedCount: number;
    nextSteps: string[];
    blockers: AdoptionBlockerDto[];
    badge: string;
  } | null;
  labels: DocumentOperationsAdoptionPanelLabels;
};

export function DocumentOperationsAdoptionPanel({ progressWidget, labels }: Props) {
  if (!progressWidget) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <div className="mt-3 space-y-3">
        <div className="flex items-center gap-2">
          <span className="text-lg font-bold">{progressWidget.progressPercent}%</span>
          <span className="text-xs text-[var(--shell-text-secondary)]">
            {progressWidget.completedCount}/{progressWidget.totalCount}
          </span>
        </div>
        {progressWidget.blockers.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.blockers}</h4>
            <ul className="mt-1 space-y-0.5">
              {progressWidget.blockers.map((b, i) => (
                <li key={i} className="text-xs text-[var(--status-warn-fg)]">
                  {b.message}
                </li>
              ))}
            </ul>
          </div>
        )}
        {progressWidget.nextSteps.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.recommendedNextSteps}</h4>
            <ul className="mt-1 space-y-0.5">
              {progressWidget.nextSteps.map((s, i) => (
                <li key={i} className="text-xs text-[var(--shell-text-secondary)]">
                  {s}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

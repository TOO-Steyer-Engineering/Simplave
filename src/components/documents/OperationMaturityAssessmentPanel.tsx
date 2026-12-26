"use client";

import type { MaturityCardViewModel } from "@/lib/documents/document-operations-benchmark-view-model";

export type OperationMaturityAssessmentPanelLabels = {
  title: string;
  domain: string;
  score: string;
  empty: string;
};

type Props = {
  maturityCards: MaturityCardViewModel[];
  labels: OperationMaturityAssessmentPanelLabels;
};

export function OperationMaturityAssessmentPanel({
  maturityCards,
  labels,
}: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {maturityCards.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2 max-h-48 overflow-y-auto">
          {maturityCards.map((c) => (
            <li
              key={c.domain}
              className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{c.label}</span>
                <span>{c.score}/100</span>
              </div>
              <p className="text-[var(--shell-text-muted)] mt-0.5">{c.driverSummary}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

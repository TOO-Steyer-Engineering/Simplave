"use client";

import type { RemediationProgressCardViewModel } from "@/lib/documents/document-operations-risk-view-model";

export type OperationalRemediationProgramPanelLabels = {
  title: string;
  progress: string;
  dueState: string;
  empty: string;
};

type Props = {
  programs: RemediationProgressCardViewModel[];
  labels: OperationalRemediationProgramPanelLabels;
};

export function OperationalRemediationProgramPanel({ programs, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      {programs.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {programs.map((p) => (
            <li key={p.programId} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 bg-white text-xs">
              <div className="font-medium">{p.title}</div>
              <div className="text-muted-foreground mt-0.5">
                {labels.progress}: {p.doneCount}/{p.itemCount} ({p.progressPercent}%)
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

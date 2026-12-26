"use client";

import type { ConflictPanelViewModel } from "@/lib/documents/document-operations-rules-console-view-model";

export type RuleIntegrityFindingsPanelLabels = {
  title: string;
  empty: string;
  conflictClass: string;
  message: string;
  remediation: string;
  conflictLabels: Record<string, string>;
};

type Props = {
  findings: ConflictPanelViewModel;
  labels: RuleIntegrityFindingsPanelLabels;
};

export function RuleIntegrityFindingsPanel({ findings, labels }: Props) {
  if (findings.findings.length === 0) {
    return (
      <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
        <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--status-warn-fg)]">{labels.title}</h3>
      <ul className="space-y-2 mt-2">
        {findings.findings.map((f, i) => (
          <li key={i} className="rounded-lg border border-[var(--status-warn-border)] p-2 bg-white text-xs">
            <div className="font-medium">{labels.conflictLabels[f.conflictClass] ?? f.conflictClass}</div>
            <div className="text-muted-foreground mt-0.5">{f.message}</div>
            {f.remediationHint && (
              <div className="text-[var(--status-warn-fg)] mt-0.5 italic">{labels.remediation}: {f.remediationHint}</div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

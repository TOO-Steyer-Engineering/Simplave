"use client";

import type { PredictiveSignalCardViewModel } from "@/lib/documents/document-operations-predictive-view-model";

export type DocumentOperationsPredictivePanelLabels = {
  title: string;
  empty: string;
  signalLabels: Record<string, string>;
  riskLabels: Record<string, string>;
};

type Props = {
  signals: PredictiveSignalCardViewModel[];
  labels: DocumentOperationsPredictivePanelLabels;
};

export function DocumentOperationsPredictivePanel({ signals, labels }: Props) {
  const elevated = signals.filter((s) => s.riskLevel === "high" || s.riskLevel === "critical");
  return (
    <section className="rounded-lg border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--theme-ink)]">{labels.title}</h3>
      {signals.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 mt-2">
          {signals.map((s) => (
            <li key={s.signalType} className={`rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs ${s.riskLevel === "critical" ? "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]" : s.riskLevel === "high" ? "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]" : "border-[var(--shell-border-subtle)] bg-white"}`}>
              <span className="font-medium">{labels.signalLabels[s.signalType] ?? s.signalType}</span>
              <span className="ml-2 text-muted-foreground">{labels.riskLabels[s.riskLevel] ?? s.riskLevel}</span>
              {s.factorCount > 0 && <span className="ml-1 text-[10px]">({s.factorCount} factors)</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

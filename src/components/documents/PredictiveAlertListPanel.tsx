"use client";

import type { PredictiveAlertRowViewModel } from "@/lib/documents/document-operations-predictive-view-model";

export type PredictiveAlertListPanelLabels = {
  title: string;
  empty: string;
  riskLabels: Record<string, string>;
};

type Props = {
  alerts: PredictiveAlertRowViewModel[];
  labels: PredictiveAlertListPanelLabels;
};

export function PredictiveAlertListPanel({ alerts, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] p-4">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      {alerts.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 mt-2">
          {alerts.map((a) => (
            <li key={a.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-2 text-xs">
              <span className="font-medium">{a.signalType}</span>
              <span className={`ml-2 px-1 rounded ${a.riskLevel === "critical" ? "bg-[var(--status-bad-bg)]" : a.riskLevel === "high" ? "bg-[var(--status-warn-bg)]" : "bg-[var(--color-neutral-100)]"}`}>
                {labels.riskLabels[a.riskLevel] ?? a.riskLevel}
              </span>
              <p className="text-muted-foreground mt-0.5">{a.triggerReason}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

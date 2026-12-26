"use client";

import type { HeatSummaryViewModel } from "@/lib/documents/document-operations-executive-view-model";

export type DocumentOperationsExecutivePanelLabels = {
  title: string;
  empty: string;
  portfolioHealth: string;
  riskDrivers: string;
  severityLabels: Record<string, string>;
};

type Props = {
  healthSlices: HeatSummaryViewModel[];
  riskDrivers: string[];
  labels: DocumentOperationsExecutivePanelLabels;
};

export function DocumentOperationsExecutivePanel({ healthSlices, riskDrivers, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{labels.title}</h3>
      <div className="mt-3 space-y-3">
        <div>
          <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.portfolioHealth}</h4>
          {healthSlices.length === 0 ? (
            <p className="text-xs text-muted-foreground mt-1">{labels.empty}</p>
          ) : (
            <ul className="space-y-1 mt-1">
              {healthSlices.map((s, i) => (
                <li key={i} className="flex items-center gap-2 text-xs">
                  <span className={`w-2 h-2 rounded-full ${s.severity === "critical" ? "bg-[var(--status-bad)]" : s.severity === "warning" ? "bg-[var(--status-warn)]" : "bg-[var(--status-ok)]"}`} />
                  {s.dimension}: {s.value}
                </li>
              ))}
            </ul>
          )}
        </div>
        {riskDrivers.length > 0 && (
          <div>
            <h4 className="text-xs font-medium text-[var(--shell-text-secondary)]">{labels.riskDrivers}</h4>
            <ul className="space-y-1 mt-1 text-xs text-muted-foreground">
              {riskDrivers.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

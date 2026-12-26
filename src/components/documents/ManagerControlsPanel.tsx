"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { ManagerControlSummaryViewModel } from "@/lib/documents/document-operations-scenarios-view-model";

export type ManagerControlsPanelLabels = {
  title: string;
  empty: string;
  simulationOnly: string;
  controlCode: string;
  scope: string;
  value: string;
  updatedAt: string;
};

type Props = {
  controls: ManagerControlSummaryViewModel[];
  labels: ManagerControlsPanelLabels;
};

export function ManagerControlsPanel({ controls, labels }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border border-[var(--theme-card-accent-border)] ui-surface-brand-tint p-4">
      <h3 className="text-sm font-semibold text-company-primary">{labels.title}</h3>
      <p className="text-xs text-company-primary mt-0.5 italic">{labels.simulationOnly}</p>

      {controls.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 mt-2">
          {controls.map((c, i) => (
            <li key={i} className="rounded-lg border border-[var(--theme-card-accent-border)] p-2 bg-white text-xs">
              <div className="font-medium">{c.controlCode}</div>
              <div className="text-muted-foreground mt-0.5">
                {labels.scope}: {c.controlScope} · {labels.value}: {c.valueSummary}
              </div>
              <div className="text-muted-foreground mt-0.5">{labels.updatedAt}: {fmt.dateTime(c.updatedAt)}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

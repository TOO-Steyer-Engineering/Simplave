"use client";

import type { ScenarioVsLiveComparisonViewModel } from "@/lib/documents/document-operations-executive-view-model";

export type ExecutivePortfolioComparisonPanelLabels = {
  title: string;
  empty: string;
  live: string;
  scenario: string;
  delta: string;
  simulationOnly: string;
};

type Props = {
  comparisonRows: ScenarioVsLiveComparisonViewModel[];
  narrative: string[];
  labels: ExecutivePortfolioComparisonPanelLabels;
};

export function ExecutivePortfolioComparisonPanel({ comparisonRows, narrative, labels }: Props) {
  return (
    <section className="rounded-lg border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--theme-ink)]">{labels.title}</h3>
      <p className="text-xs text-[var(--theme-ink)] mt-0.5 italic">{labels.simulationOnly}</p>
      {comparisonRows.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3">
          <div className="rounded-lg border border-[var(--theme-brand-callout-border)] overflow-hidden">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[var(--theme-tint)]">
                  <th className="text-left p-2">{labels.live}</th>
                  <th className="text-left p-2">{labels.scenario}</th>
                  <th className="text-left p-2">{labels.delta}</th>
                </tr>
              </thead>
              <tbody>
                {comparisonRows.map((r, i) => (
                  <tr key={i} className="border-t border-[var(--theme-brand-callout-border)]">
                    <td className="p-2">{r.live}</td>
                    <td className="p-2">{r.scenario}</td>
                    <td className="p-2">{r.deltaLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {narrative.length > 0 && (
            <ul className="mt-2 text-xs text-muted-foreground space-y-0.5">
              {narrative.map((n, i) => (
                <li key={i}>{n}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

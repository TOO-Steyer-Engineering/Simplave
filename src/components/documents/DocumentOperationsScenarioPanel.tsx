"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { ScenarioCardViewModel, ScenarioComparisonRowViewModel } from "@/lib/documents/document-operations-scenarios-view-model";

export type DocumentOperationsScenarioPanelLabels = {
  title: string;
  empty: string;
  baseline: string;
  proposed: string;
  forecast: string;
  simulationOnly: string;
  topRisks: string;
  comparison: string;
  deltaImproved: string;
  deltaWorsened: string;
  deltaNeutral: string;
};

type Props = {
  scenarioCards: ScenarioCardViewModel[];
  comparisonRows: ScenarioComparisonRowViewModel[];
  labels: DocumentOperationsScenarioPanelLabels;
};

export function DocumentOperationsScenarioPanel({ scenarioCards, comparisonRows, labels }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)]/30 p-4">
      <h3 className="text-sm font-semibold text-[var(--theme-ink)]">{labels.title}</h3>
      <p className="text-xs text-[var(--theme-ink)] mt-0.5 italic">{labels.simulationOnly}</p>

      {scenarioCards.length === 0 && comparisonRows.length === 0 ? (
        <p className="text-xs text-muted-foreground mt-2">{labels.empty}</p>
      ) : (
        <div className="mt-3 space-y-3">
          {scenarioCards.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[var(--theme-ink)] mb-1">{labels.forecast}</h4>
              <ul className="space-y-1">
                {scenarioCards.map((c) => (
                  <li key={c.id} className="rounded-lg border border-[var(--theme-brand-callout-border)] p-2 bg-white text-xs">
                    <span className="font-medium">{c.name}</span>
                    <span className="ml-2 text-muted-foreground">({c.scenarioType})</span>
                    <div className="text-muted-foreground mt-0.5">
                      {c.runCount} {labels.comparison} · {c.lastRunAt ? fmt.dateTime(c.lastRunAt) : "—"}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {comparisonRows.length > 0 && (
            <div>
              <h4 className="text-xs font-medium text-[var(--theme-ink)] mb-1">{labels.comparison}</h4>
              <div className="rounded-lg border border-[var(--theme-brand-callout-border)] overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[var(--theme-tint)]">
                      <th className="text-left p-2">{labels.baseline}</th>
                      <th className="text-left p-2">{labels.proposed}</th>
                      <th className="text-left p-2">Δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparisonRows.map((r, i) => (
                      <tr key={i} className="border-t border-[var(--theme-brand-callout-border)]">
                        <td className="p-2">{r.baseline}</td>
                        <td className="p-2">{r.proposed}</td>
                        <td className="p-2">
                          <span
                            className={
                              r.deltaBadge === "improved"
                                ? "text-[var(--status-ok-fg)]"
                                : r.deltaBadge === "worsened"
                                  ? "text-[var(--status-bad-fg)]"
                                  : "text-[var(--shell-text-secondary)]"
                            }
                          >
                            {r.delta >= 0 ? "+" : ""}{r.deltaPercent.toFixed(1)}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

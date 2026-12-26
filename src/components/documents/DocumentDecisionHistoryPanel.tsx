"use client";

import type { DocumentDecisionHistoryEntry } from "@/lib/documents/document-timeline-types";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";

export type DocumentDecisionHistoryPanelLabels = {
  title: string;
  empty: string;
  columns: { time: string; domain: string; rule: string; decision: string; outcome: string };
  outcomeLabels: Record<string, string>;
};

type DocumentDecisionHistoryPanelProps = {
  entries: DocumentDecisionHistoryEntry[];
  labels: DocumentDecisionHistoryPanelLabels;
};

export function DocumentDecisionHistoryPanel({ entries, labels }: DocumentDecisionHistoryPanelProps) {
  const fmt = useRegionalFormatters();
  if (entries.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <div className="max-h-48 overflow-y-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground text-xs">
              <th className="pb-1 pr-2">{labels.columns.time}</th>
              <th className="pb-1 pr-2">{labels.columns.domain}</th>
              <th className="pb-1 pr-2">{labels.columns.rule}</th>
              <th className="pb-1 pr-2">{labels.columns.decision}</th>
              <th className="pb-1">{labels.columns.outcome}</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className="border-b last:border-0">
                <td className="py-1 pr-2 text-xs text-muted-foreground whitespace-nowrap">
                  {fmt.time(entry.occurredAt)}
                </td>
                <td className="py-1 pr-2 text-xs font-mono">{entry.domain}</td>
                <td className="py-1 pr-2 text-xs font-mono">{entry.ruleCode}</td>
                <td className="py-1 pr-2 text-xs font-mono">{entry.decisionCode}</td>
                <td className="py-1 text-xs">
                  <span className={
                    entry.outcome === "fail" || entry.outcome === "blocked" ? "text-destructive"
                      : entry.outcome === "pass" || entry.outcome === "executed" ? "text-[var(--status-ok-fg)]"
                        : "text-muted-foreground"
                  }>
                    {labels.outcomeLabels[entry.outcome] ?? entry.outcome}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

"use client";

import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { DocumentProvenanceSummary } from "@/lib/documents/document-timeline-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentProvenancePanelLabels = {
  title: string;
  empty: string;
  lastEvaluated: string;
  columns: { fact: string; value: string; source: string };
  sourceLabels: Record<string, string>;
};

type DocumentProvenancePanelProps = {
  summary: DocumentProvenanceSummary | null;
  labels: DocumentProvenancePanelLabels;
};

export function DocumentProvenancePanel({ summary, labels }: DocumentProvenancePanelProps) {
  const t = useT();
  const fmt = useRegionalFormatters();
  if (!summary || summary.facts.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 space-y-2">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        {summary.lastEvaluatedAt && (
          <span className="text-xs text-muted-foreground">
            {labels.lastEvaluated}: {fmt.dateTime(summary.lastEvaluatedAt)}
          </span>
        )}
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th className="pb-1 pr-2">{labels.columns.fact}</th>
            <th className="pb-1 pr-2">{labels.columns.value}</th>
            <th className="pb-1">{labels.columns.source}</th>
          </tr>
        </thead>
        <tbody>
          {summary.facts.map((fact) => (
            <tr key={fact.key} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs">{resolveDocumentI18nKey(t, fact.labelKey)}</td>
              <td className="py-1 pr-2 text-xs font-medium">{fact.value}</td>
              <td className="py-1 text-xs text-muted-foreground">
                {labels.sourceLabels[fact.source] ?? fact.source}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

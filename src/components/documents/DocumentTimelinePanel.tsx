"use client";

import { useState } from "react";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { DocumentTimelineEvent, DocumentTimelineSummary } from "@/lib/documents/document-timeline-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentTimelinePanelLabels = {
  title: string;
  empty: string;
  filterAll: string;
  columns: { time: string; kind: string; source: string; severity: string; title: string; outcome: string };
  severityLabels: Record<string, string>;
  outcomeLabels: Record<string, string>;
  sourceLabels: Record<string, string>;
  stats: { total: string };
};

type DocumentTimelinePanelProps = {
  events: DocumentTimelineEvent[];
  summary: DocumentTimelineSummary;
  labels: DocumentTimelinePanelLabels;
};

const SOURCE_FILTERS = [
  "audit_trace",
  "compliance_matrix",
  "attachment_policy",
  "chain_enforcement",
  "consequence_engine",
] as const;

export function DocumentTimelinePanel({ events, summary, labels }: DocumentTimelinePanelProps) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const [activeFilter, setActiveFilter] = useState<string | null>(null);

  const filtered = activeFilter
    ? events.filter((e) => e.source === activeFilter)
    : events;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className="text-xs text-muted-foreground">{labels.stats.total}: {summary.totalEvents}</span>
      </div>

      <div className="flex gap-1 flex-wrap">
        <button
          onClick={() => setActiveFilter(null)}
          className={`px-2 py-0.5 rounded text-xs ${!activeFilter ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent"}`}
        >
          {labels.filterAll}
        </button>
        {SOURCE_FILTERS.map((src) => (
          <button
            key={src}
            onClick={() => setActiveFilter(src)}
            className={`px-2 py-0.5 rounded text-xs ${activeFilter === src ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-accent"}`}
          >
            {labels.sourceLabels[src] ?? src}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="text-sm text-muted-foreground">{labels.empty}</p>
      ) : (
        <div className="max-h-64 overflow-y-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground text-xs">
                <th className="pb-1 pr-2">{labels.columns.time}</th>
                <th className="pb-1 pr-2">{labels.columns.source}</th>
                <th className="pb-1 pr-2">{labels.columns.severity}</th>
                <th className="pb-1 pr-2">{labels.columns.title}</th>
                <th className="pb-1">{labels.columns.outcome}</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((event) => (
                <tr key={event.id} className="border-b last:border-0">
                  <td className="py-1 pr-2 text-xs text-muted-foreground whitespace-nowrap">
                    {fmt.time(event.occurredAt)}
                  </td>
                  <td className="py-1 pr-2 text-xs">{labels.sourceLabels[event.source] ?? event.source}</td>
                  <td className="py-1 pr-2">
                    <span className={
                      event.severity === "error" ? "text-destructive text-xs"
                        : event.severity === "warning" ? "text-[var(--status-warn-fg)] text-xs"
                          : event.severity === "success" ? "text-[var(--status-ok-fg)] text-xs"
                            : "text-muted-foreground text-xs"
                    }>
                      {labels.severityLabels[event.severity] ?? event.severity}
                    </span>
                  </td>
                  <td className="py-1 pr-2 text-xs">{resolveDocumentI18nKey(t, event.titleKey)}</td>
                  <td className="py-1 text-xs">
                    {event.outcome ? (labels.outcomeLabels[event.outcome] ?? event.outcome) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

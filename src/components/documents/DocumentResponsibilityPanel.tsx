"use client";

import type { AssignmentSummaryViewModel } from "@/lib/documents/document-assignment-view-model";

export type DocumentResponsibilityPanelLabels = {
  title: string;
  empty: string;
  columns: { role: string; actor: string; urgency: string; status: string };
  kindLabels: Record<string, string>;
  urgencyLabels: Record<string, string>;
  statusLabels: Record<string, string>;
};

type Props = {
  summary: AssignmentSummaryViewModel | null;
  labels: DocumentResponsibilityPanelLabels;
};

export function DocumentResponsibilityPanel({ summary, labels }: Props) {
  if (!summary || summary.responsibilities.length === 0) {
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
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th className="pb-1 pr-2">{labels.columns.role}</th>
            <th className="pb-1 pr-2">{labels.columns.actor}</th>
            <th className="pb-1 pr-2">{labels.columns.urgency}</th>
            <th className="pb-1">{labels.columns.status}</th>
          </tr>
        </thead>
        <tbody>
          {summary.responsibilities.map((r, i) => (
            <tr key={i} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs">{labels.kindLabels[r.kind] ?? r.kind}</td>
              <td className="py-1 pr-2 text-xs">{r.actorLabel}</td>
              <td className="py-1 pr-2 text-xs">
                <span className={r.urgency === "critical" ? "text-destructive font-semibold" : r.urgency === "high" ? "text-destructive" : "text-muted-foreground"}>
                  {labels.urgencyLabels[r.urgency] ?? r.urgency}
                </span>
              </td>
              <td className="py-1 text-xs">{labels.statusLabels[r.status] ?? r.status}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

"use client";

import type { DocumentOperationsWorkloadSummary } from "@/lib/documents/document-operations-cockpit-types";

type Props = { workload: DocumentOperationsWorkloadSummary[]; labels: { title: string; dimensionLabels: Record<string, string>; columns: { label: string; count: string; highSeverity: string } } };

export function DocumentOperationsWorkloadPanel({ workload, labels }: Props) {
  if (workload.length === 0) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-4">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      {workload.map((w) => (
        <div key={w.dimension} className="space-y-2">
          <h4 className="text-xs font-medium text-muted-foreground">{labels.dimensionLabels[w.dimension] ?? w.dimension}</h4>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="pb-1 pr-2">{labels.columns.label}</th>
                <th className="pb-1 pr-2">{labels.columns.count}</th>
                <th className="pb-1">{labels.columns.highSeverity}</th>
              </tr>
            </thead>
            <tbody>
              {w.entries.map((e, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="py-1 pr-2">{e.label}</td>
                  <td className="py-1 pr-2">{e.count}</td>
                  <td className="py-1">{e.highSeverityCount > 0 ? <span className="text-destructive font-semibold">{e.highSeverityCount}</span> : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

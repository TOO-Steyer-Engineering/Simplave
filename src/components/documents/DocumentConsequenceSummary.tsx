"use client";

import type { DocumentConsequenceSummary as ConsequenceSummaryType } from "@/lib/documents/document-chain-enforcement-types";

export type DocumentConsequenceSummaryLabels = {
  title: string;
  noConsequences: string;
  columns: { kind: string; target: string; status: string; error: string };
  statusLabels: Record<string, string>;
  stats: { planned: string; executed: string; failed: string; skipped: string };
};

type DocumentConsequenceSummaryProps = {
  summary: ConsequenceSummaryType | null;
  labels: DocumentConsequenceSummaryLabels;
};

export function DocumentConsequenceSummaryPanel({
  summary,
  labels,
}: DocumentConsequenceSummaryProps) {
  if (!summary) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>

      <div className="flex gap-4 text-xs text-muted-foreground">
        <span>{labels.stats.planned}: {summary.totalPlanned}</span>
        <span>{labels.stats.executed}: {summary.totalExecuted}</span>
        <span>{labels.stats.failed}: {summary.totalFailed}</span>
        <span>{labels.stats.skipped}: {summary.totalSkipped}</span>
      </div>

      {summary.consequences.length === 0 ? (
        <p className="text-sm text-muted-foreground">{labels.noConsequences}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="pb-1 pr-2">{labels.columns.kind}</th>
              <th className="pb-1 pr-2">{labels.columns.target}</th>
              <th className="pb-1 pr-2">{labels.columns.status}</th>
              <th className="pb-1">{labels.columns.error}</th>
            </tr>
          </thead>
          <tbody>
            {summary.consequences.map((c, idx) => (
              <tr key={idx} className="border-b last:border-0">
                <td className="py-1 pr-2 text-xs">{c.kind}</td>
                <td className="py-1 pr-2 text-xs">
                  {c.targetDocumentType
                    ? `${c.targetDocumentType} (${c.targetDocumentId ?? "–"})`
                    : "–"}
                </td>
                <td className="py-1 pr-2">
                  <span
                    className={
                      c.status === "failed"
                        ? "text-destructive"
                        : c.status === "executed"
                          ? "text-[var(--status-ok-fg)]"
                          : "text-muted-foreground"
                    }
                  >
                    {labels.statusLabels[c.status] ?? c.status}
                  </span>
                </td>
                <td className="py-1 text-xs">
                  {c.errorCode ? `${c.errorCode}` : "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

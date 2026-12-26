"use client";

import type { BulkExecutionResultsViewModel } from "@/lib/documents/document-bulk-operation-view-model";

export type DocumentBulkOperationResultsPanelLabels = {
  title: string;
  totalItems: string;
  success: string;
  skipped: string;
  rejected: string;
  failed: string;
  status: string;
  resultCodes: Record<string, string>;
};

type Props = {
  results: BulkExecutionResultsViewModel | null;
  labels: DocumentBulkOperationResultsPanelLabels;
};

export function DocumentBulkOperationResultsPanel({ results, labels }: Props) {
  if (!results) return null;

  const statusColors: Record<string, string> = {
    completed: "ui-status ui-status--ok",
    partial_failure: "ui-status ui-status--warn",
  };

  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        <span className={`text-[10px] rounded px-1.5 py-0.5 font-medium ${statusColors[results.status] ?? "bg-muted text-muted-foreground"}`}>
          {results.status}
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div><span className="text-muted-foreground">{labels.success}:</span> {results.successCount}</div>
        <div><span className="text-muted-foreground">{labels.skipped}:</span> {results.skippedCount}</div>
        <div><span className="text-muted-foreground">{labels.rejected}:</span> {results.rejectedCount}</div>
        <div><span className="text-muted-foreground">{labels.failed}:</span> {results.failedCount}</div>
      </div>

      {(results.rejectedCount > 0 || results.failedCount > 0) && (
        <ul className="space-y-1 max-h-32 overflow-y-auto">
          {results.items.filter((i) => i.resultCode !== "success").map((i, idx) => (
            <li key={idx} className="rounded-lg border border-[var(--shell-border-subtle)] p-1.5 text-xs flex items-center justify-between">
              <span>{i.documentType}/{i.documentId}</span>
              <span className="text-muted-foreground">{labels.resultCodes[i.resultCode] ?? i.resultCode}{i.error ? `: ${i.error}` : ""}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";

import type { DocumentPlatformKPI } from "@/lib/company/document-kpi";

export type DocumentKpiSummaryProps = {
  kpi: DocumentPlatformKPI;
  labels?: {
    totalDocuments?: string;
    draftRate?: string;
    completionRate?: string;
    byType?: string;
  };
};

export function DocumentKpiSummary({ kpi, labels = {} }: DocumentKpiSummaryProps) {
  const {
    totalDocuments = "Total Documents",
    draftRate = "Draft Rate",
    completionRate = "Completion Rate",
    byType = "By Type",
  } = labels;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="ui-section p-4">
          <p className="text-xs text-[var(--shell-text-muted)] uppercase tracking-wide">{totalDocuments}</p>
          <p className="text-2xl font-bold mt-1">{kpi.totalDocuments}</p>
        </div>
        <div className="ui-section p-4">
          <p className="text-xs text-[var(--shell-text-muted)] uppercase tracking-wide">{draftRate}</p>
          <p className="text-2xl font-bold mt-1">{(kpi.overallDraftRate * 100).toFixed(1)}%</p>
        </div>
        <div className="ui-section p-4">
          <p className="text-xs text-[var(--shell-text-muted)] uppercase tracking-wide">{completionRate}</p>
          <p className="text-2xl font-bold mt-1">{(kpi.overallCompletionRate * 100).toFixed(1)}%</p>
        </div>
      </div>

      {kpi.byType.length > 0 && (
        <div className="ui-section p-4">
          <p className="text-xs text-[var(--shell-text-muted)] uppercase tracking-wide mb-3">{byType}</p>
          <div className="space-y-2">
            {kpi.byType.map((t) => (
              <div key={t.documentType} className="flex items-center justify-between text-sm">
                <span className="font-medium capitalize">{t.documentType.replace("_", " ")}</span>
                <div className="flex gap-4 text-[var(--shell-text-muted)]">
                  <span>{t.total} total</span>
                  <span>{(t.completionRate * 100).toFixed(0)}% done</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

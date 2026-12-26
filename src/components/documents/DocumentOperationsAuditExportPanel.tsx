"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { AuditExportHistoryItemViewModel } from "@/lib/documents/document-ops-reporting-view-model";

export type DocumentOperationsAuditExportPanelLabels = {
  title: string;
  empty: string;
  generate: string;
  exportScope: string;
  generatedAt: string;
  period: string;
  rowCount: string;
  status: string;
  scopeLabels: Record<string, string>;
  statusLabels: Record<string, string>;
};

type Props = {
  exports: AuditExportHistoryItemViewModel[];
  labels: DocumentOperationsAuditExportPanelLabels;
  onGenerate?: () => void;
  generating?: boolean;
};

export function DocumentOperationsAuditExportPanel({ exports, labels, onGenerate, generating }: Props) {
  const fmt = useRegionalFormatters();
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">{labels.title}</h3>
        {onGenerate && (
          <button
            onClick={onGenerate}
            disabled={generating}
            className="px-3 py-1.5 text-xs rounded-lg border bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {generating ? "…" : labels.generate}
          </button>
        )}
      </div>

      {exports.length === 0 ? (
        <p className="text-xs text-muted-foreground">{labels.empty}</p>
      ) : (
        <ul className="space-y-2 max-h-64 overflow-y-auto">
          {exports.map((e) => (
            <li key={e.id} className="rounded-lg border border-[var(--shell-border-subtle)] p-3 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-medium">{labels.scopeLabels[e.exportScope] ?? e.exportScope}</span>
                <span className="text-muted-foreground">{labels.statusLabels[e.status] ?? e.status}</span>
              </div>
              <div className="text-muted-foreground">
                {labels.generatedAt}: {fmt.dateTime(e.generatedAt)}
              </div>
              {e.periodStart && e.periodEnd && (
                <div className="text-muted-foreground">
                  {labels.period}: {fmt.date(e.periodStart)} – {fmt.date(e.periodEnd)}
                </div>
              )}
              <div className="text-muted-foreground">
                {labels.rowCount}: {e.rowCount}
              </div>
              {e.fileReference && (
                <div className="text-[10px] text-muted-foreground">{e.fileReference}</div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

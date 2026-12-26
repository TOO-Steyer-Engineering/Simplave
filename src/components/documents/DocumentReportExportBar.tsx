"use client";

import { useState } from "react";
import type { DocumentReportFormat } from "@/lib/documents/document-report-types";

export type DocumentReportExportBarLabels = {
  title: string;
  exportPdf: string;
  exportCsv: string;
  exportJson: string;
  print: string;
  exporting: string;
  success: string;
  error: string;
};

type Props = {
  availableFormats: DocumentReportFormat[];
  onExport: (format: DocumentReportFormat) => Promise<{ success: boolean; errorCode?: string | null }>;
  onPrint?: () => void;
  labels: DocumentReportExportBarLabels;
};

export function DocumentReportExportBar({ availableFormats, onExport, onPrint, labels }: Props) {
  const [exporting, setExporting] = useState<DocumentReportFormat | null>(null);
  const [lastResult, setLastResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleExport = async (format: DocumentReportFormat) => {
    setExporting(format);
    setLastResult(null);
    try {
      const result = await onExport(format);
      setLastResult({
        success: result.success,
        message: result.success ? labels.success : `${labels.error}: ${result.errorCode ?? "unknown"}`,
      });
    } catch {
      setLastResult({ success: false, message: labels.error });
    } finally {
      setExporting(null);
    }
  };

  const formatLabel: Record<string, string> = {
    pdf: labels.exportPdf,
    csv: labels.exportCsv,
    json: labels.exportJson,
    print: labels.print,
  };

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      <div className="flex flex-wrap gap-2">
        {availableFormats.filter((f) => f !== "print").map((format) => (
          <button
            key={format}
            disabled={exporting !== null}
            onClick={() => handleExport(format)}
            className="px-3 py-1.5 text-xs rounded-lg border bg-background hover:bg-accent transition-colors disabled:opacity-50"
          >
            {exporting === format ? labels.exporting : (formatLabel[format] ?? format)}
          </button>
        ))}
        {onPrint && availableFormats.includes("print") && (
          <button
            onClick={onPrint}
            disabled={exporting !== null}
            className="px-3 py-1.5 text-xs rounded-lg border bg-background hover:bg-accent transition-colors disabled:opacity-50"
          >
            {labels.print}
          </button>
        )}
      </div>
      {lastResult && (
        <p className={`text-xs ${lastResult.success ? "text-[var(--status-ok-fg)]" : "text-destructive"}`}>
          {lastResult.message}
        </p>
      )}
    </div>
  );
}

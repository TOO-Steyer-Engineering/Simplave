"use client";

import { useT } from "@/i18n/useT";
import type { DocumentComplianceAuditReport } from "@/lib/documents/document-report-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentComplianceAuditReportPanelLabels = {
  title: string;
  empty: string;
  summary: { totalSections: string; totalIssues: string; overallSeverity: string };
  sectionLabels: Record<string, string>;
  severityLabels: Record<string, string>;
};

type Props = {
  report: DocumentComplianceAuditReport | null;
  labels: DocumentComplianceAuditReportPanelLabels;
};

export function DocumentComplianceAuditReportPanel({ report, labels }: Props) {
  const t = useT();
  if (!report || report.sections.length === 0) {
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
        <div className="flex gap-3 text-xs text-muted-foreground">
          <span>{labels.summary.totalSections}: {report.summary.totalSections}</span>
          <span>{labels.summary.totalIssues}: {report.summary.totalIssues}</span>
          <span className={
            report.summary.overallSeverity === "critical" || report.summary.overallSeverity === "high"
              ? "text-destructive font-semibold"
              : ""
          }>
            {labels.summary.overallSeverity}: {labels.severityLabels[report.summary.overallSeverity] ?? report.summary.overallSeverity}
          </span>
        </div>
      </div>

      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-left text-muted-foreground text-xs">
            <th className="pb-1 pr-2">#</th>
            <th className="pb-1 pr-2">{labels.summary.totalSections}</th>
            <th className="pb-1">{labels.summary.overallSeverity}</th>
          </tr>
        </thead>
        <tbody>
          {report.sections.map((s, i) => (
            <tr key={s.kind} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs text-muted-foreground">{i + 1}</td>
              <td className="py-1 pr-2 text-xs">{labels.sectionLabels[s.kind] ?? resolveDocumentI18nKey(t, s.titleKey)}</td>
              <td className="py-1 text-xs">
                <span className={
                  s.severity === "critical" || s.severity === "high"
                    ? "text-destructive font-semibold"
                    : s.severity === "ok"
                      ? "text-[var(--status-ok-fg)]"
                      : "text-muted-foreground"
                }>
                  {labels.severityLabels[s.severity] ?? s.severity}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

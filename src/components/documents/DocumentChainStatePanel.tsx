"use client";

import { useT } from "@/i18n/useT";
import type { DocumentChainEvaluation } from "@/lib/documents/document-chain-enforcement-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentChainStatePanelLabels = {
  title: string;
  noIssues: string;
  issueColumns: { code: string; severity: string; related: string; message: string };
  severityLabels: Record<string, string>;
};

type DocumentChainStatePanelProps = {
  evaluation: DocumentChainEvaluation | null;
  labels: DocumentChainStatePanelLabels;
};

export function DocumentChainStatePanel({ evaluation, labels }: DocumentChainStatePanelProps) {
  const t = useT();
  if (!evaluation) return null;

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      <h3 className="text-sm font-semibold">{labels.title}</h3>
      {evaluation.issues.length === 0 ? (
        <p className="text-sm text-muted-foreground">{labels.noIssues}</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="pb-1 pr-2">{labels.issueColumns.code}</th>
              <th className="pb-1 pr-2">{labels.issueColumns.severity}</th>
              <th className="pb-1 pr-2">{labels.issueColumns.related}</th>
              <th className="pb-1">{labels.issueColumns.message}</th>
            </tr>
          </thead>
          <tbody>
            {evaluation.issues.map((issue, idx) => (
              <tr key={idx} className="border-b last:border-0">
                <td className="py-1 pr-2 font-mono text-xs">{issue.code}</td>
                <td className="py-1 pr-2">
                  <span
                    className={
                      issue.severity === "error"
                        ? "text-destructive"
                        : issue.severity === "warning"
                          ? "text-[var(--status-warn-fg)]"
                          : "text-muted-foreground"
                    }
                  >
                    {labels.severityLabels[issue.severity] ?? issue.severity}
                  </span>
                </td>
                <td className="py-1 pr-2 text-xs">
                  {issue.relatedDocumentType
                    ? `${issue.relatedDocumentType} (${issue.relatedDocumentId ?? "–"})`
                    : "–"}
                </td>
                <td className="py-1 text-xs">{resolveDocumentI18nKey(t, issue.messageKey)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

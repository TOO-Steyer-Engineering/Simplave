"use client";

import { useT } from "@/i18n/useT";
import type { DocumentEscalationItem } from "@/lib/documents/document-notification-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

export type DocumentEscalationsPanelLabels = {
  title: string;
  empty: string;
  columns: { code: string; severity: string; title: string; action: string };
  severityLabels: Record<string, string>;
  codeLabels: Record<string, string>;
};

type Props = {
  escalations: DocumentEscalationItem[];
  labels: DocumentEscalationsPanelLabels;
};

export function DocumentEscalationsPanel({ escalations, labels }: Props) {
  const t = useT();
  if (escalations.length === 0) {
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
            <th className="pb-1 pr-2">{labels.columns.code}</th>
            <th className="pb-1 pr-2">{labels.columns.severity}</th>
            <th className="pb-1 pr-2">{labels.columns.title}</th>
            <th className="pb-1">{labels.columns.action}</th>
          </tr>
        </thead>
        <tbody>
          {escalations.map((e) => (
            <tr key={e.id} className="border-b last:border-0">
              <td className="py-1 pr-2 text-xs font-mono">{labels.codeLabels[e.code] ?? e.code}</td>
              <td className="py-1 pr-2">
                <span className={
                  e.severity === "critical" ? "text-destructive text-xs font-semibold"
                    : e.severity === "high" ? "text-destructive text-xs"
                      : "text-[var(--status-warn-fg)] text-xs"
                }>
                  {labels.severityLabels[e.severity] ?? e.severity}
                </span>
              </td>
              <td className="py-1 pr-2 text-xs">{resolveDocumentI18nKey(t, e.titleKey)}</td>
              <td className="py-1 text-xs text-company-primary">{resolveDocumentI18nKey(t, e.recommendedActionKey)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

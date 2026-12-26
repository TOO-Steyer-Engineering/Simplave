"use client";

import { useT } from "@/i18n/useT";
import type { DocumentComplianceMatrix as MatrixType } from "@/lib/documents/document-compliance-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

const STATUS_STYLES = {
  satisfied: { icon: "✓", className: "text-[var(--status-ok-fg)]" },
  violated: { icon: "✗", className: "text-[var(--status-bad-fg)]" },
  warning: { icon: "⚠", className: "text-[var(--status-warn-fg)]" },
  not_applicable: { icon: "–", className: "text-[var(--shell-text-muted)]" },
} as const;

export type DocumentComplianceMatrixProps = {
  matrix: MatrixType;
  labels?: {
    title?: string;
    domain?: string;
    rule?: string;
    status?: string;
    severity?: string;
    domainLabels?: Record<string, string>;
    ruleLabels?: Record<string, string>;
    statusLabels?: Record<string, string>;
    overallReady?: string;
    overallBlocked?: string;
  };
};

export function DocumentComplianceMatrixPanel({
  matrix,
  labels,
}: DocumentComplianceMatrixProps) {
  const t = useT();
  const hasRules = matrix.entries.some((e) => e.rules.length > 0);

  return (
    <div className="ui-section overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--color-neutral-100)] border-b">
        <span className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {labels?.title ?? resolveDocumentI18nKey(t, "documentCompliance.matrixTitle")}
        </span>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${
          matrix.overallReady
            ? "ui-status ui-status--ok"
            : "ui-status ui-status--bad"
        }`}>
          {matrix.overallReady
            ? (labels?.overallReady ?? resolveDocumentI18nKey(t, "documentCompliance.overallReady"))
            : (labels?.overallBlocked ?? `${matrix.violationCount} ${resolveDocumentI18nKey(t, "documentCompliance.overallBlocked")}`)}
        </span>
      </div>

      {!hasRules ? (
        <div className="px-4 py-3 text-sm text-[var(--shell-text-muted)]">
          {labels?.overallReady ?? resolveDocumentI18nKey(t, "documentCompliance.overallReady")}
        </div>
      ) : (
        <table className="w-full text-sm">
          <thead className="bg-[var(--color-neutral-100)] text-left">
            <tr>
              <th className="px-4 py-2 font-medium">{labels?.domain ?? resolveDocumentI18nKey(t, "documentCompliance.domain")}</th>
              <th className="px-4 py-2 font-medium">{labels?.rule ?? resolveDocumentI18nKey(t, "documentCompliance.rule")}</th>
              <th className="px-4 py-2 font-medium">{labels?.status ?? resolveDocumentI18nKey(t, "documentCompliance.status")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--shell-border-subtle)]">
            {matrix.entries.flatMap((entry) =>
              entry.rules.map((rule, idx) => {
                const style = STATUS_STYLES[rule.status] ?? STATUS_STYLES.not_applicable;
                return (
                  <tr key={`${entry.domain}-${idx}`} className="hover:bg-[var(--shell-nav-hover-bg)] dark:hover:bg-gray-800">
                    <td className="px-4 py-2 text-[var(--shell-text-secondary)]">
                      {labels?.domainLabels?.[entry.domain] ?? resolveDocumentI18nKey(t, `complianceDomains.${entry.domain}`)}
                    </td>
                    <td className="px-4 py-2">
                      {labels?.ruleLabels?.[rule.ruleCode] ?? resolveDocumentI18nKey(t, rule.labelKey)}
                      {rule.details?.category && (
                        <span className="ml-1 text-xs opacity-60">({rule.details.category})</span>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span className={style.className}>
                        {style.icon} {labels?.statusLabels?.[rule.status] ?? rule.status}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}

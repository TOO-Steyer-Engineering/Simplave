"use client";

import { useT } from "@/i18n/useT";
import type { DocumentAuditTrace } from "@/lib/documents/document-compliance-types";
import { resolveDocumentI18nKey } from "@/lib/documents/resolve-document-i18n-key";

const OUTCOME_STYLES = {
  pass: { icon: "✓", className: "text-[var(--status-ok-fg)]" },
  fail: { icon: "✗", className: "text-[var(--status-bad-fg)]" },
  skip: { icon: "–", className: "text-[var(--shell-text-muted)]" },
} as const;

export type DocumentAuditTracePanelProps = {
  trace: DocumentAuditTrace;
  labels?: {
    title?: string;
    domainLabels?: Record<string, string>;
    decisionLabels?: Record<string, string>;
    outcomeLabels?: Record<string, string>;
    finalDecisionLabel?: string;
  };
};

export function DocumentAuditTracePanel({
  trace,
  labels,
}: DocumentAuditTracePanelProps) {
  const t = useT();
  if (trace.entries.length === 0) return null;

  const finalStyle = trace.finalDecision === "allowed"
    ? "ui-status ui-status--ok"
    : "ui-status ui-status--bad";

  return (
    <div className="ui-section overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--color-neutral-100)] border-b">
        <span className="text-sm font-medium text-[var(--shell-text-secondary)]">
          {labels?.title ?? resolveDocumentI18nKey(t, "documentAuditTrace.title")}
        </span>
        <span className={`text-xs font-medium px-2 py-0.5 rounded-[3px] ${finalStyle}`}>
          {labels?.decisionLabels?.[trace.finalDecision] ?? resolveDocumentI18nKey(t, `complianceDecisionCodes.${trace.finalDecision}`)}
        </span>
      </div>
      <div className="divide-y divide-[var(--shell-border-subtle)]">
        {trace.entries.map((entry, idx) => {
          const style = OUTCOME_STYLES[entry.outcome];
          return (
            <div key={idx} className="px-4 py-2.5 flex items-start gap-3">
              <span className={`mt-0.5 text-sm ${style.className}`}>{style.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[var(--shell-text-secondary)]">
                    {labels?.domainLabels?.[entry.domain] ?? resolveDocumentI18nKey(t, `complianceDomains.${entry.domain}`)}
                  </span>
                  <span className="text-xs text-[var(--shell-text-muted)]">
                    {entry.ruleCode}
                  </span>
                </div>
                <p className="text-xs text-[var(--shell-text-muted)] mt-0.5">
                  {labels?.decisionLabels?.[entry.decisionCode] ?? resolveDocumentI18nKey(t, entry.messageKey)}
                </p>
              </div>
              <span className={`text-xs ${style.className}`}>
                {labels?.outcomeLabels?.[entry.outcome] ?? resolveDocumentI18nKey(t, `timelineOutcomes.${entry.outcome}`)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

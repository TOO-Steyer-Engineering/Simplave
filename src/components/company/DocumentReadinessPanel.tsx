"use client";

import type { DocumentGuardIssue, DocumentTargetStatus } from "@/lib/documents/document-stage-guard-types";

export type DocumentReadinessPanelProps = {
  targetStatuses: DocumentTargetStatus[];
  blockingIssues: DocumentGuardIssue[];
  labels?: {
    title?: string;
    readyPrefix?: string;
    blockedPrefix?: string;
    noTransitions?: string;
    issueLabels?: Record<string, string>;
    domainLabels?: Record<string, string>;
    targetStatusLabels?: Record<string, string>;
  };
};

const SEVERITY_STYLES = {
  error: "text-[var(--status-bad-fg)]",
  warning: "text-[var(--status-warn-fg)]",
  info: "text-company-primary",
} as const;

const SEVERITY_ICONS = {
  error: "✗",
  warning: "⚠",
  info: "ℹ",
} as const;

export function DocumentReadinessPanel({
  targetStatuses,
  blockingIssues,
  labels,
}: DocumentReadinessPanelProps) {
  if (targetStatuses.length === 0 && blockingIssues.length === 0) {
    return null;
  }

  const hasBlocking = blockingIssues.some((i) => i.severity === "error");

  return (
    <div className="space-y-3">
      {targetStatuses.length > 0 && (
        <div className="rounded-lg border bg-[var(--shell-card-bg)] p-3 space-y-2">
          <div className="text-sm font-medium text-[var(--shell-text-secondary)]">
            {labels?.title ?? "Statuswechsel-Bereitschaft"}
          </div>
          <div className="flex flex-wrap gap-2">
            {targetStatuses.map((ts) => (
              <span
                key={ts.status}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
                  ts.allowed
                    ? "ui-status ui-status--ok"
                    : "ui-status ui-status--bad"
                }`}
              >
                {ts.allowed ? "✓" : "✗"}
                {labels?.targetStatusLabels?.[ts.status] ?? ts.status}
                {ts.blockingIssueCount > 0 && (
                  <span className="ml-1 text-[10px] opacity-70">
                    ({ts.blockingIssueCount})
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {blockingIssues.length > 0 && (
        <div
          className={`rounded-lg border border-[var(--shell-border-subtle)] p-3 space-y-1 ${
            hasBlocking
              ? "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]"
              : "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]"
          }`}
        >
          <div className={`text-sm font-medium ${hasBlocking ? "text-[var(--status-bad-fg)]" : "text-[var(--status-warn-fg)]"}`}>
            {hasBlocking
              ? (labels?.blockedPrefix ?? "Voraussetzungen nicht erfüllt")
              : (labels?.readyPrefix ?? "Hinweise")}
          </div>
          {blockingIssues.map((issue, idx) => (
            <div
              key={`${issue.code}-${idx}`}
              className={`flex items-start gap-1.5 text-sm ${SEVERITY_STYLES[issue.severity]}`}
            >
              <span className="mt-0.5">{SEVERITY_ICONS[issue.severity]}</span>
              <span>
                {labels?.issueLabels?.[issue.code] ?? issue.messageKey}
                {issue.metadata?.category && (
                  <span className="ml-1 opacity-70">
                    ({labels?.domainLabels?.[issue.metadata.category] ?? issue.metadata.category})
                  </span>
                )}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

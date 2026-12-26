"use client";

import { useT } from "@/i18n/useT";
import type { DocumentHealthReport } from "@/lib/company/document-ops";

export type DocumentHealthIndicatorProps = {
  report: DocumentHealthReport;
};

const SEVERITY_STYLES = {
  error: "ui-status ui-status--bad",
  warning: "ui-status ui-status--warn",
  info: "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-[var(--theme-badge-soft-text)]",
};

export function DocumentHealthIndicator({ report }: DocumentHealthIndicatorProps) {
  const t = useT();

  if (report.isHealthy) {
    return (
      <div className="rounded-lg border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] p-2 text-xs text-[var(--status-ok-fg)]">
        {t("company.health.healthy")}
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-2 text-xs space-y-1">
      <div className="font-medium text-[var(--status-warn-fg)]">
        {t("company.health.issues")} ({report.issues.length})
      </div>
      {report.issues.map((issue) => (
        <div
          key={issue.key}
          className={`rounded px-2 py-0.5 text-xs ${SEVERITY_STYLES[issue.severity]}`}
        >
          <span className="font-medium">{issue.severity.toUpperCase()}</span>: {issue.description}
        </div>
      ))}
      {report.issues.some((i) => i.severity === "error") && (
        <div className="text-xs text-[var(--status-bad-fg)] mt-1">
          {t("company.health.escalationRequired")}
        </div>
      )}
    </div>
  );
}

"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useT } from "@/i18n/useT";
import type { MailExecutionStatus } from "@/lib/mail/mail-execution";

export type DocumentMailExecutionSummaryProps = {
  status: MailExecutionStatus;
  attemptCount: number;
  lastAttemptAt: string | null;
  lastErrorMessage: string | null;
  providerMessageId: string | null;
  sentAt: string | null;
};

const STATUS_STYLES: Record<string, string> = {
  draft_ready: "border-[var(--shell-border-subtle)] bg-[var(--color-neutral-100)]",
  queued: "border-[var(--theme-card-accent-border)] ui-surface-brand-tint dark:border-[var(--theme-card-accent-border)] dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)]",
  sending: "border-[var(--theme-card-accent-border)] bg-[var(--theme-badge-soft-bg)] dark:border-[var(--theme-brand-primary)] dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_28%,transparent)]",
  sent: "border-[var(--status-ok-border)] bg-[var(--status-ok-bg)]",
  failed: "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]",
  retryable: "border-[var(--status-warn-border)] bg-[var(--status-warn-bg)]",
  cancelled: "border-input bg-[var(--color-neutral-100)]",
  permanent_failure: "border-[var(--status-bad-border)] bg-[var(--status-bad-bg)]",
};

const STATUS_BADGE: Record<string, string> = {
  draft_ready: "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]",
  queued: "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_32%,transparent)] dark:text-[var(--theme-badge-soft-text)]",
  sending: "bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,var(--shell-muted-bg))] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_45%,var(--shell-muted-bg))] dark:text-[var(--theme-nav-active-text)]",
  sent: "ui-status ui-status--ok",
  failed: "ui-status ui-status--bad",
  retryable: "ui-status ui-status--warn",
  cancelled: "bg-[var(--shell-muted-bg)] text-[var(--shell-text-secondary)]",
  permanent_failure: "ui-status ui-status--bad",
};

export function DocumentMailExecutionSummary({
  status,
  attemptCount,
  lastAttemptAt,
  lastErrorMessage,
  providerMessageId,
  sentAt,
}: DocumentMailExecutionSummaryProps) {
  const t = useT();
  const fmt = useRegionalFormatters();

  return (
    <div className={`rounded-lg border border-[var(--shell-border-subtle)] p-3 text-sm space-y-2 ${STATUS_STYLES[status] ?? STATUS_STYLES.draft_ready}`}>
      <div className="flex items-center gap-2">
        <span className="font-medium">{t("company.mailExecution.title")}</span>
        <span className={`rounded-[3px] px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[status] ?? STATUS_BADGE.draft_ready}`}>
          {t(`company.mailExecution.status.${status}`)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-[var(--shell-text-secondary)]">
        <div>{t("company.mailExecution.fields.attempts")}: {attemptCount}</div>
        {lastAttemptAt && (
          <div>{t("company.mailExecution.fields.lastAttempt")}: {fmt.dateTime(lastAttemptAt)}</div>
        )}
        {sentAt && (
          <div>{t("company.mailExecution.fields.sentAt")}: {fmt.dateTime(sentAt)}</div>
        )}
        {providerMessageId && (
          <div className="col-span-2 font-mono text-[10px] truncate">
            {t("company.mailExecution.fields.providerRef")}: {providerMessageId}
          </div>
        )}
      </div>

      {lastErrorMessage && (
        <div className="ui-status ui-status--bad">
          {lastErrorMessage}
        </div>
      )}
    </div>
  );
}

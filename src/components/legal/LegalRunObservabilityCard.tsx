"use client";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import type { LegalRunReportingMetrics } from "@/lib/legal/actions";
import type { LegalRuntimeReminderRunItem } from "@/lib/legal/actions";
import type { TenantRuntimeOverviewItem } from "@/lib/legal/actions";

type Props = {
  metrics: LegalRunReportingMetrics | null;
  reminderRuns: LegalRuntimeReminderRunItem[];
  overview: TenantRuntimeOverviewItem;
};

const RUN_STATUS_KEYS: Record<string, string> = {
  completed: "legal.settings.runStatusCompleted",
  failed: "legal.settings.runStatusFailed",
  skipped: "legal.settings.runStatusSkipped",
  started: "legal.settings.runStatusStarted",
};

const RUN_TRIGGER_KEYS: Record<string, string> = {
  manual: "legal.settings.runTriggerManual",
  scheduled: "legal.settings.runTriggerScheduled",
};

export function LegalRunObservabilityCard({
  metrics,
  reminderRuns,
  overview,
}: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();

  const hasAlerts =
    (metrics?.consecutiveFailures ?? 0) >= 2 ||
    (overview.policyAutomationEnabled && overview.policyAutomationPaused);

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="font-medium">{t("legal.settings.runObservability")}</h3>

      {hasAlerts && (
        <div className="mt-3 rounded-lg border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] p-2 text-sm">
          <h4 className="font-medium text-[var(--status-warn-fg)]">
            {t("legal.settings.operationalAlerts")}
          </h4>
          <ul className="mt-1 list-disc pl-4 text-[var(--status-warn-fg)]">
            {(metrics?.consecutiveFailures ?? 0) >= 2 && (
              <li>
                {t("legal.settings.alertConsecutiveFailures").replace(
                  "{count}",
                  String(metrics!.consecutiveFailures)
                )}
              </li>
            )}
            {overview.policyAutomationEnabled && overview.policyAutomationPaused && (
              <li>{t("legal.settings.alertAutomationPaused")}</li>
            )}
          </ul>
        </div>
      )}

      {metrics && (
        <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.totalRuns")}</dt>
            <dd className="text-lg font-semibold">{metrics.totalRuns}</dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.lastSuccessfulRun")}</dt>
            <dd className="text-sm">
              {metrics.lastSuccessfulRun
                ? fmt.dateTime(metrics.lastSuccessfulRun)
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.lastFailedRun")}</dt>
            <dd className="text-sm">
              {metrics.lastFailedRun
                ? fmt.dateTime(metrics.lastFailedRun)
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.totalRemindersSent")}</dt>
            <dd className="text-lg font-semibold">{metrics.totalRemindersSent}</dd>
          </div>
        </dl>
      )}

      {reminderRuns.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
            {t("legal.settings.recentReminderRuns")}
          </h4>
          <ul className="mt-1 space-y-1 text-sm">
            {reminderRuns.slice(0, 8).map((run) => {
              const statusKey = RUN_STATUS_KEYS[run.runStatus ?? ""] ?? run.runStatus ?? "—";
              const triggerKey = RUN_TRIGGER_KEYS[run.runTrigger ?? ""] ?? run.runTrigger ?? "—";
              return (
                <li key={run.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{fmt.dateTime(run.runAt)}</span>
                  <span className="flex items-center gap-2">
                    <span
                      className={`inline-flex rounded px-1.5 py-0.5 text-xs ${
                        run.runStatus === "failed"
                          ? "ui-status ui-status--bad"
                          : run.runStatus === "skipped"
                            ? "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]"
                            : "ui-status ui-status--ok"
                      }`}
                    >
                      {t(statusKey)}
                    </span>
                    <span className="text-xs text-[var(--shell-text-muted)]">{t(triggerKey)}</span>
                    <span>
                      {run.remindersCreated} {t("legal.settings.remindersCreated")}
                    </span>
                    {run.errorMessage && (
                      <span className="max-w-[120px] truncate text-xs text-[var(--status-bad-fg)]" title={run.errorMessage}>
                        {run.errorMessage}
                      </span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

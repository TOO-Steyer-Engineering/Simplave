"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { EffectivenessMetrics } from "@/lib/legal/effectiveness-analytics";
import type { TenantHealthTrends } from "@/lib/legal/tenant-health-trends";
import type { ComplianceReport } from "@/lib/legal/compliance-reporting";

type Props = {
  effectiveness: EffectivenessMetrics | null;
  trends: TenantHealthTrends | null;
  compliance: ComplianceReport | null;
  windowDays: 7 | 30 | 90;
};

export function LegalAnalyticsComplianceCard({
  effectiveness,
  trends,
  compliance,
  windowDays,
}: Props) {
  const { t } = useI18n();

  const hasData = effectiveness || trends || compliance;

  if (!hasData) {
    return (
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium">{t("legal.settings.effectivenessAnalytics")}</h3>
        <p className="mt-4 text-sm text-[var(--shell-text-muted)]">{t("common.noData")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium">{t("legal.settings.effectivenessAnalytics")}</h3>
        {(effectiveness?.hasInsufficientHistory || trends?.hasInsufficientHistory) && (
          <p className="mt-1 text-xs text-[var(--status-warn-fg)]">
            {t("legal.settings.partialData")}
          </p>
        )}
        {effectiveness && (
          <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.remindersSent")}</dt>
              <dd className="text-lg font-semibold">{effectiveness.remindersSent}</dd>
            </div>
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.remindersFollowedByAcceptance")}</dt>
              <dd className="text-lg font-semibold">{effectiveness.remindersFollowedByAcceptance}</dd>
            </div>
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.acceptanceAfterReminderRate")}</dt>
              <dd className="text-lg font-semibold">
                {effectiveness.acceptanceAfterReminderRate != null
                  ? `${Math.round(effectiveness.acceptanceAfterReminderRate * 100)}%`
                  : "—"}
              </dd>
              <dd className="text-xs text-[var(--shell-text-muted)]">{t("legal.settings.correlationNotCausation")}</dd>
            </div>
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.pendingUsers")}</dt>
              <dd className="text-lg font-semibold">{effectiveness.pendingUsers}</dd>
            </div>
          </dl>
        )}
        {!effectiveness && (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("common.noData")}</p>
        )}
      </div>

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium">{t("legal.settings.healthTrends")}</h3>
        <p className="mt-1 text-xs text-[var(--shell-text-muted)]">
          {t("legal.settings.trendWindowLabel").replace("{days}", String(windowDays))}
        </p>
        {trends?.hasInsufficientHistory && (
          <p className="mt-1 text-xs text-[var(--status-warn-fg)]">
            {t("legal.settings.insufficientHistory")}
          </p>
        )}
        {trends && (
          <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.acceptancesInWindow")}</dt>
              <dd className="text-lg font-semibold">{trends.acceptancesInWindow}</dd>
            </div>
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.remindersSentInWindow")}</dt>
              <dd className="text-lg font-semibold">{trends.remindersSentInWindow}</dd>
            </div>
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.currentAdoptionRate")}</dt>
              <dd className="text-lg font-semibold">
                {Math.round(trends.currentAdoptionRate * 100)}%
              </dd>
            </div>
            <div>
              <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.currentPending")}</dt>
              <dd className="text-lg font-semibold">{trends.currentPending}</dd>
            </div>
          </dl>
        )}
        {!trends && (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("common.noData")}</p>
        )}
      </div>

      <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
        <h3 className="font-medium">{t("legal.settings.complianceReport")}</h3>
        {compliance && (
          <>
            {compliance.criticalComplianceFlags.length > 0 && (
              <div className="mt-2 rounded-lg border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-2 text-sm">
                <span className="font-medium text-[var(--status-bad-fg)]">
                  {t("legal.settings.criticalComplianceFlags")}:
                </span>{" "}
                {compliance.criticalComplianceFlags.join(", ")}
              </div>
            )}
            <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.eligibleUsers")}</dt>
                <dd className="text-lg font-semibold">{compliance.eligibleUsers}</dd>
              </div>
              <div>
                <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.acceptedUsers")}</dt>
                <dd className="text-lg font-semibold">{compliance.acceptedUsers}</dd>
              </div>
              <div>
                <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.pendingUsers")}</dt>
                <dd className="text-lg font-semibold">{compliance.pendingUsers}</dd>
              </div>
              <div>
                <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.acceptanceCoverage")}</dt>
                <dd className="text-lg font-semibold">
                  {Math.round(compliance.acceptanceCoverage * 100)}%
                </dd>
              </div>
              <div>
                <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.activeRuntimeDocuments")}</dt>
                <dd className="text-lg font-semibold">{compliance.activeRuntimeDocuments}</dd>
              </div>
            </dl>
          </>
        )}
        {!compliance && (
          <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("common.noData")}</p>
        )}
      </div>
    </div>
  );
}

"use client";
import { Button } from "@/components/ui/button";

import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { useI18n } from "@/i18n/I18nProvider";
import type { TenantRuntimeOverviewItem, LegalRuntimeReminderRunItem } from "@/lib/legal/actions";
import { triggerReminderRunAction } from "@/lib/legal/actions";
import { useTransition } from "react";

type Props = {
  overview: TenantRuntimeOverviewItem;
  reminderRuns: LegalRuntimeReminderRunItem[];
  tenantId: string;
};

const SEVERITY_KEYS: Record<string, string> = {
  healthy: "legal.settings.escalationHealthy",
  watch: "legal.settings.escalationWatch",
  action_needed: "legal.settings.escalationActionNeeded",
  critical: "legal.settings.escalationCritical",
};

export function LegalOperationalFollowUpCard({
  overview,
  reminderRuns,
  tenantId,
}: Props) {
  const { t } = useI18n();
  const fmt = useRegionalFormatters();
  const [pending, startTransition] = useTransition();

  const severity = overview.escalationSeverity ?? "healthy";
  const severityKey = SEVERITY_KEYS[severity] ?? severity;

  const handleTriggerReminder = () => {
    startTransition(async () => {
      const result = await triggerReminderRunAction(tenantId);
      if (result.ok) {
        window.location.reload();
      } else if (result.error === "reminder_run_cooldown") {
        alert(t("legal.settings.reminderRunCooldown"));
      } else if (result.error === "reminder_disabled") {
        alert(t("legal.settings.reminderDisabled"));
      } else {
        alert(t("legal.settings.reminderRunError"));
      }
    });
  };

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="font-medium">{t("legal.settings.operationalFollowUp")}</h3>
      <dl className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.pendingUsers")}</dt>
          <dd className="text-lg font-semibold">
            {overview.pendingTermsAcceptances + overview.pendingPrivacyAcceptances}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.remindedUsers")}</dt>
          <dd className="text-lg font-semibold">{overview.remindedUsersCount ?? 0}</dd>
        </div>
        <div>
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.escalationStatus")}</dt>
          <dd>
            <span
              className={`inline-flex rounded px-2 py-0.5 text-sm font-medium ${
                severity === "critical"
                  ? "ui-status ui-status--bad"
                  : severity === "action_needed"
                    ? "ui-status ui-status--warn"
                    : severity === "watch"
                      ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-company-primary"
                      : "ui-status ui-status--ok"
              }`}
            >
              {t(severityKey)}
            </span>
          </dd>
        </div>
        {overview.lastReminderRun && (
          <div>
            <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.lastReminderRun")}</dt>
            <dd className="text-sm">{fmt.dateTime(overview.lastReminderRun)}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="default" size="sm" type="button" onClick={handleTriggerReminder} disabled={pending || !(overview.policyReminderEnabled ?? true)}>
          {pending ? t("common.loading") : t("legal.settings.triggerReminderRun")}
        </Button>
        {!(overview.policyReminderEnabled ?? true) && (
          <span className="text-sm text-[var(--status-warn-fg)]">{t("legal.settings.reminderDisabled")}</span>
        )}
      </div>

      {reminderRuns.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-medium text-[var(--shell-text-secondary)]">
            {t("legal.settings.recentReminderRuns")}
          </h4>
          <ul className="mt-1 space-y-1 text-sm">
            {reminderRuns.slice(0, 5).map((run) => (
              <li key={run.id} className="flex justify-between">
                <span>{fmt.dateTime(run.runAt)}</span>
                <span>
                  {run.remindersCreated} {t("legal.settings.remindersCreated")}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

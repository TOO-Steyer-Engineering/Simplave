"use client";

import { useI18n } from "@/i18n/I18nProvider";
import type { EffectiveLegalRuntimePolicy } from "@/lib/legal/policy-resolution";
import {
  getEffectiveTenantLegalRuntimePolicyAction,
  updateTenantLegalRuntimePolicyAction,
  type UpdateTenantLegalRuntimePolicyInput,
} from "@/lib/legal/actions";
import { useTransition, useEffect, useState } from "react";

type Props = {
  tenantId: string;
  initialPolicy: EffectiveLegalRuntimePolicy | null;
};

export function LegalPolicyControlsCard({ tenantId, initialPolicy }: Props) {
  const { t } = useI18n();
  const [pending, startTransition] = useTransition();
  const [policy, setPolicy] = useState<EffectiveLegalRuntimePolicy | null>(initialPolicy);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!policy && tenantId) {
      getEffectiveTenantLegalRuntimePolicyAction(tenantId).then(setPolicy);
    }
  }, [tenantId, policy]);

  const handleUpdate = (input: UpdateTenantLegalRuntimePolicyInput) => {
    startTransition(async () => {
      setMessage(null);
      const result = await updateTenantLegalRuntimePolicyAction(tenantId, input);
      if (result.ok) {
        setMessage({ type: "success", text: t("legal.settings.policySaved") });
        const updated = await getEffectiveTenantLegalRuntimePolicyAction(tenantId);
        if (updated) setPolicy(updated);
      } else {
        const errorKey = `legal.settings.policyError.${result.error}`;
        const errorText = t(errorKey);
        setMessage({ type: "error", text: errorText !== errorKey ? errorText : t("legal.settings.policyError.update_failed") });
      }
    });
  };

  if (!policy) return null;

  return (
    <div className="rounded-lg border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4">
      <h3 className="font-medium">{t("legal.settings.policyControls")}</h3>
      {policy.isDefault && (
        <p className="mt-1 text-sm text-[var(--shell-text-muted)]">{t("legal.settings.policyUsingDefaults")}</p>
      )}
      {message && (
        <p
          className={`mt-2 text-sm ${message.type === "success" ? "text-[var(--status-ok-fg)]" : "text-[var(--status-bad-fg)]"}`}
        >
          {message.text}
        </p>
      )}
      <dl className="mt-3 space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.reminderEnabled")}</dt>
          <dd>
            <button
              type="button"
              onClick={() => handleUpdate({ reminderEnabled: !policy.reminderEnabled })}
              disabled={pending}
              className={`rounded px-2 py-1 text-xs font-medium ${
                policy.reminderEnabled
                  ? "ui-status ui-status--ok"
                  : "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]"
              }`}
            >
              {policy.reminderEnabled ? t("common.yes") : t("common.no")}
            </button>
          </dd>
        </div>
        <div>
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.reminderCooldownHours")}</dt>
          <dd className="mt-1">{policy.reminderCooldownHours} h</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.automationEnabled")}</dt>
          <dd className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleUpdate({ automationEnabled: !policy.automationEnabled })}
              disabled={pending}
              className={`rounded px-2 py-1 text-xs font-medium ${
                policy.automationEnabled
                  ? "bg-[var(--theme-badge-soft-bg)] text-company-primary dark:bg-[color-mix(in_srgb,var(--theme-brand-primary)_22%,transparent)] dark:text-company-primary"
                  : "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]"
              }`}
            >
              {policy.automationEnabled ? t("legal.settings.automationActive") : t("legal.settings.automationInactive")}
            </button>
            {policy.automationEnabled && (
              <button
                type="button"
                onClick={() => handleUpdate({ automationPaused: !policy.automationPaused })}
                disabled={pending}
                className={`rounded px-2 py-1 text-xs font-medium ${
                  policy.automationPaused
                    ? "ui-status ui-status--warn"
                    : "ui-status ui-status--ok"
                }`}
              >
                {policy.automationPaused ? t("legal.settings.automationResume") : t("legal.settings.automationPause")}
              </button>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--shell-text-muted)]">{t("legal.settings.escalationThresholds")}</dt>
          <dd className="mt-1 text-xs text-[var(--shell-text-secondary)]">
            Critical: {Math.round(policy.escalationThresholdCritical * 100)}% | Action:{" "}
            {Math.round(policy.escalationThresholdActionNeeded * 100)}% | Watch:{" "}
            {Math.round(policy.escalationThresholdWatch * 100)}%
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-[var(--shell-text-muted)]">{t("legal.settings.policyControlsHelp")}</p>
    </div>
  );
}

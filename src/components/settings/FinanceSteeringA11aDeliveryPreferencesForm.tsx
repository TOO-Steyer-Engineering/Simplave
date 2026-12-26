"use client";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import Link from "next/link";

import { useState, useTransition } from "react";
import { useSaveFeedback } from "@/components/save-state";
import { useT } from "@/i18n/useT";
import type {
  FinanceSteeringExternalEmailFrequency,
  FinanceSteeringExternalPushFrequency,
} from "@/lib/finance/finance-steering-a11a-channel-contract";
import { saveFinanceSteeringA11aDeliveryPreferences } from "@/app/(main)/settings/app/notifications/actions";
import { Routes } from "@/lib/routes";

export type FinanceSteeringFromAccountOption = {
  id: string;
  label: string;
};

type Props = {
  tenantEmailGovernanceAllowed: boolean;
  tenantPushGovernanceAllowed: boolean;
  initialEmailEnabled: boolean;
  initialFrequency: FinanceSteeringExternalEmailFrequency;
  initialPushEnabled: boolean;
  initialPushFrequency: FinanceSteeringExternalPushFrequency;
  fromAccounts: FinanceSteeringFromAccountOption[];
  initialFromEmailAccountId: string | null;
};

export function FinanceSteeringA11aDeliveryPreferencesForm({
  tenantEmailGovernanceAllowed,
  tenantPushGovernanceAllowed,
  initialEmailEnabled,
  initialFrequency,
  initialPushEnabled,
  initialPushFrequency,
  fromAccounts,
  initialFromEmailAccountId,
}: Props) {
  const t = useT();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fromValue =
    initialFromEmailAccountId && fromAccounts.some((a) => a.id === initialFromEmailAccountId)
      ? initialFromEmailAccountId
      : "";

  return (
    <form
      className="space-y-4"
      action={(fd) => {
        setMessage(null);
        setError(null);
        startTransition(async () => {
          const res = await saveFinanceSteeringA11aDeliveryPreferences(fd);
          if (res.error) {
            setError(res.error);
            showPersistError(res.error);
            return;
          }
          const saved = t("finance.steeringA11a.settings.saved");
          setMessage(saved);
          showPersistSuccess(saved);
        });
      }}
    >
      <div>
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("finance.steeringA11a.settings.sectionTitle")}
        </h2>
        <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">
          {t("finance.steeringA11a.settings.sectionIntro")}
        </p>
      </div>

      {!tenantEmailGovernanceAllowed ? (
        <p className="text-xs text-[var(--status-warn-fg)]" role="status">
          {t("finance.steeringA11a.settings.tenantDisabledHint")}
        </p>
      ) : null}

      <label className="flex items-start gap-2 text-sm text-[var(--shell-text-primary)]">
        <input
          type="checkbox"
          name="email_enabled"
          defaultChecked={initialEmailEnabled && tenantEmailGovernanceAllowed && fromAccounts.length > 0}
          disabled={!tenantEmailGovernanceAllowed || pending || fromAccounts.length === 0}
          className="mt-1"
        />
        <span>
          <span className="font-medium">{t("finance.steeringA11a.settings.emailOptIn")}</span>
          <span className="mt-0.5 block text-xs text-[var(--shell-text-secondary)]">
            {t("finance.steeringA11a.settings.emailOptInHint")}
          </span>
        </span>
      </label>

      <div>
        <p className="text-xs font-medium text-[var(--shell-text-secondary)]">
          {t("finance.steeringA11a.settings.frequencyLabel")}
        </p>
        <NativeSelect
          name="email_frequency"
          defaultValue={initialFrequency}
          disabled={!tenantEmailGovernanceAllowed || pending}
          className="mt-1 w-full max-w-md"
        >
          <option value="off">{t("finance.steeringA11a.settings.frequencyOff")}</option>
          <option value="immediate">{t("finance.steeringA11a.settings.frequencyImmediate")}</option>
          <option value="digest_daily">{t("finance.steeringA11a.settings.frequencyDigestDaily")}</option>
          <option value="digest_weekly">{t("finance.steeringA11a.settings.frequencyDigestWeekly")}</option>
        </NativeSelect>
      </div>

      <div>
        <p className="text-xs font-medium text-[var(--shell-text-secondary)]">
          {t("finance.steeringA11a.settings.fromAccountLabel")}
        </p>
        <p className="mt-0.5 text-xs text-[var(--shell-text-secondary)]">
          {t("finance.steeringA11a.settings.fromAccountHint")}
        </p>
        {fromAccounts.length === 0 ? (
          <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">
            {t("finance.steeringA11a.settings.fromAccountEmpty")}{" "}
            <Link href={Routes.mail.settings} className="underline underline-offset-2">
              {t("finance.steeringA11a.settings.fromAccountEmptyLink")}
            </Link>
          </p>
        ) : (
          <NativeSelect
            name="from_email_account_id"
            defaultValue={fromValue}
            disabled={!tenantEmailGovernanceAllowed || pending}
            className="mt-1 w-full max-w-md"
          >
            <option value="">{t("finance.steeringA11a.settings.fromAccountPlaceholder")}</option>
            {fromAccounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.label}
              </option>
            ))}
          </NativeSelect>
        )}
      </div>

      {!tenantPushGovernanceAllowed ? (
        <p className="text-xs text-[var(--status-warn-fg)]" role="status">
          {t("finance.steeringA11a.settings.tenantPushDisabledHint")}
        </p>
      ) : null}

      <label className="flex items-start gap-2 text-sm text-[var(--shell-text-primary)]">
        <input
          type="checkbox"
          name="push_enabled"
          defaultChecked={initialPushEnabled && tenantPushGovernanceAllowed}
          disabled={!tenantPushGovernanceAllowed || pending}
          className="mt-1"
        />
        <span>
          <span className="font-medium">{t("finance.steeringA11a.settings.pushOptIn")}</span>
          <span className="mt-0.5 block text-xs text-[var(--shell-text-secondary)]">
            {t("finance.steeringA11a.settings.pushOptInHint")}
          </span>
        </span>
      </label>

      <div>
        <p className="text-xs font-medium text-[var(--shell-text-secondary)]">
          {t("finance.steeringA11a.settings.pushFrequencyLabel")}
        </p>
        <NativeSelect
          name="push_frequency"
          defaultValue={initialPushFrequency}
          disabled={!tenantPushGovernanceAllowed || pending}
          className="mt-1 w-full max-w-md"
        >
          <option value="off">{t("finance.steeringA11a.settings.pushFrequencyOff")}</option>
          <option value="immediate">{t("finance.steeringA11a.settings.pushFrequencyImmediate")}</option>
        </NativeSelect>
      </div>

      <Button
        variant="default"
        size="sm"
        className="mt-2"
        type="submit"
        disabled={(!tenantEmailGovernanceAllowed && !tenantPushGovernanceAllowed) || pending}
      >
        {pending ? t("common.saving") : t("common.save")}
      </Button>

      {message ? (
        <p className="text-xs text-[var(--status-ok-fg)]" role="status">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="text-xs text-[var(--status-bad-fg)]" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

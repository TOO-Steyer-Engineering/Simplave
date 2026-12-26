"use client";
import { NativeSelect } from "@/components/ui/native-select";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { useT } from "@/i18n/useT";
import {
  mergePersistPhase,
  SaveCommitButton,
  useDirtySerialized,
  useSaveFeedback,
} from "@/components/save-state";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";
import { LOCALE_LABEL_KEYS } from "@/i18n/localeLabels";
import { setLocaleAction } from "./actions";

const LOCALE_CODES = Object.keys(LOCALE_LABEL_KEYS);

export function LocaleForm({
  tenantId,
  initialLocale,
  hasSessionLocaleOverride,
  sessionOverrideLang,
}: {
  tenantId?: string;
  initialLocale: string;
  hasSessionLocaleOverride: boolean;
  sessionOverrideLang: string | null;
}) {
  const t = useT();
  const router = useRouter();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [locale, setLocale] = useState(initialLocale);
  const [saving, setSaving] = useState(false);
  const initialSerialized = useMemo(() => JSON.stringify({ locale: initialLocale }), [initialLocale]);
  const currentSerialized = useMemo(() => JSON.stringify({ locale }), [locale]);
  const { phase: basePhase, commitSuccess } = useDirtySerialized(initialSerialized, currentSerialized);
  const buttonPhase = mergePersistPhase(basePhase, saving);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    const res = await setLocaleAction(tenantId, locale);
    setSaving(false);
    if (res.error) {
      showPersistError(`${t("common.error")}: ${res.error}`);
      return;
    }
    commitSuccess();
    showPersistSuccess();
    router.refresh();
  }

  const langUpper = (sessionOverrideLang ?? "").toUpperCase() || "—";

  return (
    <div className="space-y-4">
      {hasSessionLocaleOverride ? (
        <div
          className="rounded-[5px] border border-[var(--status-warn-border)]/90 bg-[var(--status-warn-bg)]/90 px-3 py-2 text-sm text-[var(--status-warn-fg)]"
          role="status"
        >
          {t("settings.sessionOverrideActiveNotice", { lang: langUpper })}
        </div>
      ) : null}

      <p className="text-sm ui-text-secondary">{t("settings.tenantDefaultLanguageIntro")}</p>
      <p className="text-sm ui-text-secondary">{t("settings.topbarSessionOverrideNote")}</p>

      <form onSubmit={handleSubmit} className="max-w-md space-y-4">
        <div className={formDialogFieldStackClass}>
          <Label htmlFor="tenant-default-locale">{t("settings.tenantDefaultLocaleLabel")}</Label>
          <NativeSelect
            id="tenant-default-locale"
            value={locale}
            onChange={(e) => setLocale(e.target.value)}
            className={formDialogControlClass}
          >
            {LOCALE_CODES.map((code) => (
              <option key={code} value={code}>
                {t(LOCALE_LABEL_KEYS[code])}
              </option>
            ))}
          </NativeSelect>
        </div>
        <SaveCommitButton phase={buttonPhase} type="submit" />
      </form>
    </div>
  );
}

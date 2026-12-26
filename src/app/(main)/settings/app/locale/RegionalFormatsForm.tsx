"use client";
import { CurrencyCombobox } from "@/components/system/CurrencyCombobox";
import { NativeSelect } from "@/components/ui/native-select";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Label } from "@/components/ui/label";
import { useLocale, useT } from "@/i18n/useT";
import { listTimezoneSelectOptions } from "@/lib/regional/timezone-options";
import {
  mergePersistPhase,
  SaveCommitButton,
  useDirtySerialized,
  useSaveFeedback,
} from "@/components/save-state";
import { formDialogControlClass, formDialogFieldStackClass } from "@/lib/ui/dialog-form-patterns";
import type { RegionalDateStyle, RegionalTimeStyle } from "@/lib/regional/types";
import { saveRegionalFormatsAction } from "./regional-actions";

const DATE_STYLES: RegionalDateStyle[] = ["short", "medium", "long"];
const TIME_STYLES: RegionalTimeStyle[] = ["short", "medium"];

export function RegionalFormatsForm({
  tenantId,
  initialDefaultCurrency,
  initialDateStyle,
  initialTimeStyle,
  initialTimezone,
}: {
  tenantId?: string;
  initialDefaultCurrency: string;
  initialDateStyle: RegionalDateStyle;
  initialTimeStyle: RegionalTimeStyle;
  initialTimezone: string;
}) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { showPersistSuccess, showPersistError } = useSaveFeedback();
  const [currency, setCurrency] = useState(initialDefaultCurrency);
  const [dateStyle, setDateStyle] = useState<RegionalDateStyle>(initialDateStyle);
  const [timeStyle, setTimeStyle] = useState<RegionalTimeStyle>(initialTimeStyle);
  const [timezone, setTimezone] = useState(initialTimezone);
  const [saving, setSaving] = useState(false);
  const timezones = useMemo(
    () => listTimezoneSelectOptions(timezone, locale),
    [timezone, locale]
  );

  const initialSerialized = useMemo(
    () =>
      JSON.stringify({
        currency: initialDefaultCurrency,
        dateStyle: initialDateStyle,
        timeStyle: initialTimeStyle,
        timezone: initialTimezone,
      }),
    [initialDefaultCurrency, initialDateStyle, initialTimeStyle, initialTimezone]
  );
  const currentSerialized = useMemo(
    () => JSON.stringify({ currency, dateStyle, timeStyle, timezone }),
    [currency, dateStyle, timeStyle, timezone]
  );
  const { phase: basePhase, commitSuccess } = useDirtySerialized(initialSerialized, currentSerialized);
  const buttonPhase = mergePersistPhase(basePhase, saving);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!tenantId) return;
    setSaving(true);
    const res = await saveRegionalFormatsAction({
      tenantId,
      default_currency: currency,
      regional_date_style: dateStyle,
      regional_time_style: timeStyle,
      timezone,
    });
    setSaving(false);
    if (!res.ok) {
      showPersistError(`${t("common.error")}: ${res.error}`);
      return;
    }
    commitSuccess();
    showPersistSuccess();
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <p className="text-sm ui-text-secondary">{t("settings.regionalFormatsForm.intro")}</p>

      <form onSubmit={handleSubmit} className="max-w-3xl space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className={formDialogFieldStackClass}>
            <Label htmlFor="regional-default-currency">
              {t("settings.regionalFormatsForm.currencyLabel")}
            </Label>
            <CurrencyCombobox
              id="regional-default-currency"
              value={currency}
              onChange={setCurrency}
              className={formDialogControlClass}
            />
          </div>

          <div className={formDialogFieldStackClass}>
            <Label htmlFor="regional-date-style">
              {t("settings.regionalFormatsForm.dateStyleLabel")}
            </Label>
            <NativeSelect
              id="regional-date-style"
              value={dateStyle}
              onChange={(e) => setDateStyle(e.target.value as RegionalDateStyle)}
              className={formDialogControlClass}
            >
              {DATE_STYLES.map((s) => (
                <option key={s} value={s}>
                  {t(`settings.regionalFormatsForm.dateStyle.${s}`)}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className={formDialogFieldStackClass}>
            <Label htmlFor="regional-time-style">
              {t("settings.regionalFormatsForm.timeStyleLabel")}
            </Label>
            <NativeSelect
              id="regional-time-style"
              value={timeStyle}
              onChange={(e) => setTimeStyle(e.target.value as RegionalTimeStyle)}
              className={formDialogControlClass}
            >
              {TIME_STYLES.map((s) => (
                <option key={s} value={s}>
                  {t(`settings.regionalFormatsForm.timeStyle.${s}`)}
                </option>
              ))}
            </NativeSelect>
          </div>

          <div className={formDialogFieldStackClass}>
            <Label htmlFor="regional-timezone">
              {t("settings.regionalFormatsForm.timezoneLabel")}
            </Label>
            <NativeSelect
              id="regional-timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className={formDialogControlClass}
            >
              {timezones.map((tz) => (
                <option key={tz.id} value={tz.id}>
                  {tz.label}
                </option>
              ))}
            </NativeSelect>
            <p className="text-xs ui-text-secondary">
              {t("settings.regionalFormatsForm.timezoneHint")}
            </p>
          </div>
        </div>

        <SaveCommitButton phase={buttonPhase} type="submit" />
      </form>
    </div>
  );
}

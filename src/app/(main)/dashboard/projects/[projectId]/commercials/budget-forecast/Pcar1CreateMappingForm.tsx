"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";

import { useState } from "react";
import { useT } from "@/i18n/useT";
import { CurrencyCombobox, useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import { createPcar1MappingAction } from "./pcar1-mapping-actions";

export type SystemPlanningTypeOption = {
  id: string;
  code: string;
  label_default: string;
};

type Props = {
  projectId: string;
  returnQuery: string;
  canEdit: boolean;
  systemTypes: SystemPlanningTypeOption[];
};

export function Pcar1CreateMappingForm({ projectId, returnQuery, canEdit, systemTypes }: Props) {
  const t = useT();
  const [scope, setScope] = useState<"project_default" | "system_planning_type">("project_default");
  const defaultCurrency = useDefaultCurrencyCode();
  const [currencyCode, setCurrencyCode] = useState(defaultCurrency);

  if (!canEdit) {
    return (
      <p className="mt-4 text-xs text-[var(--shell-text-muted)]">{t("projectCostForecast.pcar1CreateMappingReadonlyHint")}</p>
    );
  }

  return (
    <div className="mt-6 rounded-lg border border-[var(--theme-brand-callout-border)]/70 bg-[var(--theme-brand-callout-bg)]/40 p-3 dark:border-[var(--theme-brand-primary)]/50 dark:bg-[var(--theme-tint)]/25">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("projectCostForecast.pcar1CreateMappingTitle")}</h3>
      <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingIntro")}</p>
      <form action={createPcar1MappingAction} className="mt-3 grid grid-cols-1 gap-2 text-sm md:grid-cols-2 lg:grid-cols-3">
        <input type="hidden" name="projectId" value={projectId} />
        <input type="hidden" name="returnQuery" value={returnQuery} />
        <label className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
          <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingScope")}</span>
          <NativeSelect
            name="mappingScope"
            value={scope}
            onChange={(e) => setScope(e.target.value as "project_default" | "system_planning_type")}
            className="rounded-lg border border-input px-2 py-1.5 dark:bg-gray-800"
          >
            <option value="project_default">{t("projectCostForecast.pcar1CreateMappingScope_project_default")}</option>
            <option value="system_planning_type">{t("projectCostForecast.pcar1CreateMappingScope_system_planning_type")}</option>
          </NativeSelect>
        </label>
        {scope === "system_planning_type" ? (
          <label className="flex flex-col gap-1 md:col-span-2">
            <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingSystemType")}</span>
            <NativeSelect
              name="systemTypeId"
              required
              defaultValue=""
            >
              <option value="" disabled>
                {t("projectCostForecast.pcar1CreateMappingSystemTypePlaceholder")}
              </option>
              {systemTypes.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label_default} ({st.code})
                </option>
              ))}
            </NativeSelect>
          </label>
        ) : (
          <input type="hidden" name="systemTypeId" value="" />
        )}
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingCurrency")}</span>
          <CurrencyCombobox
            name="currencyCode"
            value={currencyCode}
            onChange={setCurrencyCode}
            className="w-full"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingRatePerDay")}</span>
          <Input
            name="ratePerDay"
            type="text"
            inputMode="decimal"
            required className="w-full"
           />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingRatePerHourOptional")}</span>
          <Input name="ratePerHour" type="text" inputMode="decimal" className="w-full"  />
        </label>
        <label className="flex flex-col gap-1 md:col-span-2 lg:col-span-3">
          <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1CreateMappingNote")}</span>
          <Input name="note" type="text" className="w-full"  />
        </label>
        <div className="md:col-span-2 lg:col-span-3">
          <Button variant="outline" size="sm" type="submit">
            {t("projectCostForecast.pcar1CreateMappingSubmit")}
          </Button>
        </div>
      </form>
    </div>
  );
}

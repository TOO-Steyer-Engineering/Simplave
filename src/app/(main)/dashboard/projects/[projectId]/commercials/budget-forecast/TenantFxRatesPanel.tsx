"use client";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";

import { useState } from "react";
import { CurrencyCombobox, useDefaultCurrencyCode } from "@/components/system/CurrencyCombobox";
import { useT } from "@/i18n/useT";
import type { TenantForecastExchangeRateRow } from "@/lib/projects/tenant-forecast-exchange-rates-read-model";
import { insertTenantForecastFxRateAction } from "./tenant-fx-actions";

type Props = {
  projectId: string;
  returnQuery: string;
  canEdit: boolean;
  rows: TenantForecastExchangeRateRow[];
  loadError: string | null;
};

export function TenantFxRatesPanel({ projectId, returnQuery, canEdit, rows, loadError }: Props) {
  const t = useT();
  const defaultCurrency = useDefaultCurrencyCode();
  const [fromCurrency, setFromCurrency] = useState(defaultCurrency);
  const [toCurrency, setToCurrency] = useState(defaultCurrency);

  return (
    <div className="mt-6 rounded-lg border border-[var(--theme-brand-callout-border)]/70 bg-[var(--theme-brand-callout-bg)]/40 p-3 dark:border-[var(--theme-brand-primary)]/50 dark:bg-[var(--theme-tint)]/20">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("projectCostForecast.tenantFxPanelTitle")}</h3>
      <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.tenantFxPanelIntro")}</p>
      {loadError ? (
        <p className="mt-2 text-sm text-[var(--status-bad-fg)]" role="alert">
          {t("projectCostForecast.tenantFxLoadError", { message: loadError })}
        </p>
      ) : null}
      {rows.length === 0 && !loadError ? (
        <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{t("projectCostForecast.tenantFxEmpty")}</p>
      ) : null}
      {rows.length > 0 ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--shell-border-subtle)] text-[var(--shell-text-muted)]">
                <th className="py-2 pr-2 font-medium">{t("projectCostForecast.tenantFxColFrom")}</th>
                <th className="py-2 pr-2 font-medium">{t("projectCostForecast.tenantFxColTo")}</th>
                <th className="py-2 pr-2 font-medium">{t("projectCostForecast.tenantFxColValidFrom")}</th>
                <th className="py-2 pr-2 font-medium">{t("projectCostForecast.tenantFxColRate")}</th>
                <th className="py-2 font-medium">{t("projectCostForecast.tenantFxColSource")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 40).map((r) => (
                <tr key={r.id} className="border-b border-[var(--shell-border-subtle)]">
                  <td className="py-1.5 pr-2 tabular-nums">{r.from_currency}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.to_currency}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.valid_from}</td>
                  <td className="py-1.5 pr-2 tabular-nums">{r.rate}</td>
                  <td className="py-1.5 text-[var(--shell-text-secondary)]">{r.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {canEdit ? (
        <form action={insertTenantForecastFxRateAction} className="mt-4 grid grid-cols-1 gap-2 border-t border-[var(--theme-brand-callout-border)]/60 pt-3 text-sm dark:border-[var(--theme-brand-primary)]/40 md:grid-cols-2 lg:grid-cols-5">
          <input type="hidden" name="projectId" value={projectId} />
          <input type="hidden" name="returnQuery" value={returnQuery} />
          <p className="text-xs font-medium text-[var(--shell-text-primary)] lg:col-span-5">{t("projectCostForecast.tenantFxAddTitle")}</p>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.tenantFxColFrom")}</span>
            <CurrencyCombobox
              name="fromCurrency"
              value={fromCurrency}
              onChange={setFromCurrency}
              className="w-full"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.tenantFxColTo")}</span>
            <CurrencyCombobox
              name="toCurrency"
              value={toCurrency}
              onChange={setToCurrency}
              className="w-full"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.tenantFxColValidFrom")}</span>
            <DatePicker name="validFrom" required />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.tenantFxColRate")}</span>
            <Input name="rate" type="text" inputMode="decimal" required className="w-full"  />
          </label>
          <div className="flex items-end">
            <Button variant="outline" size="sm" type="submit">
              {t("projectCostForecast.tenantFxSubmit")}
            </Button>
          </div>
        </form>
      ) : (
        <p className="mt-3 text-xs text-[var(--shell-text-muted)]">{t("projectCostForecast.tenantFxReadonlyHint")}</p>
      )}
    </div>
  );
}

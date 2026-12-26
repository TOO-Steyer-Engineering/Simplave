"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { useT } from "@/i18n/useT";
import { formatMinorAsRateInput } from "@/lib/projects/pcar1-rate-per-hour-validation";
import { submitPcar1RatePerHourMinor } from "./pcar1-hourly-rate-actions";
import { deletePcar1MappingAction } from "./pcar1-mapping-actions";

export type Pcar1HourlyRateRowProps = {
  id: string;
  mapping_scope: "project_default" | "system_planning_type";
  system_type_id: string | null;
  currency_code: string;
  rate_per_day_minor: string;
  /** Server-formatierter Tagessatz zur Anzeige (Minor → regional). */
  rate_per_day_label: string;
  rate_per_hour_minor: string | null;
};

type Props = {
  projectId: string;
  returnQuery: string;
  rows: Pcar1HourlyRateRowProps[];
  canEdit: boolean;
};

export function Pcar1HourlyRatesEditor({ projectId, returnQuery, rows, canEdit }: Props) {
  const t = useT();

  if (rows.length === 0) {
    return (
      <p className="mt-2 text-sm text-[var(--shell-text-muted)]">{t("projectCostForecast.pcar1HourlyEditorNoRows")}</p>
    );
  }

  return (
    <div className="mt-6 overflow-x-auto">
      <h3 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("projectCostForecast.pcar1HourlyEditorTitle")}</h3>
      <p className="mt-1 text-xs text-[var(--shell-text-secondary)]">{t("projectCostForecast.pcar1HourlyEditorIntro")}</p>
      <table className="mt-3 w-full min-w-[720px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--shell-border-subtle)] text-xs text-[var(--shell-text-muted)]">
            <th className="py-2 pr-3 font-medium">{t("projectCostForecast.assignmentRateMappingColScope")}</th>
            <th className="py-2 pr-3 font-medium">{t("projectCostForecast.assignmentRateMappingColSystemType")}</th>
            <th className="py-2 pr-3 font-medium">{t("projectCostForecast.assignmentRateMappingColCurrency")}</th>
            <th className="py-2 pr-3 font-medium">{t("projectCostForecast.assignmentRateMappingColRatePerDay")}</th>
            <th className="py-2 pr-3 font-medium">{t("projectCostForecast.pcar1HourlyEditorColRatePerHour")}</th>
            {canEdit ? <th className="py-2 font-medium">{t("projectCostForecast.pcar1RowDeleteCol")}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const scopeLabel =
              row.mapping_scope === "project_default"
                ? t("projectCostForecast.assignmentRateMappingScope_project_default")
                : t("projectCostForecast.assignmentRateMappingScope_system_planning_type");
            const minor = row.rate_per_hour_minor == null ? null : BigInt(row.rate_per_hour_minor);
            const displayUnset = minor == null;

            return (
              <tr key={row.id} className="border-b border-[var(--shell-border-subtle)]">
                <td className="py-2 pr-3 text-[var(--shell-text-primary)]">{scopeLabel}</td>
                <td className="py-2 pr-3 font-mono text-xs text-[var(--shell-text-secondary)]">{row.system_type_id ?? "—"}</td>
                <td className="py-2 pr-3 tabular-nums text-[var(--shell-text-primary)]">{row.currency_code}</td>
                <td className="py-2 pr-3 tabular-nums text-[var(--shell-text-primary)]">{row.rate_per_day_label}</td>
                <td className="py-2 pr-3 align-top">
                  {canEdit ? (
                    <form action={submitPcar1RatePerHourMinor} className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="projectId" value={projectId} />
                      <input type="hidden" name="mappingId" value={row.id} />
                      <input type="hidden" name="currencyCode" value={row.currency_code} />
                      <input type="hidden" name="returnQuery" value={returnQuery} />
                      <Input
                        name="ratePerHour"
                        type="text"
                        inputMode="decimal"
                        defaultValue={formatMinorAsRateInput(minor, row.currency_code)}
                        placeholder={t("projectCostForecast.pcar1HourlyEditorPlaceholderUnset")} className="min-w-[8rem] tabular-nums"
                        aria-label={t("projectCostForecast.pcar1HourlyEditorRateInputAria", { currency: row.currency_code })}
                       />
                      <Button variant="outline" size="sm" type="submit">
                        {t("projectCostForecast.pcar1HourlyEditorSave")}
                      </Button>
                    </form>
                  ) : displayUnset ? (
                    <span className="text-[var(--status-warn-fg)]">{t("projectCostForecast.pcar1HourlyEditorUnsetReadonly")}</span>
                  ) : (
                    <span className="tabular-nums text-[var(--shell-text-primary)]">
                      {formatMinorAsRateInput(minor, row.currency_code)} {row.currency_code}
                    </span>
                  )}
                  {displayUnset && canEdit ? (
                    <p className="mt-1 text-xs text-[var(--status-warn-fg)]">{t("projectCostForecast.pcar1HourlyEditorUnsetHint")}</p>
                  ) : null}
                </td>
                {canEdit ? (
                  <td className="py-2 align-top">
                    <form action={deletePcar1MappingAction}>
                      <input type="hidden" name="projectId" value={projectId} />
                      <input type="hidden" name="mappingId" value={row.id} />
                      <input type="hidden" name="returnQuery" value={returnQuery} />
                      <Button variant="destructive" size="sm" type="submit">
                        {t("projectCostForecast.pcar1RowDelete")}
                      </Button>
                    </form>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!canEdit ? <p className="mt-2 text-xs text-[var(--shell-text-muted)]">{t("projectCostForecast.pcar1HourlyEditorReadonlyHint")}</p> : null}
    </div>
  );
}

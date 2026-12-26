"use client";

import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ListBrowseSearch } from "@/components/ui/list-browse-search";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { convertMinorUsingMajorRate, pickTenantFxRate } from "@/lib/projects/project-cost-forecast-fx-conversion";
import type { PlanningAssignmentInputRow } from "@/lib/projects/project-cost-forecast-input-read-model";
import {
  PROJECT_COST_FORECAST_PLANNING_LIST_COL_MIN_WIDTHS,
  PROJECT_COST_FORECAST_PLANNING_LIST_COL_WIDTHS,
  PROJECT_COST_FORECAST_PLANNING_LIST_TABLE_CLASS,
} from "@/lib/projects/project-cost-forecast-ui-patterns";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import type { TenantForecastExchangeRateRow } from "@/lib/projects/tenant-forecast-exchange-rates-read-model";

function formatResolvedHoursDisplay(h: number): string {
  if (Number.isInteger(h)) return String(h);
  return h.toFixed(2).replace(/\.?0+$/, "");
}

function planningHoursStatusLabel(t: (key: string) => string, row: PlanningAssignmentInputRow): string {
  const hr = row.hours_resolution;
  if (hr.kind === "uncovered") return t("projectCostForecast.inputFoundationHoursStatusUncovered");
  return hr.source === "planned_hours"
    ? t("projectCostForecast.inputFoundationHoursStatusPlanned")
    : t("projectCostForecast.inputFoundationHoursStatusTypeDefault");
}

function planningHoursMonetaryStatusLabel(
  t: (key: string) => string,
  row: PlanningAssignmentInputRow,
  primaryCurrency: string
): string {
  const m = row.hours_monetary_resolution;
  const p = primaryCurrency.trim().toUpperCase();
  if (m.kind === "skipped_hours_uncovered") return t("projectCostForecast.hoursMonetaryStatusSkippedHours");
  if (m.kind === "monetary_resolved") {
    if (m.currency_code !== p) return t("projectCostForecast.hoursMonetaryStatusResolvedForeignBase");
    return t("projectCostForecast.hoursMonetaryStatusResolved");
  }
  return t("projectCostForecast.hoursMonetaryStatusMonetaryUncovered");
}

function hoursResolutionBadgeVariant(row: PlanningAssignmentInputRow): "success" | "secondary" {
  return row.hours_resolution.kind === "resolved" ? "success" : "secondary";
}

function monetaryResolutionBadgeVariant(
  row: PlanningAssignmentInputRow,
  primaryCurrency: string
): "success" | "secondary" | "neutral" {
  const m = row.hours_monetary_resolution;
  const p = primaryCurrency.trim().toUpperCase();
  if (m.kind === "monetary_resolved") {
    return m.currency_code === p ? "success" : "secondary";
  }
  if (m.kind === "skipped_hours_uncovered") return "neutral";
  return "secondary";
}

function hoursMonetaryPrimaryFxHint(
  t: (key: string, vars?: Record<string, string | number>) => string,
  fmt: ReturnType<typeof regionalFormatters>,
  row: PlanningAssignmentInputRow,
  primaryCurrency: string,
  fxRows: readonly TenantForecastExchangeRateRow[],
  asOf: string
): string | null {
  const m = row.hours_monetary_resolution;
  if (m.kind !== "monetary_resolved") return null;
  const p = primaryCurrency.trim().toUpperCase();
  if (m.currency_code === p) return null;
  const picked = pickTenantFxRate(fxRows, m.currency_code, p, asOf);
  if (!picked) return t("projectCostForecast.hoursMonetaryFxCellMissing");
  const conv = convertMinorUsingMajorRate(m.cell_minor, m.currency_code, p, picked.rate_major_to_per_from_major);
  return t("projectCostForecast.hoursMonetaryFxCellConvertedHint", {
    amount: fmt.currency(Number(conv), p),
    currency: p,
  });
}

type Props = {
  rows: PlanningAssignmentInputRow[];
  regionalSettings: EffectiveRegionalSettings;
  primaryCurrency: string;
  fxRows: readonly TenantForecastExchangeRateRow[];
  asOfDate: string;
  truncated?: boolean;
  truncatedCap?: number;
};

export function ProjectCostForecastPlanningAssignmentsBrowseTable({
  rows,
  regionalSettings,
  primaryCurrency,
  fxRows,
  asOfDate,
  truncated = false,
  truncatedCap,
}: Props) {
  const t = useT();
  const fmt = regionalFormatters(regionalSettings);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => {
      const hoursLabel = planningHoursStatusLabel(t, row).toLowerCase();
      const monetaryLabel = planningHoursMonetaryStatusLabel(t, row, primaryCurrency).toLowerCase();
      return [
        row.work_date,
        row.employee_label,
        row.planning_type_label,
        row.note,
        hoursLabel,
        monetaryLabel,
      ].some((field) => field?.toLowerCase().includes(q));
    });
  }, [rows, query, t, primaryCurrency]);

  type ColId = keyof typeof PROJECT_COST_FORECAST_PLANNING_LIST_COL_WIDTHS;
  const layout = useListBrowseTableResize(
    "easy-erp:project-cost-forecast-planning",
    PROJECT_COST_FORECAST_PLANNING_LIST_COL_WIDTHS,
    PROJECT_COST_FORECAST_PLANNING_LIST_COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <div className="space-y-4">
      {rows.length > 0 ? (
        <ListBrowseSearch
          value={query}
          onChange={setQuery}
          id="project-cost-forecast-planning-assignments-search"
        />
      ) : null}

      <AppTable
        className={PROJECT_COST_FORECAST_PLANNING_LIST_TABLE_CLASS}
        style={{ minWidth: layout.tableMinWidth }}
      >
        <ListBrowseTableColGroup
          columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
        />
        <AppTableHeader>
          <TableRow>
            <AppTableHead onResizeStart={resize("date")}>
              {t("projectCostForecast.inputFoundationColDate")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("employee")}>
              {t("projectCostForecast.inputFoundationColEmployee")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("type")}>
              {t("projectCostForecast.inputFoundationColType")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("hoursStatus")}>
              {t("projectCostForecast.inputFoundationColHoursStatus")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("resolvedHours")}>
              {t("projectCostForecast.inputFoundationColResolvedHours")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("monetaryStatus")}>
              {t("projectCostForecast.inputFoundationColMonetaryStatus")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("cellAmount")}>
              {t("projectCostForecast.inputFoundationColHoursMonetaryCell")}
            </AppTableHead>
            <AppTableHead onResizeStart={resize("note")}>
              {t("projectCostForecast.inputFoundationColNote")}
            </AppTableHead>
          </TableRow>
        </AppTableHeader>
        <TableBody>
          {filtered.length === 0 ? (
            <AppTableEmptyRow colSpan={layout.colSpan}>
              <p>
                {rows.length === 0
                  ? t("projectCostForecast.inputFoundationEmptyPlanning")
                  : t("common.noData")}
              </p>
            </AppTableEmptyRow>
          ) : (
            filtered.map((row) => {
              const fxCellHint =
                row.hours_monetary_resolution.kind === "monetary_resolved"
                  ? hoursMonetaryPrimaryFxHint(t, fmt, row, primaryCurrency, fxRows, asOfDate)
                  : null;

              return (
                <TableRow key={`${row.planning_entry_id}-${row.work_date}`}>
                  <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                    {fmt.date(row.work_date)}
                  </AppTableCell>
                  <AppTableCell className="font-medium">{row.employee_label}</AppTableCell>
                  <AppTableCell className="text-sm text-muted-foreground">
                    {row.planning_type_label ?? "—"}
                  </AppTableCell>
                  <AppTableCell className="py-2">
                    <Badge
                      variant={hoursResolutionBadgeVariant(row)}
                      className="max-w-full truncate text-[0.65rem]"
                    >
                      {planningHoursStatusLabel(t, row)}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className="text-xs tabular-nums">
                    {row.hours_resolution.kind === "resolved"
                      ? formatResolvedHoursDisplay(row.hours_resolution.hours)
                      : "—"}
                  </AppTableCell>
                  <AppTableCell className="py-2">
                    <Badge
                      variant={monetaryResolutionBadgeVariant(row, primaryCurrency)}
                      className="max-w-full truncate text-[0.65rem]"
                    >
                      {planningHoursMonetaryStatusLabel(t, row, primaryCurrency)}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className="text-right font-mono text-xs tabular-nums">
                    {row.hours_monetary_resolution.kind === "monetary_resolved" ? (
                      <div>
                        <div>
                          {fmt.currency(
                            Number(row.hours_monetary_resolution.cell_minor),
                            row.hours_monetary_resolution.currency_code
                          )}
                        </div>
                        {fxCellHint ? (
                          <p className="mt-1 text-xs font-normal text-muted-foreground">{fxCellHint}</p>
                        ) : null}
                      </div>
                    ) : (
                      "—"
                    )}
                  </AppTableCell>
                  <AppTableCell className="truncate text-sm text-muted-foreground" title={row.note ?? undefined}>
                    {row.note ?? "—"}
                  </AppTableCell>
                </TableRow>
              );
            })
          )}
        </TableBody>
      </AppTable>

      <div className="space-y-1">
        <p className="text-xs text-muted-foreground">
          {filtered.length} {t("projectCostForecast.inputFoundationPlanningTableTitle")}
        </p>
        {truncated && truncatedCap != null ? (
          <p className="text-xs text-muted-foreground">
            {t("projectCostForecast.inputFoundationTruncated", { cap: String(truncatedCap) })}
          </p>
        ) : null}
      </div>
    </div>
  );
}

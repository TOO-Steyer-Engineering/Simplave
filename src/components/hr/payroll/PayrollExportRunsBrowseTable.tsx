"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { FileDown, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableContextRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import {
  PAYROLL_EXPORT_RUN_COL_MIN_WIDTHS,
  PAYROLL_EXPORT_RUN_COL_WIDTHS,
  PAYROLL_LIST_TABLE_CLASS,
} from "@/lib/hr/payroll-ui-patterns";
import { payrollExportRunStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";

export type PayrollExportRunRow = {
  id: string;
  status: string;
  employees_total: number;
  employees_exported: number;
  lines_total: number;
  total_amount: number;
  warnings_count: number;
  errors_count: number;
  created_at: string;
  pay_periods: { year: number; month: number } | null;
  datev_targets: { name: string; program: string } | null;
};

type Props = {
  runs: PayrollExportRunRow[];
  emptyMessage: string;
  displayCurrencyCode: string;
  onDownload: (exportRunId: string, fileType: string) => void;
  periodFilter?: string;
  periodFilterOptions?: { value: string; label: string }[];
  onPeriodFilterChange?: (value: string) => void;
  targetFilter?: string;
  targetFilterOptions?: { value: string; label: string }[];
  onTargetFilterChange?: (value: string) => void;
  statusFilter?: string;
  statusFilterOptions?: { value: string; label: string }[];
  onStatusFilterChange?: (value: string) => void;
  employeesFilter?: string;
  onEmployeesFilterChange?: (value: string) => void;
  rowsFilter?: string;
  onRowsFilterChange?: (value: string) => void;
  amountFilter?: string;
  amountFilterOptions?: { value: string; label: string }[];
  onAmountFilterChange?: (value: string) => void;
  createdFilter?: string;
  createdFilterOptions?: { value: string; label: string }[];
  onCreatedFilterChange?: (value: string) => void;
};

type ColId = keyof typeof PAYROLL_EXPORT_RUN_COL_WIDTHS;

export function PayrollExportRunsBrowseTable({
  runs,
  emptyMessage,
  displayCurrencyCode,
  onDownload,
  periodFilter = "",
  periodFilterOptions = [],
  onPeriodFilterChange,
  targetFilter = "",
  targetFilterOptions = [],
  onTargetFilterChange,
  statusFilter = "",
  statusFilterOptions = [],
  onStatusFilterChange,
  employeesFilter = "",
  onEmployeesFilterChange,
  rowsFilter = "",
  onRowsFilterChange,
  amountFilter = "",
  amountFilterOptions = [],
  onAmountFilterChange,
  createdFilter = "",
  createdFilterOptions = [],
  onCreatedFilterChange,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const base = "dashboard.personnel.hrCore.payroll";

  const layout = useListBrowseTableResize(
    "easy-erp:payroll-export-runs",
    PAYROLL_EXPORT_RUN_COL_WIDTHS,
    PAYROLL_EXPORT_RUN_COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={PAYROLL_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("period")}>
            <AppTableColumnHeader
              title={t(`${base}.exportSection.period`)}
              sortable={false}
              filterValue={periodFilter}
              filterOptions={periodFilterOptions}
              onFilterChange={onPeriodFilterChange}
              filterActive={Boolean(periodFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("target")}>
            <AppTableColumnHeader
              title={t(`${base}.exportSection.target`)}
              sortable={false}
              filterValue={targetFilter}
              filterOptions={targetFilterOptions}
              onFilterChange={onTargetFilterChange}
              filterActive={Boolean(targetFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("status")}>
            <AppTableColumnHeader
              title={t(`${base}.exportSection.status`)}
              sortable={false}
              filterValue={statusFilter}
              filterOptions={statusFilterOptions}
              onFilterChange={onStatusFilterChange}
              filterActive={Boolean(statusFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("employees")} className="text-right">
            <AppTableColumnHeader
              title="MA"
              sortable={false}
              filterActive={Boolean(employeesFilter.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={employeesFilter}
                  onChange={(v) => onEmployeesFilterChange?.(v)}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("rows")} className="text-right">
            <AppTableColumnHeader
              title={t(`${base}.exportSection.rows`)}
              sortable={false}
              filterActive={Boolean(rowsFilter.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={rowsFilter}
                  onChange={(v) => onRowsFilterChange?.(v)}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("amount")} className="text-right">
            <AppTableColumnHeader
              title={t(`${base}.exportSection.amount`)}
              sortable={false}
              filterValue={amountFilter}
              filterOptions={amountFilterOptions}
              onFilterChange={onAmountFilterChange}
              filterActive={Boolean(amountFilter)}
              menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("created")}>
            <AppTableColumnHeader
              title={t(`${base}.exportSection.created`)}
              sortable={false}
              filterValue={createdFilter}
              filterOptions={createdFilterOptions}
              onFilterChange={onCreatedFilterChange}
              filterActive={Boolean(createdFilter)}
              menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("download")}>
            <AppTableColumnHeader title={t(`${base}.exportSection.download`)} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {runs.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          runs.map((r) => {
            const canDownload = r.status === "GENERATED" || r.status === "DELIVERED";
            const rowActions: ListTableRowAction[] = [
              {
                id: "download-datev",
                label: t(`${base}.exportSection.datev`),
                icon: <FileDown className="size-4" aria-hidden />,
                onSelect: () => onDownload(r.id, "DATEV_ASCII"),
                hidden: !canDownload,
              },
              {
                id: "download-report",
                label: t(`${base}.exportSection.report`),
                icon: <FileText className="size-4" aria-hidden />,
                onSelect: () => onDownload(r.id, "CONTROL_REPORT"),
                hidden: !canDownload,
                separatorBefore: true,
              },
            ];

            return (
            <AppTableContextRow key={r.id} contextMenuActions={rowActions}>
              <AppTableCell className="text-sm">
                {r.pay_periods
                  ? `${t(`${base}.monthNames.${r.pay_periods.month}`)} ${r.pay_periods.year}`
                  : "—"}
              </AppTableCell>
              <AppTableCell className="text-sm text-muted-foreground">
                {r.datev_targets ? `${r.datev_targets.name} (${r.datev_targets.program})` : "—"}
              </AppTableCell>
              <AppTableCell className="py-2">
                <Badge
                  variant={payrollExportRunStatusBadgeVariant(r.status)}
                  className="max-w-full truncate text-[0.65rem]"
                >
                  {t(`${base}.exportSection.exportRunStatusLabels.${r.status}`) || r.status}
                </Badge>
                {r.warnings_count > 0 ? (
                  <span className="ml-1 text-xs text-[var(--status-warn-fg)]">{r.warnings_count}W</span>
                ) : null}
                {r.errors_count > 0 ? (
                  <span className="ml-1 text-xs text-destructive">{r.errors_count}E</span>
                ) : null}
              </AppTableCell>
              <AppTableCell className="text-right text-xs tabular-nums">
                {r.employees_exported}/{r.employees_total}
              </AppTableCell>
              <AppTableCell className="text-right text-xs tabular-nums">{r.lines_total}</AppTableCell>
              <AppTableCell className="text-right text-xs font-medium tabular-nums">
                {r.total_amount != null
                  ? fmt.currency(Math.round(r.total_amount * 100), displayCurrencyCode)
                  : "—"}
              </AppTableCell>
              <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                {fmt.date(r.created_at)}
              </AppTableCell>
              <AppTableCell>
                {r.status === "GENERATED" || r.status === "DELIVERED" ? (
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onDownload(r.id, "DATEV_ASCII")}
                      aria-label={t(`${base}.exportSection.datev`)}
                      title={t(`${base}.exportSection.datev`)}
                    >
                      <FileDown className="size-4" aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onDownload(r.id, "CONTROL_REPORT")}
                      aria-label={t(`${base}.exportSection.report`)}
                      title={t(`${base}.exportSection.report`)}
                    >
                      <FileText className="size-4" aria-hidden />
                    </Button>
                  </div>
                ) : null}
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

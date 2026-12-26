"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { Users } from "lucide-react";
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
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { useT } from "@/i18n/useT";
import {
  PAYROLL_LIST_TABLE_CLASS,
  PAYROLL_PERIOD_LIST_COL_MIN_WIDTHS,
  PAYROLL_PERIOD_LIST_COL_WIDTHS,
} from "@/lib/hr/payroll-ui-patterns";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { payrollPeriodStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import { cn } from "@/lib/utils";

export type PayrollPeriodRow = {
  id: string;
  year: number;
  month: number;
  status: string;
  cutoff_date: string | null;
};

type Props = {
  periods: PayrollPeriodRow[];
  emptyMessage: string;
  onOpenView: (period: PayrollPeriodRow) => void;
  onOpenEmployeeData: (period: PayrollPeriodRow) => void;
  selectedPeriodId?: string | null;
  yearFilter?: string;
  yearFilterOptions?: { value: string; label: string }[];
  onYearFilterChange?: (value: string) => void;
  idFilter?: string;
  onIdFilterChange?: (value: string) => void;
  cutoffFilter?: string;
  cutoffFilterOptions?: { value: string; label: string }[];
  onCutoffFilterChange?: (value: string) => void;
  statusFilter?: string;
  statusFilterOptions?: { value: string; label: string }[];
  onStatusFilterChange?: (value: string) => void;
};

type ColId = keyof typeof PAYROLL_PERIOD_LIST_COL_WIDTHS;

export function PayrollPeriodsBrowseTable({
  periods,
  emptyMessage,
  onOpenView,
  onOpenEmployeeData,
  selectedPeriodId = null,
  yearFilter = "",
  yearFilterOptions = [],
  onYearFilterChange,
  idFilter = "",
  onIdFilterChange,
  cutoffFilter = "",
  cutoffFilterOptions = [],
  onCutoffFilterChange,
  statusFilter = "",
  statusFilterOptions = [],
  onStatusFilterChange,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const base = "dashboard.personnel.hrCore.payroll";

  const layout = useListBrowseTableResize(
    "easy-erp:payroll-periods",
    PAYROLL_PERIOD_LIST_COL_WIDTHS,
    PAYROLL_PERIOD_LIST_COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={PAYROLL_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("id")}>
            <AppTableColumnHeader
              title={t("common.id")}
              sortable={false}
              filterActive={Boolean(idFilter.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={idFilter}
                  onChange={(v) => onIdFilterChange?.(v)}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader
              title={t(`${base}.periodsSection.period`)}
              sortable={false}
              filterValue={yearFilter}
              filterOptions={yearFilterOptions}
              onFilterChange={onYearFilterChange}
              filterActive={Boolean(yearFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("cutoff")}>
            <AppTableColumnHeader
              title={t(`${base}.periodsSection.cutoff`)}
              sortable={false}
              filterValue={cutoffFilter}
              filterOptions={cutoffFilterOptions}
              onFilterChange={onCutoffFilterChange}
              filterActive={Boolean(cutoffFilter)}
              menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("status")}>
            <AppTableColumnHeader
              title={t("common.status")}
              sortable={false}
              filterValue={statusFilter}
              filterOptions={statusFilterOptions}
              onFilterChange={onStatusFilterChange}
              filterActive={Boolean(statusFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {periods.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          periods.map((p) => {
            const periodLabel = `${t(`${base}.monthNames.${p.month}`)} ${p.year}`;
            const periodId = `${p.year}-${String(p.month).padStart(2, "0")}`;
            const statusLabel = t(`${base}.statusLabels.${p.status}`) || p.status;
            const rowActions: ListTableRowAction[] = [
              {
                id: "open-view",
                label: t("common.details"),
                onSelect: () => onOpenView(p),
              },
              {
                id: "employee-data",
                label: t("projects.list.open"),
                icon: <Users className="size-4" aria-hidden />,
                onSelect: () => onOpenEmployeeData(p),
                separatorBefore: true,
              },
            ];
            const openEmployeeData = () => onOpenEmployeeData(p);

            return (
              <AppTableContextRow
                key={p.id}
                className={cn(
                  "cursor-pointer",
                  selectedPeriodId === p.id && "bg-muted/40",
                )}
                onClick={(e) => {
                  if ((e.target as HTMLElement).closest("button")) return;
                  openEmployeeData();
                }}
                contextMenuActions={rowActions}
              >
                <AppTableCell className="font-mono text-xs text-muted-foreground">
                  {periodId}
                </AppTableCell>
                <AppTableCell className={listTableNameCellCol()}>
                  <ListTablePrimaryLink label={periodLabel} onClick={openEmployeeData} />
                </AppTableCell>
                <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                  {p.cutoff_date ? fmt.date(p.cutoff_date) : "—"}
                </AppTableCell>
                <AppTableCell className="py-2">
                  <Badge
                    variant={payrollPeriodStatusBadgeVariant(p.status)}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {statusLabel}
                  </Badge>
                </AppTableCell>
                <AppTableCell className="py-2">
                  <div className="flex flex-nowrap gap-0.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={openEmployeeData}
                      aria-label={t("projects.list.open")}
                      title={t("projects.list.open")}
                    >
                      <Users className="size-4" aria-hidden />
                    </Button>
                  </div>
                </AppTableCell>
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

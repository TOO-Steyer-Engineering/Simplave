"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { buttonClasses } from "@/components/ui/button-classes";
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
import { useT } from "@/i18n/useT";
import {
  PAYROLL_LIST_TABLE_CLASS,
  PAYROLL_PERIOD_EMPLOYEE_COL_MIN_WIDTHS,
  PAYROLL_PERIOD_EMPLOYEE_COL_WIDTHS,
} from "@/lib/hr/payroll-ui-patterns";
import { payrollInputStateBadgeVariant } from "@/lib/ui/status-badge-variants";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";

export type PayrollPeriodEmployeeRow = {
  inputId: string;
  employeeId: string;
  employeeLabel: string;
  employeeNumber?: string | null;
  state: string;
  lineCount: number;
};

type Props = {
  rows: PayrollPeriodEmployeeRow[];
  emptyMessage: string;
  selectedEmployeeId: string;
  onSelectEmployee: (employeeId: string) => void;
};

type ColId = keyof typeof PAYROLL_PERIOD_EMPLOYEE_COL_WIDTHS;

export function PayrollPeriodEmployeesBrowseTable({
  rows,
  emptyMessage,
  selectedEmployeeId,
  onSelectEmployee,
}: Props) {
  const t = useT();
  const base = "dashboard.personnel.hrCore.payroll";

  const layout = useListBrowseTableResize(
    "easy-erp:payroll-period-employees",
    PAYROLL_PERIOD_EMPLOYEE_COL_WIDTHS,
    PAYROLL_PERIOD_EMPLOYEE_COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={PAYROLL_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("employee")}>{t(`${base}.table.employee`)}</AppTableHead>
          <AppTableHead onResizeStart={resize("status")}>{t("common.status")}</AppTableHead>
          <AppTableHead onResizeStart={resize("rows")} className="text-right">
            {t(`${base}.table.rows`)}
          </AppTableHead>
          <AppTableHead onResizeStart={resize("actions")}>{t("common.actions")}</AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {rows.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          rows.map((row) => {
            const isSelected = selectedEmployeeId === row.employeeId;
            const rowActions: ListTableRowAction[] = [
              {
                id: "select",
                label: isSelected
                  ? t(`${base}.periodsSection.close`)
                  : t(`${base}.periodsSection.detailsEdit`),
                onSelect: () => onSelectEmployee(isSelected ? "" : row.employeeId),
              },
            ];
            return (
              <AppTableContextRow
                key={row.inputId}
                className={isSelected ? "bg-muted/40" : undefined}
                contextMenuActions={rowActions}
              >
                <AppTableCell className="font-medium">
                  {row.employeeLabel}
                  {row.employeeNumber ? (
                    <span className="ml-1 text-xs text-muted-foreground">#{row.employeeNumber}</span>
                  ) : null}
                </AppTableCell>
                <AppTableCell className="py-2">
                  <Badge
                    variant={payrollInputStateBadgeVariant(row.state)}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {t(`${base}.inputStateLabels.${row.state}`) || row.state}
                  </Badge>
                </AppTableCell>
                <AppTableCell className="text-right text-xs tabular-nums">{row.lineCount}</AppTableCell>
                <AppTableCell>
                  <div className="flex flex-nowrap gap-0.5">
                    <button
                      type="button"
                      className={buttonClasses({ variant: "secondary", size: "xs" })}
                      onClick={() =>
                        onSelectEmployee(isSelected ? "" : row.employeeId)
                      }
                    >
                      {isSelected
                        ? t(`${base}.periodsSection.close`)
                        : t(`${base}.periodsSection.detailsEdit`)}
                    </button>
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

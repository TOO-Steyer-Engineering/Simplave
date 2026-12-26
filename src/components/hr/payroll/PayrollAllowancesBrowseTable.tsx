"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { useT } from "@/i18n/useT";
import {
  PAYROLL_ALLOWANCE_LIST_COL_MIN_WIDTHS,
  PAYROLL_ALLOWANCE_LIST_COL_WIDTHS,
  PAYROLL_LIST_TABLE_CLASS,
} from "@/lib/hr/payroll-ui-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";

export type PayrollAllowanceRow = {
  id: string;
  type: string;
  name: string;
  amount: number;
  is_taxable: boolean;
  is_sv_relevant: boolean;
  employees?: { first_name: string | null; last_name: string | null };
};

type Props = {
  allowances: PayrollAllowanceRow[];
  emptyMessage: string;
  displayCurrencyCode: string;
  employeeFilter?: string;
  employeeFilterOptions?: { value: string; label: string }[];
  onEmployeeFilterChange?: (value: string) => void;
  typeFilter?: string;
  typeFilterOptions?: { value: string; label: string }[];
  onTypeFilterChange?: (value: string) => void;
  taxableFilter?: string;
  onTaxableFilterChange?: (value: string) => void;
  svFilter?: string;
  onSvFilterChange?: (value: string) => void;
  amountFilter?: string;
  amountFilterOptions?: { value: string; label: string }[];
  onAmountFilterChange?: (value: string) => void;
};

type ColId = keyof typeof PAYROLL_ALLOWANCE_LIST_COL_WIDTHS;

export function PayrollAllowancesBrowseTable({
  allowances,
  emptyMessage,
  displayCurrencyCode,
  employeeFilter = "",
  employeeFilterOptions = [],
  onEmployeeFilterChange,
  typeFilter = "",
  typeFilterOptions = [],
  onTypeFilterChange,
  taxableFilter = "",
  onTaxableFilterChange,
  svFilter = "",
  onSvFilterChange,
  amountFilter = "",
  amountFilterOptions = [],
  onAmountFilterChange,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const base = "dashboard.personnel.hrCore.payroll";

  const layout = useListBrowseTableResize(
    "easy-erp:payroll-allowances",
    PAYROLL_ALLOWANCE_LIST_COL_WIDTHS,
    PAYROLL_ALLOWANCE_LIST_COL_MIN_WIDTHS,
  );
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const yesNoOptions = [
    { value: "", label: t("projects.list.statusAll") },
    { value: "yes", label: t("common.yes") },
    { value: "no", label: t("common.no") },
  ];

  return (
    <AppTable className={PAYROLL_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("employee")}>
            <AppTableColumnHeader
              title={t(`${base}.allowances.table.employee`)}
              sortable={false}
              filterValue={employeeFilter}
              filterOptions={employeeFilterOptions}
              onFilterChange={onEmployeeFilterChange}
              filterActive={Boolean(employeeFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("type")}>
            <AppTableColumnHeader
              title={t(`${base}.allowances.table.type`)}
              sortable={false}
              filterValue={typeFilter}
              filterOptions={typeFilterOptions}
              onFilterChange={onTypeFilterChange}
              filterActive={Boolean(typeFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("label")}>
            <AppTableColumnHeader
              title={t(`${base}.allowances.table.label`)}
              sortable={false}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("amount")} className="text-right">
            <AppTableColumnHeader
              title={t(`${base}.allowances.table.amount`)}
              sortable={false}
              filterValue={amountFilter}
              filterOptions={amountFilterOptions}
              onFilterChange={onAmountFilterChange}
              filterActive={Boolean(amountFilter)}
              menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("taxable")} className="text-center">
            <AppTableColumnHeader
              title={t(`${base}.allowances.table.taxable`)}
              sortable={false}
              filterValue={taxableFilter}
              filterOptions={yesNoOptions}
              onFilterChange={onTaxableFilterChange}
              filterActive={Boolean(taxableFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("sv")} className="text-center">
            <AppTableColumnHeader
              title={t(`${base}.allowances.table.svRelevant`)}
              sortable={false}
              filterValue={svFilter}
              filterOptions={yesNoOptions}
              onFilterChange={onSvFilterChange}
              filterActive={Boolean(svFilter)}
            />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {allowances.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          allowances.map((a) => {
            const employeeName = a.employees
              ? `${a.employees.first_name ?? ""} ${a.employees.last_name ?? ""}`.trim() || "—"
              : "—";
            return (
              <TableRow key={a.id}>
                <AppTableCell className="font-medium">{employeeName}</AppTableCell>
                <AppTableCell>
                  <Badge variant="secondary" className="text-[0.65rem]">{a.type}</Badge>
                </AppTableCell>
                <AppTableCell>{a.name}</AppTableCell>
                <AppTableCell className="text-right text-xs font-medium tabular-nums">
                  {fmt.currency(Math.round(a.amount * 100), displayCurrencyCode)}
                </AppTableCell>
                <AppTableCell className="text-center text-xs">
                  {a.is_taxable ? "✓" : "—"}
                </AppTableCell>
                <AppTableCell className="text-center text-xs">
                  {a.is_sv_relevant ? "✓" : "—"}
                </AppTableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

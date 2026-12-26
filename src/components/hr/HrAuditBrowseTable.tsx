"use client";

import Link from "next/link";
import type { PointerEvent as ReactPointerEvent } from "react";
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
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";

export type HrAuditBrowseRow = {
  id: string;
  entity_type: string;
  entity_id: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  changed_at: string;
};

export type HrAuditBrowseHeaderControls = {
  employee: string;
  entityType: string;
  field: string;
  from: string;
  to: string;
  employeeOptions: { value: string; label: string }[];
  entityTypeOptions: { value: string; label: string }[];
  onEmployeeChange: (value: string) => void;
  onEntityTypeChange: (value: string) => void;
  onFieldChange: (value: string) => void;
  onFromChange: (value: string) => void;
  onToChange: (value: string) => void;
};

const COL_WIDTHS = {
  timestamp: 148,
  employee: 160,
  scope: 120,
  field: 140,
  old: 120,
  newValue: 120,
  changedBy: 120,
} as const;

const COL_MIN_WIDTHS = {
  timestamp: 120,
  employee: 120,
  scope: 96,
  field: 100,
  old: 96,
  newValue: 96,
  changedBy: 96,
} as const;

type ColId = keyof typeof COL_WIDTHS;

type Props = {
  logs: HrAuditBrowseRow[];
  emptyMessage: string;
  employeeMap: Record<string, string>;
  userMap: Record<string, string>;
  getEntityTypeLabel: (type: string) => string;
  getFieldLabel: (field: string) => string;
  headerControls: HrAuditBrowseHeaderControls;
};

export function HrAuditBrowseTable({
  logs,
  emptyMessage,
  employeeMap,
  userMap,
  getEntityTypeLabel,
  getFieldLabel,
  headerControls,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();

  const layout = useListBrowseTableResize("easy-erp:hr-audit", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const allLabel = t("dashboard.personnel.hrCore.audit.filters.all");

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("timestamp")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.timestamp")}
              sortable={false}
              filterActive={Boolean(headerControls.from || headerControls.to)}
              filterPanel={
                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label className="text-xs font-normal text-muted-foreground">
                      {t("dashboard.personnel.hrCore.audit.filters.from")}
                    </Label>
                    <DatePicker
                      className="w-full [&_input]:h-8 [&_input]:text-xs"
                      value={headerControls.from}
                      onChange={headerControls.onFromChange}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs font-normal text-muted-foreground">
                      {t("dashboard.personnel.hrCore.audit.filters.to")}
                    </Label>
                    <DatePicker
                      className="w-full [&_input]:h-8 [&_input]:text-xs"
                      value={headerControls.to}
                      onChange={headerControls.onToChange}
                    />
                  </div>
                </div>
              }
              menuContentClassName="min-w-52"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("employee")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.employee")}
              sortable={false}
              filterValue={headerControls.employee}
              filterOptions={[{ value: "", label: allLabel }, ...headerControls.employeeOptions]}
              onFilterChange={headerControls.onEmployeeChange}
              filterActive={Boolean(headerControls.employee)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("scope")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.scope")}
              sortable={false}
              filterValue={headerControls.entityType}
              filterOptions={[{ value: "", label: allLabel }, ...headerControls.entityTypeOptions]}
              onFilterChange={headerControls.onEntityTypeChange}
              filterActive={Boolean(headerControls.entityType)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("field")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.field")}
              sortable={false}
              filterActive={Boolean(headerControls.field)}
              filterPanel={
                <Input
                  value={headerControls.field}
                  onChange={(e) => headerControls.onFieldChange(e.target.value)}
                  placeholder={t("dashboard.personnel.hrCore.audit.placeholder.fieldExample")}
                  className="h-8 text-xs"
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("old")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.old")}
              sortable={false}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("newValue")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.new")}
              sortable={false}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("changedBy")}>
            <AppTableColumnHeader
              title={t("dashboard.personnel.hrCore.audit.table.changedBy")}
              sortable={false}
            />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {logs.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          logs.map((log) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "open-employee",
                label: employeeMap[log.entity_id] || log.entity_id.slice(0, 8),
                onSelect: () => {
                  window.location.href = Routes.hr.employee(log.entity_id);
                },
              },
            ];

            return (
            <AppTableContextRow key={log.id} contextMenuActions={rowActions}>
              <AppTableCell className="whitespace-nowrap">
                {fmt.dateTime(log.changed_at)}
              </AppTableCell>
              <AppTableCell>
                <Link href={Routes.hr.employee(log.entity_id)} className="ui-link">
                  {employeeMap[log.entity_id] || log.entity_id.slice(0, 8)}
                </Link>
              </AppTableCell>
              <AppTableCell>
                <span className="rounded bg-muted px-2 py-0.5 text-xs">
                  {getEntityTypeLabel(log.entity_type || "employee")}
                </span>
              </AppTableCell>
              <AppTableCell>{getFieldLabel(log.field_name)}</AppTableCell>
              <AppTableCell>
                {log.old_value ? (
                  <span className="rounded bg-[var(--status-bad-bg)] px-1 text-[var(--status-bad-fg)]">
                    {log.old_value}
                  </span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </AppTableCell>
              <AppTableCell>
                {log.new_value ? (
                  <span className="rounded bg-[var(--status-ok-bg)] px-1 text-[var(--status-ok-fg)]">
                    {log.new_value}
                  </span>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </AppTableCell>
              <AppTableCell className="text-muted-foreground">
                {log.changed_by ? userMap[log.changed_by] || "System" : "System"}
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

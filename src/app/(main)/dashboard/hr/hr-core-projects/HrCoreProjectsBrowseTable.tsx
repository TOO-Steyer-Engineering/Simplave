"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buttonClasses } from "@/components/ui/button-classes";
import { NativeSelect } from "@/components/ui/native-select";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { projectStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { updateHrCoreProjectStatus } from "./actions";
import type { HrCoreProjectRow } from "./types";
import { HR_CORE_PROJECTS_BASE } from "./types";

const COL_WIDTHS = {
  code: 96,
  name: 180,
  customer: 140,
  status: 108,
  hours: 88,
  budget: 120,
  period: 140,
  actions: 160,
} as const;

const COL_MIN_WIDTHS = {
  code: 72,
  name: 120,
  customer: 96,
  status: 88,
  hours: 72,
  budget: 96,
  period: 108,
  actions: 140,
} as const;

type ColId = keyof typeof COL_WIDTHS;

type Props = {
  projects: HrCoreProjectRow[];
  hoursMap: Record<string, number>;
  emptyMessage: string;
  statusFilter: string;
  statusFilterOptions: { value: string; label: string }[];
  onStatusFilterChange: (value: string) => void;
};

function getStatusLabel(status: string, t: (k: string) => string): string {
  const P = `${HR_CORE_PROJECTS_BASE}.status`;
  switch (status) {
    case "ACTIVE":
      return t(`${P}.active`);
    case "COMPLETED":
      return t(`${P}.completed`);
    case "ON_HOLD":
      return t(`${P}.paused`);
    case "CANCELLED":
      return t(`${P}.cancelled`);
    default:
      return status;
  }
}

export function HrCoreProjectsBrowseTable({
  projects,
  hoursMap,
  emptyMessage,
  statusFilter,
  statusFilterOptions,
  onStatusFilterChange,
}: Props) {
  const t = useT();
  const BASE = HR_CORE_PROJECTS_BASE;

  const layout = useListBrowseTableResize("easy-erp:hr-core-projects", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.columnIds, (id) => layout.getWidth(id as ColId))}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("code")}>
            <AppTableColumnHeader title={t(`${BASE}.table.code`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader title={t("common.name")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("customer")}>
            <AppTableColumnHeader title={t(`${BASE}.table.customer`)} sortable={false} />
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
          <AppTableHead onResizeStart={resize("hours")}>
            <AppTableColumnHeader title={t(`${BASE}.table.hours`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("budget")}>
            <AppTableColumnHeader title={t(`${BASE}.table.budget`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("period")}>
            <AppTableColumnHeader title={t(`${BASE}.table.period`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t(`${BASE}.table.action`)} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {projects.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          projects.map((p) => {
            const bookedHours = hoursMap[p.id] ?? 0;
            const budgetPercent = p.budget_hours ? (bookedHours / p.budget_hours) * 100 : 0;
            return (
              <TableRow key={p.id}>
                <AppTableCell className="font-medium">{p.code}</AppTableCell>
                <AppTableCell className={listTableNameCellCol()}>{p.name}</AppTableCell>
                <AppTableCell className="text-muted-foreground">{p.customer_name || "—"}</AppTableCell>
                <AppTableCell>
                  <Badge variant={projectStatusBadgeVariant(p.status)} className="text-[0.65rem]">
                    {getStatusLabel(p.status, t)}
                  </Badge>
                </AppTableCell>
                <AppTableCell>
                  <span className={budgetPercent > 100 ? "font-medium text-[var(--status-bad-fg)]" : ""}>
                    {bookedHours.toFixed(1)}
                  </span>
                </AppTableCell>
                <AppTableCell className="text-muted-foreground">
                  {p.budget_hours ? (
                    <div>
                      {p.budget_hours} Std.
                      <div className="mt-1 h-1.5 w-20 rounded bg-[var(--shell-muted-bg)]">
                        <div
                          className={`h-full rounded ${
                            budgetPercent > 100
                              ? "bg-[var(--status-bad)]"
                              : budgetPercent > 80
                                ? "bg-[var(--status-warn)]"
                                : "bg-[var(--status-ok)]"
                          }`}
                          style={{ width: `${Math.min(budgetPercent, 100)}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    "—"
                  )}
                </AppTableCell>
                <AppTableCell className="text-xs text-muted-foreground">
                  {p.start_date || "—"} – {p.end_date || "—"}
                </AppTableCell>
                <AppTableCell>
                  <form action={updateHrCoreProjectStatus} className="flex gap-1">
                    <input type="hidden" name="project_id" value={p.id} />
                    <NativeSelect name="status" defaultValue={p.status}>
                      <option value="ACTIVE">{t(`${BASE}.filters.active`)}</option>
                      <option value="COMPLETED">{t(`${BASE}.filters.completed`)}</option>
                      <option value="ON_HOLD">{t(`${BASE}.filters.paused`)}</option>
                      <option value="CANCELLED">{t(`${BASE}.filters.cancelled`)}</option>
                    </NativeSelect>
                    <button
                      type="submit"
                      className={buttonClasses({ variant: "outline", size: "sm", className: "text-xs" })}
                    >
                      OK
                    </button>
                  </form>
                </AppTableCell>
              </TableRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

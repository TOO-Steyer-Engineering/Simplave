"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import {
  AppTable,
  AppTableCell,
  AppTableContextRow,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { Badge } from "@/components/ui/badge";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { toggleCostCenterActive } from "@/app/(main)/company/cost-centers/actions";
import { formatCostCenterOptionLabel, type CostCenterListRow } from "@/lib/cost-centers/types";
import { listBrowseTableColGroup, type ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableCellCol, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

export type CostCenterBrowseColumnId = "code" | "name" | "description" | "status" | "actions";

type Props = {
  costCenters: CostCenterListRow[];
  emptyMessage: string;
  layout: ListBrowseTableLayout<CostCenterBrowseColumnId>;
  statusFilter: string;
  statusFilterOptions: { value: string; label: string }[];
  onStatusFilterChange: (value: string) => void;
};

export function CostCentersBrowseTable({
  costCenters,
  emptyMessage,
  layout,
  statusFilter,
  statusFilterOptions,
  onStatusFilterChange,
}: Props) {
  const t = useT();

  const resize = (id: CostCenterBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as CostCenterBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("code") ? (
            <AppTableHead onResizeStart={resize("code")}>
              <AppTableColumnHeader title={t("org.code")} sortable={false} />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader title={t("org.costCenters")} sortable={false} />
          </AppTableHead>
          {layout.isColumnVisible("description") ? (
            <AppTableHead onResizeStart={resize("description")}>
              <AppTableColumnHeader title={t("common.description")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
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
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {costCenters.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          costCenters.map((row) => {
            const toggleFormId = `cost-center-toggle-${row.id}`;
            const rowActions: ListTableRowAction[] = row.is_default
              ? []
              : [
                  {
                    id: "toggle-active",
                    label: row.is_active ? t("common.deactivate") : t("common.activate"),
                    onSelect: () => {
                      (document.getElementById(toggleFormId) as HTMLFormElement | null)?.requestSubmit();
                    },
                  },
                ];

            return (
            <AppTableContextRow key={row.id} contextMenuActions={rowActions}>
              {layout.isColumnVisible("code") ? (
                <AppTableCell className={listTableCellCol("", "mono")}>{row.code ?? "—"}</AppTableCell>
              ) : null}
              <AppTableCell className={listTableNameCellCol()}>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className="truncate">{formatCostCenterOptionLabel(row)}</span>
                  {row.is_system ? (
                    <span className="shrink-0 rounded bg-[var(--theme-badge-soft-bg)] px-1.5 py-0.5 text-xs text-company-primary">
                      {t("common.system")}
                    </span>
                  ) : null}
                  {row.is_default ? (
                    <span className="ui-status ui-status--ok shrink-0">
                      {t("org.defaultCostCenterBadge")}
                    </span>
                  ) : null}
                </div>
              </AppTableCell>
              {layout.isColumnVisible("description") ? (
                <AppTableCell className={listTableCellCol("", "muted")}>
                  {row.description ?? "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  <Badge
                    variant={entityStatusBadgeVariant(row.is_active ? "active" : "blocked")}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {row.is_active ? t("common.active") : t("common.inactive")}
                  </Badge>
                </AppTableCell>
              ) : null}
              <AppTableCell>
                {row.is_default ? (
                  <span className="text-xs text-muted-foreground">{t("org.defaultCostCenterLocked")}</span>
                ) : (
                  <form id={toggleFormId} action={toggleCostCenterActive}>
                    <input type="hidden" name="id" value={row.id} />
                    <input
                      type="hidden"
                      name="next_active"
                      value={row.is_active ? "false" : "true"}
                    />
                    <button type="submit" className="ui-link text-sm">
                      {row.is_active ? t("common.deactivate") : t("common.activate")}
                    </button>
                  </form>
                )}
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

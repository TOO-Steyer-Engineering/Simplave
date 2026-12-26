"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { Pencil } from "lucide-react";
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
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
import { listBrowseTableColGroup, useListBrowseTableResize } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import type { HrContractType } from "./types";
import { HR_CONTRACT_TYPES_BASE } from "./types";

const COL_WIDTHS = {
  code: 96,
  name: 180,
  category: 120,
  weeklyHours: 108,
  payType: 120,
  vacationDays: 120,
  options: 180,
  status: 108,
  actions: 80,
} as const;

const COL_MIN_WIDTHS = {
  code: 72,
  name: 120,
  category: 96,
  weeklyHours: 88,
  payType: 96,
  vacationDays: 96,
  options: 120,
  status: 88,
  actions: 72,
} as const;

type ColId = keyof typeof COL_WIDTHS;

type Props = {
  contractTypes: HrContractType[];
  emptyMessage: string;
  categoryFilter: string;
  categoryFilterOptions: { value: string; label: string }[];
  onCategoryFilterChange: (value: string) => void;
  onEdit: (ct: HrContractType) => void;
  onToggleActive: (ct: HrContractType) => void;
};

export function HrContractTypesBrowseTable({
  contractTypes,
  emptyMessage,
  categoryFilter,
  categoryFilterOptions,
  onCategoryFilterChange,
  onEdit,
  onToggleActive,
}: Props) {
  const t = useT();
  const BASE = HR_CONTRACT_TYPES_BASE;

  const layout = useListBrowseTableResize("easy-erp:hr-contract-types", COL_WIDTHS, COL_MIN_WIDTHS);
  const resize = (id: ColId) => (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  function formatWeeklyHours(ct: HrContractType) {
    if (ct.min_weekly_hours && ct.max_weekly_hours) {
      return `${ct.min_weekly_hours}–${ct.max_weekly_hours}h`;
    }
    if (ct.default_weekly_hours) return `${ct.default_weekly_hours}h`;
    if (ct.max_weekly_hours) return t(`${BASE}.table.maxHours`, { hours: ct.max_weekly_hours });
    return "—";
  }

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
          <AppTableHead onResizeStart={resize("category")}>
            <AppTableColumnHeader
              title={t(`${BASE}.form.category`)}
              sortable={false}
              filterValue={categoryFilter}
              filterOptions={categoryFilterOptions}
              onFilterChange={onCategoryFilterChange}
              filterActive={Boolean(categoryFilter)}
            />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("weeklyHours")}>
            <AppTableColumnHeader title={t(`${BASE}.table.weeklyHours`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("payType")}>
            <AppTableColumnHeader title={t(`${BASE}.table.payType`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("vacationDays")}>
            <AppTableColumnHeader title={t(`${BASE}.table.vacationDays`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("options")}>
            <AppTableColumnHeader title={t(`${BASE}.table.options`)} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("status")}>
            <AppTableColumnHeader title={t("common.status")} sortable={false} />
          </AppTableHead>
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {contractTypes.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          contractTypes.map((ct) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "toggle-active",
                label: ct.is_active ? t(`${BASE}.table.active`) : t(`${BASE}.table.inactive`),
                onSelect: () => onToggleActive(ct),
              },
              {
                id: "edit",
                label: t(`${BASE}.table.edit`),
                icon: <Pencil className="size-4" aria-hidden />,
                onSelect: () => onEdit(ct),
                separatorBefore: true,
              },
            ];

            return (
            <AppTableContextRow key={ct.id} contextMenuActions={rowActions}>
              <AppTableCell className="font-mono text-xs">{ct.code}</AppTableCell>
              <AppTableCell className={listTableNameCellCol()}>{ct.name}</AppTableCell>
              <AppTableCell>
                {t(`${BASE}.options.category.${ct.category}`) || ct.category}
              </AppTableCell>
              <AppTableCell>{formatWeeklyHours(ct)}</AppTableCell>
              <AppTableCell>
                <span>{t(`${BASE}.options.payType.${ct.pay_type}`) || ct.pay_type}</span>
                {ct.monthly_limit ? (
                  <span className="ml-1 text-xs text-[var(--status-warn-fg)]">
                    {t(`${BASE}.table.monthlyLimitDisplay`, { amount: ct.monthly_limit })}
                  </span>
                ) : null}
              </AppTableCell>
              <AppTableCell>
                {ct.vacation_entitlement_days
                  ? t(`${BASE}.table.days`, { count: ct.vacation_entitlement_days })
                  : "—"}
                <span className="ml-1 text-xs text-muted-foreground">
                  ({t(`${BASE}.options.vacationCalc.${ct.vacation_calculation}`) ||
                    ct.vacation_calculation})
                </span>
              </AppTableCell>
              <AppTableCell>
                <div className="flex flex-wrap gap-1">
                  {ct.overtime_allowed ? (
                    <span className="rounded bg-[var(--theme-badge-soft-bg)] px-1.5 py-0.5 text-xs text-company-primary">
                      {t(`${BASE}.table.overtime`)}
                    </span>
                  ) : null}
                  {ct.flextime_allowed ? (
                    <span className="ui-status ui-status--ok">
                      {t(`${BASE}.table.flexTime`)}
                    </span>
                  ) : null}
                  {ct.is_limited_term ? (
                    <span className="ui-status ui-status--warn">
                      {t(`${BASE}.table.fixedTerm`)}
                    </span>
                  ) : null}
                  {ct.requires_student_status ? (
                    <span className="ui-status ui-status--info">
                      {t(`${BASE}.table.studentStatus`)}
                    </span>
                  ) : null}
                  {ct.requires_training_plan ? (
                    <span className="ui-status ui-status--warn">
                      {t(`${BASE}.table.trainingPlan`)}
                    </span>
                  ) : null}
                  {ct.requires_supervisor ? (
                    <span className="ui-status ui-status--bad">
                      {t(`${BASE}.table.supervisor`)}
                    </span>
                  ) : null}
                </div>
              </AppTableCell>
              <AppTableCell>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onToggleActive(ct)}
                  className={`px-2 py-0.5 text-xs ${
                    ct.is_active
                      ? "ui-status ui-status--ok"
                      : "bg-[var(--color-neutral-100)] text-[var(--shell-text-secondary)]"
                  }`}
                >
                  {ct.is_active ? t(`${BASE}.table.active`) : t(`${BASE}.table.inactive`)}
                </Button>
                {ct.is_system ? (
                  <span className="ui-status ui-status--neutral ml-1">
                    {t(`${BASE}.table.system`)}
                  </span>
                ) : null}
              </AppTableCell>
              <AppTableCell>
                <Button variant="outline" size="sm" onClick={() => onEdit(ct)} className="text-xs">
                  {t(`${BASE}.table.edit`)}
                </Button>
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

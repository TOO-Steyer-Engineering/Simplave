"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { Pencil, Power, PowerOff, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useI18n } from "@/i18n/I18nProvider";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import type { EasyWorkflowListItem } from "./easy-actions";

const AT = "automations.easy";

export type EasyWorkflowsBrowseColumnId =
  | "name"
  | "trigger"
  | "mode"
  | "status"
  | "lastRun"
  | "actions";

type Props = {
  workflows: EasyWorkflowListItem[];
  emptyContent: ReactNode;
  layout: ListBrowseTableLayout<EasyWorkflowsBrowseColumnId>;
  busy: boolean;
  search: string;
  onSearchChange: (value: string) => void;
  triggerFilter: string;
  triggerFilterOptions: { value: string; label: string }[];
  onTriggerFilterChange: (value: string) => void;
  modeFilter: string;
  modeFilterOptions: { value: string; label: string }[];
  onModeFilterChange: (value: string) => void;
  enabledFilter: string;
  enabledFilterOptions: { value: string; label: string }[];
  onEnabledFilterChange: (value: string) => void;
  lastRunStatusFilter: string;
  lastRunStatusFilterOptions: { value: string; label: string }[];
  onLastRunStatusFilterChange: (value: string) => void;
  onEdit: (wf: EasyWorkflowListItem) => void;
  onToggleEnabled: (wf: EasyWorkflowListItem) => void;
  onRemove: (wf: EasyWorkflowListItem) => void;
};

export function EasyWorkflowsBrowseTable({
  workflows,
  emptyContent,
  layout,
  busy,
  search,
  onSearchChange,
  triggerFilter,
  triggerFilterOptions,
  onTriggerFilterChange,
  modeFilter,
  modeFilterOptions,
  onModeFilterChange,
  enabledFilter,
  enabledFilterOptions,
  onEnabledFilterChange,
  lastRunStatusFilter,
  lastRunStatusFilterOptions,
  onLastRunStatusFilterChange,
  onEdit,
  onToggleEnabled,
  onRemove,
}: Props) {
  const { t, locale } = useI18n();

  const resize = (id: EasyWorkflowsBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as EasyWorkflowsBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("name")}>
            <AppTableColumnHeader
              title={t(`${AT}.table.name`)}
              sortable={false}
              filterActive={Boolean(search.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={search}
                  onChange={onSearchChange}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          {layout.isColumnVisible("trigger") ? (
            <AppTableHead onResizeStart={resize("trigger")}>
              <AppTableColumnHeader
                title={t(`${AT}.table.trigger`)}
                sortable={false}
                filterValue={triggerFilter}
                filterOptions={triggerFilterOptions}
                onFilterChange={onTriggerFilterChange}
                filterActive={Boolean(triggerFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("mode") ? (
            <AppTableHead onResizeStart={resize("mode")}>
              <AppTableColumnHeader
                title={t(`${AT}.table.mode`)}
                sortable={false}
                filterValue={modeFilter}
                filterOptions={modeFilterOptions}
                onFilterChange={onModeFilterChange}
                filterActive={Boolean(modeFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <AppTableColumnHeader
                title={t(`${AT}.table.status`)}
                sortable={false}
                filterValue={enabledFilter}
                filterOptions={enabledFilterOptions}
                onFilterChange={onEnabledFilterChange}
                filterActive={Boolean(enabledFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("lastRun") ? (
            <AppTableHead onResizeStart={resize("lastRun")}>
              <AppTableColumnHeader
                title={t(`${AT}.table.lastRun`)}
                sortable={false}
                filterValue={lastRunStatusFilter}
                filterOptions={lastRunStatusFilterOptions}
                onFilterChange={onLastRunStatusFilterChange}
                filterActive={Boolean(lastRunStatusFilter)}
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {workflows.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyContent}</AppTableEmptyRow>
        ) : (
          workflows.map((wf) => {
            const rowActions: ListTableRowAction[] = [
              ...(wf.mode === "easy"
                ? [
                    {
                      id: "edit",
                      label: t("common.edit"),
                      icon: <Pencil className="size-4" aria-hidden />,
                      onSelect: () => onEdit(wf),
                      disabled: busy,
                    },
                  ]
                : []),
              {
                id: "toggle-enabled",
                label: wf.enabled ? t(`${AT}.disable`) : t(`${AT}.enable`),
                icon: wf.enabled ? (
                  <PowerOff className="size-4" aria-hidden />
                ) : (
                  <Power className="size-4" aria-hidden />
                ),
                onSelect: () => onToggleEnabled(wf),
                disabled: busy,
              },
              {
                id: "remove",
                label: t("common.delete"),
                icon: <Trash2 className="size-4" aria-hidden />,
                onSelect: () => onRemove(wf),
                variant: "destructive",
                separatorBefore: true,
                disabled: busy,
              },
            ];

            return (
            <AppTableContextRow key={wf.id} contextMenuActions={rowActions}>
              <AppTableCell className={listTableNameCellCol()}>
                <span className="font-medium">{wf.name}</span>
                {wf.description ? (
                  <div className="text-xs text-muted-foreground">{wf.description}</div>
                ) : null}
              </AppTableCell>
              {layout.isColumnVisible("trigger") ? (
                <AppTableCell className="min-w-0 truncate text-sm">
                  {wf.definition?.trigger?.event
                    ? t(`${AT}.events.${wf.definition.trigger.event}`)
                    : "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("mode") ? (
                <AppTableCell className="py-2">
                  <Badge
                    variant={wf.mode === "advanced" ? "secondary" : "outline"}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {wf.mode === "advanced" ? t(`${AT}.modeAdvanced`) : t(`${AT}.modeEasy`)}
                  </Badge>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableCell className="py-2">
                  <Badge
                    variant={wf.enabled ? "success" : "secondary"}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {wf.enabled ? t("common.active") : t("common.inactive")}
                  </Badge>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("lastRun") ? (
                <AppTableCell className="text-xs">
                  {wf.lastRun ? (
                    <span
                      className={
                        wf.lastRun.status === "error"
                          ? "text-[var(--status-bad-fg)]"
                          : wf.lastRun.status === "running"
                            ? "text-muted-foreground"
                            : "text-[var(--status-ok-fg)]"
                      }
                      title={wf.lastRun.errorMessage ?? undefined}
                    >
                      {t(`automations.runs.status.${wf.lastRun.status}`)}
                      {" · "}
                      {new Date(wf.lastRun.startedAt).toLocaleString(locale)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </AppTableCell>
              ) : null}
              <AppTableCell className="py-2">
                <div className="flex flex-wrap items-center justify-end gap-1">
                  {wf.mode === "easy" ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onEdit(wf)}
                      disabled={busy}
                      aria-label={t("common.edit")}
                      title={t("common.edit")}
                    >
                      <Pencil className="size-4" aria-hidden />
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onToggleEnabled(wf)}
                    disabled={busy}
                    aria-label={wf.enabled ? t(`${AT}.disable`) : t(`${AT}.enable`)}
                    title={wf.enabled ? t(`${AT}.disable`) : t(`${AT}.enable`)}
                  >
                    {wf.enabled ? (
                      <PowerOff className="size-4" aria-hidden />
                    ) : (
                      <Power className="size-4" aria-hidden />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onRemove(wf)}
                    disabled={busy}
                    aria-label={t("common.delete")}
                    title={t("common.delete")}
                  >
                    <Trash2 className="size-4" aria-hidden />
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

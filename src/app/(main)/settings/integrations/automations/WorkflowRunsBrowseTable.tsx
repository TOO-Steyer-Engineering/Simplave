"use client";

import type { PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { RotateCw } from "lucide-react";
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
import type { WorkflowRunListItem } from "./easy-actions";

function runStatusBadgeVariant(status: string): "success" | "destructive" | "secondary" {
  if (status === "error") return "destructive";
  if (status === "running") return "secondary";
  return "success";
}

const RT = "automations.runs";

export type WorkflowRunsBrowseColumnId =
  | "workflow"
  | "event"
  | "status"
  | "started"
  | "duration"
  | "error"
  | "actions";

function formatDuration(ms: number | null): string {
  if (ms === null) return "—";
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(1)} s`;
}

type Props = {
  runs: WorkflowRunListItem[];
  emptyContent: ReactNode;
  layout: ListBrowseTableLayout<WorkflowRunsBrowseColumnId>;
  workflowFilter: string;
  onWorkflowFilterChange: (value: string) => void;
  eventFilter: string;
  eventFilterOptions: { value: string; label: string }[];
  onEventFilterChange: (value: string) => void;
  statusFilter: string;
  statusFilterOptions: { value: string; label: string }[];
  onStatusFilterChange: (value: string) => void;
  startedFilter: string;
  startedFilterOptions: { value: string; label: string }[];
  onStartedFilterChange: (value: string) => void;
  durationFilter: string;
  durationFilterOptions: { value: string; label: string }[];
  onDurationFilterChange: (value: string) => void;
  errorPresenceFilter: string;
  errorPresenceFilterOptions: { value: string; label: string }[];
  onErrorPresenceFilterChange: (value: string) => void;
  errorTextFilter: string;
  onErrorTextFilterChange: (value: string) => void;
  busyId: string | null;
  onRetry: (run: WorkflowRunListItem) => void;
};

export function WorkflowRunsBrowseTable({
  runs,
  emptyContent,
  layout,
  workflowFilter,
  onWorkflowFilterChange,
  eventFilter,
  eventFilterOptions,
  onEventFilterChange,
  statusFilter,
  statusFilterOptions,
  onStatusFilterChange,
  startedFilter,
  startedFilterOptions,
  onStartedFilterChange,
  durationFilter,
  durationFilterOptions,
  onDurationFilterChange,
  errorPresenceFilter,
  errorPresenceFilterOptions,
  onErrorPresenceFilterChange,
  errorTextFilter,
  onErrorTextFilterChange,
  busyId,
  onRetry,
}: Props) {
  const { t, locale } = useI18n();

  const resize = (id: WorkflowRunsBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as WorkflowRunsBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("workflow")}>
            <AppTableColumnHeader
              title={t(`${RT}.table.workflow`)}
              sortable={false}
              filterActive={Boolean(workflowFilter.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={workflowFilter}
                  onChange={onWorkflowFilterChange}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          {layout.isColumnVisible("event") ? (
            <AppTableHead onResizeStart={resize("event")}>
              <AppTableColumnHeader
                title={t(`${RT}.table.event`)}
                sortable={false}
                filterValue={eventFilter}
                filterOptions={eventFilterOptions}
                onFilterChange={onEventFilterChange}
                filterActive={Boolean(eventFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <AppTableColumnHeader
                title={t(`${RT}.table.status`)}
                sortable={false}
                filterOptions={statusFilterOptions}
                filterValue={statusFilter}
                onFilterChange={onStatusFilterChange}
                filterActive={Boolean(statusFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("started") ? (
            <AppTableHead onResizeStart={resize("started")}>
              <AppTableColumnHeader
                title={t(`${RT}.table.started`)}
                sortable={false}
                filterValue={startedFilter}
                filterOptions={startedFilterOptions}
                onFilterChange={onStartedFilterChange}
                filterActive={Boolean(startedFilter)}
                menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("duration") ? (
            <AppTableHead onResizeStart={resize("duration")}>
              <AppTableColumnHeader
                title={t(`${RT}.table.duration`)}
                sortable={false}
                filterValue={durationFilter}
                filterOptions={durationFilterOptions}
                onFilterChange={onDurationFilterChange}
                filterActive={Boolean(durationFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("error") ? (
            <AppTableHead onResizeStart={resize("error")}>
              <AppTableColumnHeader
                title={t(`${RT}.table.error`)}
                sortable={false}
                filterValue={errorPresenceFilter}
                filterOptions={errorPresenceFilterOptions}
                onFilterChange={onErrorPresenceFilterChange}
                filterActive={Boolean(errorPresenceFilter || errorTextFilter.trim())}
                filterPanel={
                  <TableColumnTextFilter
                    value={errorTextFilter}
                    onChange={onErrorTextFilterChange}
                    placeholder={`${t("common.search")}…`}
                  />
                }
                menuContentClassName="min-w-48"
              />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {runs.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyContent}</AppTableEmptyRow>
        ) : (
          runs.map((run) => {
            const rowActions: ListTableRowAction[] = [
              {
                id: "retry",
                label: t(`${RT}.retry`),
                icon: <RotateCw className="size-4" aria-hidden />,
                onSelect: () => onRetry(run),
                disabled: busyId === run.id,
                hidden: !run.canRetry,
              },
            ];

            return (
            <AppTableContextRow key={run.id} contextMenuActions={rowActions}>
              <AppTableCell className={listTableNameCellCol()}>
                <span className="font-medium">{run.workflowName || run.workflowId}</span>
                {run.retryOf ? (
                  <span className="ml-1 text-xs text-muted-foreground">
                    ({t(`${RT}.retryBadge`)})
                  </span>
                ) : null}
              </AppTableCell>
              {layout.isColumnVisible("event") ? (
                <AppTableCell className="min-w-0 truncate text-sm">
                  {run.triggerEvent ?? "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableCell className="py-2">
                  <Badge
                    variant={runStatusBadgeVariant(run.status)}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {t(`${RT}.status.${run.status}`)}
                  </Badge>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("started") ? (
                <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                  {new Date(run.startedAt).toLocaleString(locale)}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("duration") ? (
                <AppTableCell className="text-right text-xs tabular-nums text-muted-foreground">
                  {formatDuration(run.durationMs)}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("error") ? (
                <AppTableCell
                  className="max-w-[280px] truncate text-sm"
                  title={run.errorMessage ?? undefined}
                >
                  {run.errorMessage ?? "—"}
                </AppTableCell>
              ) : null}
              <AppTableCell className="py-2 text-right">
                {run.canRetry ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onRetry(run)}
                    disabled={busyId === run.id}
                    aria-label={t(`${RT}.retry`)}
                    title={t(`${RT}.retry`)}
                  >
                    <RotateCw className="size-4" aria-hidden />
                  </Button>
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

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ExternalLink, Network, Star } from "lucide-react";
import { useEffect, useState, type PointerEvent as ReactPointerEvent } from "react";
import { appToast } from "@/lib/ui/app-toast";
import { useT } from "@/i18n/useT";
import { toggleFavorite } from "@/app/(main)/dashboard/projects/actions";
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
import { Button } from "@/components/ui/button";
import { projectStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import { ProjectTimelineBar } from "@/components/projects/ProjectTimelineBar";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { ProjectBrowseRow } from "@/app/(main)/dashboard/projects/_lib/load-project-browse-data";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import type { ProjectBrowseColumnId } from "@/components/projects/project-browse-columns";
import { EntityDocumentContextRow } from "@/components/documents/EntityDocumentContextRow";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { Routes } from "@/lib/routes";

const HR_PROJECTS_TABLE = "dashboard.personnel.hrCore.projects.table";
const HR_PROJECTS_FORM = "dashboard.personnel.hrCore.projects.form";

export const PROJECT_BROWSE_TABLE_CLASS = "table-fixed";

export type ProjectsBrowseActionsMode = "list" | "favorites" | "recent";

export type ProjectsBrowseHeaderControls = {
  sort: string;
  order: string;
  statusParam: string;
  dateFromParam: string;
  dateToParam: string;
  codeFilter: string;
  nameFilter: string;
  codeFilterOptions: { value: string; label: string }[];
  nameFilterOptions: { value: string; label: string }[];
  onSort: (column: string, order: "asc" | "desc") => void;
  onClearSort: () => void;
  onStatusChange: (value: string) => void;
  onDateFromChange: (value: string) => void;
  onDateToChange: (value: string) => void;
  onCodeFilterChange: (value: string) => void;
  onNameFilterChange: (value: string) => void;
};

/** @deprecated Alias — `ProjectsBrowseHeaderControls` */
export type ProjectsListHeaderControls = ProjectsBrowseHeaderControls & { filter: string };

type Props = {
  projects: ProjectBrowseRow[];
  projectViewById: Record<string, ProjectFormInitial>;
  favoriteIds: string[];
  actionsMode: ProjectsBrowseActionsMode;
  emptyMessage: string;
  onOpenOrgChart?: (projectId: string) => void;
  onFavoriteChange?: () => void;
  lastViewedAtByProjectId?: Record<string, string>;
  browseHeaderControls?: ProjectsBrowseHeaderControls;
  layout: ListBrowseTableLayout<ProjectBrowseColumnId>;
  documentMenuCapabilities?: EntityDocumentMenuCapabilities;
};

export function ProjectsBrowseTable({
  projects,
  projectViewById,
  favoriteIds,
  actionsMode,
  emptyMessage,
  onOpenOrgChart,
  onFavoriteChange,
  lastViewedAtByProjectId,
  browseHeaderControls,
  layout,
  documentMenuCapabilities,
}: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const [optimisticFavoriteIds, setOptimisticFavoriteIds] = useState<string[] | null>(null);

  useEffect(() => {
    setOptimisticFavoriteIds(null);
  }, [favoriteIds]);

  const activeFavoriteIds = optimisticFavoriteIds ?? favoriteIds;
  const favSet = new Set(activeFavoriteIds);
  const showInteractiveHeaders = browseHeaderControls != null;

  function openProjectPage(projectId: string) {
    router.push(Routes.projects.project(projectId));
  }

  const resize = (id: ProjectBrowseColumnId) => (event: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, event);

  const sort = browseHeaderControls?.sort ?? "name";
  const order = browseHeaderControls?.order ?? "asc";

  const statusLabels: Record<string, string> = {
    ACTIVE: t("dashboard.overview.projectStatus.active"),
    COMPLETED: t("dashboard.overview.projectStatus.completed"),
    ON_HOLD: t("dashboard.overview.projectStatus.onHold"),
    CANCELLED: t("dashboard.overview.projectStatus.cancelled"),
    ARCHIVED: t("dashboard.overview.projectStatus.archived"),
  };

  const statusFilterLabels = {
    ACTIVE: t("projects.list.filterActive"),
    COMPLETED: t("projects.list.statusCompleted"),
    ON_HOLD: t("projects.list.statusOnHold"),
    CANCELLED: t("projects.list.statusCancelled"),
  };

  function setSort(column: string, sortOrder: "asc" | "desc") {
    if (!browseHeaderControls) return;
    browseHeaderControls.onSort(column, sortOrder);
  }

  function clearSort() {
    if (!browseHeaderControls) return;
    browseHeaderControls.onClearSort();
  }

  function resolveStatus(p: ProjectBrowseRow): string {
    return p.status ?? (p.is_active ? "ACTIVE" : "ARCHIVED");
  }

  function formatProjectDate(value: string | null | undefined): string {
    if (!value) return "—";
    const parsed = fmt.date(value);
    return parsed || "—";
  }

  function timelineAriaLabel(p: ProjectBrowseRow, startDate: string | null, endDate: string | null): string {
    const start = formatProjectDate(startDate);
    const end = formatProjectDate(endDate);
    return `${p.name}: ${start} – ${end}`;
  }

  function formatLastViewed(value: string | null | undefined): string {
    if (!value) return "—";
    const parsed = fmt.dateTime(value);
    return parsed || "—";
  }

  async function handleFavorite(projectId: string) {
    const wasFavorite = favSet.has(projectId);
    const nextFavoriteIds = wasFavorite
      ? activeFavoriteIds.filter((id) => id !== projectId)
      : [...activeFavoriteIds, projectId];
    setOptimisticFavoriteIds(nextFavoriteIds);
    try {
      await toggleFavorite(projectId);
      onFavoriteChange?.();
    } catch (error) {
      setOptimisticFavoriteIds(null);
      appToast.error(error instanceof Error ? error.message : t("common.error"));
    }
  }

  return (
    <AppTable className={PROJECT_BROWSE_TABLE_CLASS}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as ProjectBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("id") ? (
          <AppTableHead onResizeStart={resize("id")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t("common.id")}
                sortActive={sort === "code"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("code", "asc")}
                onSortDesc={() => setSort("code", "desc")}
                onClearSort={clearSort}
                filterValue={browseHeaderControls!.codeFilter}
                filterActive={Boolean(browseHeaderControls!.codeFilter)}
                filterOptions={browseHeaderControls!.codeFilterOptions}
                onFilterChange={(v) => browseHeaderControls!.onCodeFilterChange(v)}
                menuContentClassName="max-h-64 overflow-y-auto"
              />
            ) : (
              t("common.id")
            )}
          </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t("common.name")}
                sortActive={sort === "name"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("name", "asc")}
                onSortDesc={() => setSort("name", "desc")}
                onClearSort={clearSort}
                filterValue={browseHeaderControls!.nameFilter}
                filterActive={Boolean(browseHeaderControls!.nameFilter)}
                filterOptions={browseHeaderControls!.nameFilterOptions}
                onFilterChange={(v) => browseHeaderControls!.onNameFilterChange(v)}
                menuContentClassName="max-h-64 overflow-y-auto"
              />
            ) : (
              t("common.name")
            )}
          </AppTableHead>
          {layout.isColumnVisible("planStart") ? (
          <AppTableHead onResizeStart={resize("planStart")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t(`${HR_PROJECTS_FORM}.startDateLabel`)}
                sortActive={sort === "start_date"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("start_date", "asc")}
                onSortDesc={() => setSort("start_date", "desc")}
                onClearSort={clearSort}
                filterActive={Boolean(browseHeaderControls!.dateFromParam)}
                filterPanel={
                  <div className="space-y-1.5">
                    <Label className="text-xs font-normal text-muted-foreground">
                      {t("common.from")}
                    </Label>
                    <DatePicker
                      className="w-full [&_input]:h-8 [&_input]:text-xs"
                      value={browseHeaderControls!.dateFromParam}
                      onChange={(v) => browseHeaderControls!.onDateFromChange(v)}
                      aria-label={t("common.from")}
                    />
                  </div>
                }
                menuContentClassName="min-w-52"
              />
            ) : (
              t(`${HR_PROJECTS_FORM}.startDateLabel`)
            )}
          </AppTableHead>
          ) : null}
          {layout.isColumnVisible("actualStart") ? (
          <AppTableHead onResizeStart={resize("actualStart")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t(`${HR_PROJECTS_TABLE}.actualStart`)}
                sortActive={sort === "actual_start_date"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("actual_start_date", "asc")}
                onSortDesc={() => setSort("actual_start_date", "desc")}
                onClearSort={clearSort}
              />
            ) : (
              t(`${HR_PROJECTS_TABLE}.actualStart`)
            )}
          </AppTableHead>
          ) : null}
          {layout.isColumnVisible("planEnd") ? (
          <AppTableHead onResizeStart={resize("planEnd")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t(`${HR_PROJECTS_FORM}.endDateLabel`)}
                sortActive={sort === "end_date"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("end_date", "asc")}
                onSortDesc={() => setSort("end_date", "desc")}
                onClearSort={clearSort}
                filterActive={Boolean(browseHeaderControls!.dateToParam)}
                filterPanel={
                  <div className="space-y-1.5">
                    <Label className="text-xs font-normal text-muted-foreground">
                      {t("common.to")}
                    </Label>
                    <DatePicker
                      className="w-full [&_input]:h-8 [&_input]:text-xs"
                      value={browseHeaderControls!.dateToParam}
                      onChange={(v) => browseHeaderControls!.onDateToChange(v)}
                      aria-label={t("common.to")}
                    />
                  </div>
                }
                menuContentClassName="min-w-52"
              />
            ) : (
              t(`${HR_PROJECTS_FORM}.endDateLabel`)
            )}
          </AppTableHead>
          ) : null}
          {layout.isColumnVisible("actualEnd") ? (
          <AppTableHead onResizeStart={resize("actualEnd")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t(`${HR_PROJECTS_TABLE}.actualEnd`)}
                sortActive={sort === "actual_end_date"}
                sortOrder={order === "desc" ? "desc" : "asc"}
                onSortAsc={() => setSort("actual_end_date", "asc")}
                onSortDesc={() => setSort("actual_end_date", "desc")}
                onClearSort={clearSort}
              />
            ) : (
              t(`${HR_PROJECTS_TABLE}.actualEnd`)
            )}
          </AppTableHead>
          ) : null}
          {layout.isColumnVisible("timeline") ? (
          <AppTableHead onResizeStart={resize("timeline")}>
            {t(`${HR_PROJECTS_TABLE}.period`)}
          </AppTableHead>
          ) : null}
          {layout.isColumnVisible("lastViewed") ? (
            <AppTableHead onResizeStart={resize("lastViewed")}>
              {t("projects.recent.lastViewedAt")}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
          <AppTableHead onResizeStart={resize("status")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t("common.status")}
                sortable={false}
                filterValue={browseHeaderControls!.statusParam}
                filterActive={Boolean(browseHeaderControls!.statusParam)}
                filterOptions={[
                  { value: "", label: t("projects.list.statusAll") },
                  { value: "ACTIVE", label: statusFilterLabels.ACTIVE },
                  { value: "COMPLETED", label: statusFilterLabels.COMPLETED },
                  { value: "ON_HOLD", label: statusFilterLabels.ON_HOLD },
                  { value: "CANCELLED", label: statusFilterLabels.CANCELLED },
                ]}
                onFilterChange={(v) => browseHeaderControls!.onStatusChange(v)}
              />
            ) : (
              t("common.status")
            )}
          </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            {t("common.actions")}
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {projects.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          projects.map((p) => {
            const status = resolveStatus(p);
            const view = projectViewById[p.id];
            const startDate = p.start_date ?? view?.start_date ?? null;
            const endDate = p.end_date ?? view?.end_date ?? null;
            const actualStartDate = p.actual_start_date ?? view?.actual_start_date ?? null;
            const actualEndDate = p.actual_end_date ?? view?.actual_end_date ?? null;
            const budgetHours = p.budget_hours ?? view?.budget_hours ?? null;
            const bookedHours = view?.booked_hours ?? 0;
            const projectHref = Routes.projects.project(p.id);
            const rowActions: ListTableRowAction[] = [
              {
                id: "open-page",
                label: t("projects.list.open"),
                icon: <ExternalLink aria-hidden />,
                onSelect: () => openProjectPage(p.id),
              },
              ...(onOpenOrgChart
                ? [
                    {
                      id: "org-chart",
                      label: t("org.showChart"),
                      icon: <Network aria-hidden />,
                      onSelect: () => onOpenOrgChart(p.id),
                    },
                  ]
                : []),
              {
                id: "favorite",
                label: favSet.has(p.id)
                  ? t("projects.list.removeFromFavorites")
                  : t("projects.list.addToFavorites"),
                icon: (
                  <Star
                    className={favSet.has(p.id) ? "fill-amber-400 text-amber-400" : ""}
                    aria-hidden
                  />
                ),
                onSelect: () => handleFavorite(p.id),
                separatorBefore: true,
              },
            ];
            const rowCells = (
              <>
                {layout.isColumnVisible("id") ? (
                <AppTableCell className="min-w-0 truncate font-mono text-xs text-muted-foreground">
                  {p.code ?? "—"}
                </AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <ListTablePrimaryLink
                    label={p.name}
                    onClick={() => openProjectPage(p.id)}
                  />
                </AppTableCell>
                {layout.isColumnVisible("planStart") ? (
                <AppTableCell className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                  {formatProjectDate(startDate)}
                </AppTableCell>
                ) : null}
                {layout.isColumnVisible("actualStart") ? (
                <AppTableCell className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                  {formatProjectDate(actualStartDate)}
                </AppTableCell>
                ) : null}
                {layout.isColumnVisible("planEnd") ? (
                <AppTableCell className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                  {formatProjectDate(endDate)}
                </AppTableCell>
                ) : null}
                {layout.isColumnVisible("actualEnd") ? (
                <AppTableCell className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                  {formatProjectDate(actualEndDate)}
                </AppTableCell>
                ) : null}
                {layout.isColumnVisible("timeline") ? (
                <AppTableCell>
                  <ProjectTimelineBar
                    plannedStart={startDate}
                    plannedEnd={endDate}
                    actualStart={actualStartDate}
                    actualEnd={actualEndDate}
                    budgetHours={budgetHours}
                    bookedHours={bookedHours}
                    ariaLabel={timelineAriaLabel(p, startDate, endDate)}
                  />
                </AppTableCell>
                ) : null}
                {layout.isColumnVisible("lastViewed") ? (
                  <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                    {formatLastViewed(lastViewedAtByProjectId?.[p.id])}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("status") ? (
                <AppTableCell className="py-2 whitespace-normal">
                  <Badge variant={projectStatusBadgeVariant(status)} className="text-[0.65rem]">
                    {statusLabels[status] ?? status}
                  </Badge>
                </AppTableCell>
                ) : null}
                <AppTableCell className="py-2">
                  <div className="flex flex-nowrap items-center gap-1">
                    {onOpenOrgChart ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-xs"
                        onClick={() => onOpenOrgChart(p.id)}
                        title={t("org.showChart")}
                        aria-label={t("org.showChart")}
                      >
                        <Network aria-hidden />
                      </Button>
                    ) : null}
                    <Link
                      href={projectHref}
                      className={buttonClasses({ variant: "secondary", size: "icon-xs" })}
                      title={t("projects.list.open")}
                      aria-label={t("projects.list.open")}
                    >
                      <ExternalLink aria-hidden />
                    </Link>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon-xs"
                      onClick={() => handleFavorite(p.id)}
                      title={
                        favSet.has(p.id)
                          ? t("projects.list.removeFromFavorites")
                          : t("projects.list.addToFavorites")
                      }
                      aria-label={
                        favSet.has(p.id)
                          ? t("projects.list.removeFromFavorites")
                          : t("projects.list.addToFavorites")
                      }
                    >
                      <Star
                        className={favSet.has(p.id) ? "fill-amber-400 text-amber-400" : ""}
                        aria-hidden
                      />
                    </Button>
                  </div>
                </AppTableCell>
              </>
            );

            if (documentMenuCapabilities) {
              return (
                <EntityDocumentContextRow
                  key={p.id}
                  rowKey={p.id}
                  contextMenuActions={rowActions}
                  entityContext={{
                    entityType: "project",
                    entityId: p.id,
                    customerId: p.finance_customer_id,
                    displayName: p.name,
                    customerName: p.customer_name,
                  }}
                  capabilities={documentMenuCapabilities}
                >
                  {rowCells}
                </EntityDocumentContextRow>
              );
            }

            return (
              <AppTableContextRow key={p.id} contextMenuActions={rowActions}>
                {rowCells}
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

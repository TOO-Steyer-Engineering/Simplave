"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { Routes } from "@/lib/routes";
import { useEffect, useMemo, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { useT } from "@/i18n/useT";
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
import { Badge } from "@/components/ui/badge";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { projectStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import type {
  ProjectCustomerOption,
  ProjectFinanceLinkOption,
} from "@/components/projects/ProjectCreateDialog";
import {
  useProjectStatusReportLayout,
  type ProjectStatusReportColumnId,
} from "@/components/projects/use-project-status-report-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import {
  formatProjectStatusLabel,
  matchesStatusReportCodeFilter,
  matchesStatusReportFilter,
  matchesStatusReportNameFilter,
  PROJECT_STATUS_REPORT_NONE,
  resolveProjectStatusBadgeKey,
  sortProjectStatusReportRows,
} from "./project-status-report-filters";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";
import type { ProjectStatusReportRow } from "./project-status-report-types";
import {
  PROJECT_STATUS_REPORT_DEFAULT_ORDER,
  PROJECT_STATUS_REPORT_DEFAULT_SORT,
  PROJECT_STATUS_REPORT_PATH,
  projectStatusReportUrl,
  type ProjectStatusReportUrlParams,
} from "./project-status-report-url";

type Props = {
  rows: ProjectStatusReportRow[];
  projectViewById: Record<string, ProjectFormInitial>;
  canWrite: boolean;
  tenantId: string;
  customers: ProjectCustomerOption[];
  offersForEdit: ProjectFinanceLinkOption[];
  ordersForEdit: ProjectFinanceLinkOption[];
  canLinkFinance: boolean;
  filter: string;
  sort: string;
  order: string;
  statusParam?: string;
  codeParam?: string;
  filterNameParam?: string;
  dateToParam?: string;
  lastStatusParam?: string;
  filterError?: string;
};

export function ProjectStatusReportClient({
  rows,
  projectViewById,
  canWrite: _unused_canWrite,
  tenantId: _unused_tenantId,
  customers: _unused_customers,
  offersForEdit: _unused_offersForEdit,
  ordersForEdit: _unused_ordersForEdit,
  canLinkFinance: _unused_canLinkFinance,
  filter,
  sort,
  order,
  statusParam = "",
  codeParam = "",
  filterNameParam = "",
  dateToParam = "",
  lastStatusParam = "",
  filterError,
}: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [lastStatusVal, setLastStatusVal] = useState(lastStatusParam);
  const lastStatusDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setLastStatusVal(lastStatusParam), [lastStatusParam]);

  const layout = useProjectStatusReportLayout(t);
  const resize = (id: ProjectStatusReportColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const statusLabels = useMemo(
    () => ({
      ACTIVE: t("dashboard.overview.projectStatus.active"),
      COMPLETED: t("dashboard.overview.projectStatus.completed"),
      ON_HOLD: t("dashboard.overview.projectStatus.onHold"),
      CANCELLED: t("dashboard.overview.projectStatus.cancelled"),
      ARCHIVED: t("dashboard.overview.projectStatus.archived"),
    }),
    [t],
  );

  const statusFilterLabels = useMemo(
    () => ({
      ACTIVE: t("dashboard.overview.projectStatus.active"),
      COMPLETED: t("dashboard.overview.projectStatus.completed"),
      ON_HOLD: t("dashboard.overview.projectStatus.onHold"),
      CANCELLED: t("dashboard.overview.projectStatus.cancelled"),
    }),
    [t],
  );

  const filterLabels = useMemo(
    () => ({
      active: t("projects.list.filterActive"),
      archived: t("projects.list.filterArchived"),
      all: t("projects.list.filterAll"),
    }),
    [t],
  );

  const allLabel = t("projects.list.statusAll");

  const codeFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(rows, (r) => r.project_code, allLabel),
    [rows, allLabel],
  );

  const nameFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(rows, (r) => r.project_name, allLabel),
    [rows, allLabel],
  );

  const tableFiltersActive =
    filter !== "active" ||
    statusParam !== "" ||
    codeParam.trim() !== "" ||
    filterNameParam.trim() !== "" ||
    dateToParam !== "" ||
    lastStatusParam.trim() !== "" ||
    sort !== PROJECT_STATUS_REPORT_DEFAULT_SORT ||
    order !== PROJECT_STATUS_REPORT_DEFAULT_ORDER;
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";
  const sortOrder = order === "desc" ? "desc" : "asc";

  const filtered = useMemo(() => {
    let result = rows.filter((r) => matchesStatusReportFilter(r, statusParam));
    result = result.filter((r) => matchesStatusReportCodeFilter(r, codeParam));
    result = result.filter((r) => matchesStatusReportNameFilter(r, filterNameParam));

    const lastStatusQ = lastStatusParam.trim().toLowerCase();
    if (lastStatusQ) {
      result = result.filter((r) => r.last_status?.toLowerCase().includes(lastStatusQ));
    }

    const q = query.trim().toLowerCase();
    if (q) {
      result = result.filter((r) => {
        const statusLabel = formatProjectStatusLabel(r.project_status, statusLabels);
        const lastStatusLabel = formatProjectStatusLabel(r.last_status, statusLabels);
        const view = projectViewById[r.project_id];
        return [
          r.project_name,
          r.project_code,
          r.project_status,
          statusLabel,
          r.last_status,
          lastStatusLabel,
          r.last_note,
          r.project_id,
          view?.customer_name,
        ].some((field) => field?.toLowerCase().includes(q));
      });
    }

    return sortProjectStatusReportRows(result, sort, order);
  }, [
    rows,
    projectViewById,
    query,
    statusParam,
    codeParam,
    filterNameParam,
    lastStatusParam,
    statusLabels,
    sort,
    order,
  ]);

  function navigate(patch: Partial<ProjectStatusReportUrlParams>) {
    router.replace(
      projectStatusReportUrl({
        filter: patch.filter ?? filter,
        status: patch.status ?? statusParam,
        sort: patch.sort ?? sort,
        order: patch.order ?? order,
        code: patch.code ?? codeParam,
        filter_name: patch.filter_name ?? filterNameParam,
        date_to: patch.date_to ?? dateToParam,
        last_status: patch.last_status ?? lastStatusParam,
      }),
      { scroll: false },
    );
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    router.replace(PROJECT_STATUS_REPORT_PATH, { scroll: false });
  }

  function formatDateTime(value: string | null): string {
    if (!value) return "—";
    const parsed = fmt.dateTime(value);
    return parsed || "—";
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("projects.reports.status.pageTitle")}
        searchId="psr-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as ProjectStatusReportColumnId, visible)
            }
          />
        }
      />
      {filterError ? (
        <p className="text-sm text-[var(--status-bad-fg)]">
          {t("projects.list.errorPrefix")} {filterError}
        </p>
      ) : null}
      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as ProjectStatusReportColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("code") ? (
                <AppTableHead onResizeStart={resize("code")}>
                  <AppTableColumnHeader
                    title={t("common.id")}
                    sortActive={sort === "code"}
                    sortOrder={sortOrder}
                    onSortAsc={() => navigate({ sort: "code", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "code", order: "desc" })}
                    onClearSort={() =>
                      navigate({
                        sort: PROJECT_STATUS_REPORT_DEFAULT_SORT,
                        order: PROJECT_STATUS_REPORT_DEFAULT_ORDER,
                      })
                    }
                    filterValue={codeParam}
                    filterActive={Boolean(codeParam)}
                    filterOptions={codeFilterOptions}
                    onFilterChange={(v) => navigate({ code: v })}
                    menuContentClassName="max-h-64 overflow-y-auto"
                  />
                </AppTableHead>
              ) : null}
              <AppTableHead onResizeStart={resize("name")}>
                <AppTableColumnHeader
                  title={t("projects.reports.status.project")}
                  sortActive={sort === "name"}
                  sortOrder={sortOrder}
                  onSortAsc={() => navigate({ sort: "name", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "name", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: PROJECT_STATUS_REPORT_DEFAULT_SORT,
                      order: PROJECT_STATUS_REPORT_DEFAULT_ORDER,
                    })
                  }
                  filterValue={filterNameParam}
                  filterActive={filter !== "active" || Boolean(filterNameParam)}
                  filterOptions={nameFilterOptions}
                  onFilterChange={(v) => navigate({ filter_name: v })}
                  menuContentClassName="max-h-64 overflow-y-auto"
                  filterPanel={
                    <NativeSelect
                      value={filter}
                      className="w-full"
                      onChange={(e) => navigate({ filter: e.target.value })}
                      aria-label={t("projects.reports.status.project")}
                    >
                      <option value="active">{filterLabels.active}</option>
                      <option value="archived">{filterLabels.archived}</option>
                      <option value="all">{filterLabels.all}</option>
                    </NativeSelect>
                  }
                />
              </AppTableHead>
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("common.status")}
                    sortable={false}
                    filterValue={statusParam}
                    filterActive={Boolean(statusParam)}
                    filterOptions={[
                      { value: "", label: t("projects.list.statusAll") },
                      { value: "ACTIVE", label: statusFilterLabels.ACTIVE },
                      { value: "COMPLETED", label: statusFilterLabels.COMPLETED },
                      { value: "ON_HOLD", label: statusFilterLabels.ON_HOLD },
                      { value: "CANCELLED", label: statusFilterLabels.CANCELLED },
                      {
                        value: PROJECT_STATUS_REPORT_NONE,
                        label: t("projects.reports.status.noStatus"),
                      },
                    ]}
                    onFilterChange={(v) => navigate({ status: v })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("lastReport") ? (
                <AppTableHead onResizeStart={resize("lastReport")}>
                  <AppTableColumnHeader
                    title={t("projects.reports.status.lastReport")}
                    sortActive={sort === "updated_at"}
                    sortOrder={sortOrder}
                    onSortAsc={() => navigate({ sort: "updated_at", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "updated_at", order: "desc" })}
                    onClearSort={() =>
                      navigate({
                        sort: PROJECT_STATUS_REPORT_DEFAULT_SORT,
                        order: PROJECT_STATUS_REPORT_DEFAULT_ORDER,
                      })
                    }
                    filterActive={Boolean(dateToParam)}
                    filterPanel={
                      <DatePicker
                        className="w-full [&_input]:h-8 [&_input]:text-xs"
                        value={dateToParam}
                        onChange={(v) => navigate({ date_to: v })}
                        aria-label={t("common.to")}
                      />
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("lastStatus") ? (
                <AppTableHead onResizeStart={resize("lastStatus")}>
                  <AppTableColumnHeader
                    title={t("projects.reports.status.lastStatus")}
                    sortable={false}
                    filterActive={Boolean(lastStatusParam.trim())}
                    filterPanel={
                      <Input
                        type="search"
                        value={lastStatusVal}
                        onChange={(e) => {
                          const next = e.target.value;
                          setLastStatusVal(next);
                          if (lastStatusDebounceRef.current) clearTimeout(lastStatusDebounceRef.current);
                          lastStatusDebounceRef.current = setTimeout(
                            () => navigate({ last_status: next }),
                            400,
                          );
                        }}
                        className="h-8 text-xs"
                        placeholder={t("projects.reports.status.lastStatus")}
                        autoComplete="off"
                      />
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("note") ? (
                <AppTableHead onResizeStart={resize("note")}>
                  <AppTableColumnHeader
                    title={t("projects.reports.status.note")}
                    sortActive={sort === "note"}
                    sortOrder={sortOrder}
                    onSortAsc={() => navigate({ sort: "note", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "note", order: "desc" })}
                    onClearSort={() =>
                      navigate({
                        sort: PROJECT_STATUS_REPORT_DEFAULT_SORT,
                        order: PROJECT_STATUS_REPORT_DEFAULT_ORDER,
                      })
                    }
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>
                <p>{t("projects.reports.status.empty")}</p>
              </AppTableEmptyRow>
            ) : (
              filtered.map((r) => {
                const statusKey = resolveProjectStatusBadgeKey(r.project_status);
                const showPrimaryBadge = statusKey !== null && statusKey in statusLabels;
                const view = projectViewById[r.project_id];
                return (
                  <TableRow key={r.project_id}>
                    {layout.isColumnVisible("code") ? (
                      <AppTableCell className="font-mono text-xs text-muted-foreground">
                        {r.project_code ?? "—"}
                      </AppTableCell>
                    ) : null}
                    <AppTableCell className="font-medium">
                      <button
                        type="button"
                        className="ui-link text-left"
                        onClick={() => {
                          router.push(Routes.projects.project(r.project_id));
                        }}
                      >
                        {r.project_name}
                      </button>
                    </AppTableCell>
                    {layout.isColumnVisible("status") ? (
                      <AppTableCell className="py-2">
                        {showPrimaryBadge ? (
                          <Badge
                            variant={projectStatusBadgeVariant(statusKey!)}
                            className="max-w-full truncate text-[0.65rem]"
                          >
                            {statusLabels[statusKey as keyof typeof statusLabels]}
                          </Badge>
                        ) : statusKey ? (
                          <Badge
                            variant={projectStatusBadgeVariant(statusKey)}
                            className="max-w-full truncate text-[0.65rem]"
                          >
                            {r.project_status}
                          </Badge>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("lastReport") ? (
                      <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                        {formatDateTime(r.last_reported_at)}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("lastStatus") ? (
                      <AppTableCell className="text-xs text-muted-foreground">
                        {formatProjectStatusLabel(r.last_status, statusLabels) ?? "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("note") ? (
                      <AppTableCell
                        className="max-w-0 truncate text-sm text-muted-foreground"
                        title={r.last_note ?? undefined}
                      >
                        {r.last_note ?? "—"}
                      </AppTableCell>
                    ) : null}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>
      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("projects.reports.status.title")}
      </div>
    </ListBrowsePageFrame>
  );
}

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
import { Input } from "@/components/ui/input";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import type {
  ProjectCustomerOption,
  ProjectFinanceLinkOption,
} from "@/components/projects/ProjectCreateDialog";
import {
  useProjectMilestonesReportLayout,
  type ProjectMilestonesReportColumnId,
} from "@/components/projects/use-project-milestones-report-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import {
  PROJECT_MILESTONES_REPORT_PATH,
  projectMilestonesReportUrl,
  type ProjectMilestonesReportUrlParams,
} from "./project-milestones-report-url";
import {
  parseProjectMilestonesSort,
  sortProjectMilestonesReportRows,
  type ProjectMilestonesReportRow,
} from "./project-milestones-report-filters";

export type { ProjectMilestonesReportRow } from "./project-milestones-report-filters";

type Props = {
  rows: ProjectMilestonesReportRow[];
  projectViewById: Record<string, ProjectFormInitial>;
  canWrite: boolean;
  tenantId: string;
  customers: ProjectCustomerOption[];
  offersForEdit: ProjectFinanceLinkOption[];
  ordersForEdit: ProjectFinanceLinkOption[];
  canLinkFinance: boolean;
  overdueParam?: string;
  sortField: string;
  sortOrder: string;
  codeParam?: string;
  milestoneParam?: string;
  filterError?: string;
};

export function ProjectMilestonesReportClient({
  rows,
  projectViewById,
  canWrite: _unused_canWrite,
  tenantId: _unused_tenantId,
  customers: _unused_customers,
  offersForEdit: _unused_offersForEdit,
  ordersForEdit: _unused_ordersForEdit,
  canLinkFinance: _unused_canLinkFinance,
  overdueParam = "",
  sortField,
  sortOrder,
  codeParam = "",
  milestoneParam = "",
  filterError,
}: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [codeVal, setCodeVal] = useState(codeParam);
  const [milestoneVal, setMilestoneVal] = useState(milestoneParam);
  const codeDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const milestoneDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setCodeVal(codeParam), [codeParam]);
  useEffect(() => setMilestoneVal(milestoneParam), [milestoneParam]);

  const layout = useProjectMilestonesReportLayout(t);
  const resize = (id: ProjectMilestonesReportColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const overdueLabels = useMemo(
    () => ({
      "": t("common.all"),
      yes: t("projects.reports.milestones.yes"),
      no: t("projects.reports.milestones.no"),
    }),
    [t],
  );

  const resolvedSort = useMemo(
    () => parseProjectMilestonesSort(sortField, sortOrder),
    [sortField, sortOrder],
  );

  const tableFiltersActive =
    overdueParam !== "" ||
    codeParam.trim() !== "" ||
    milestoneParam.trim() !== "" ||
    resolvedSort.field !== "due" ||
    resolvedSort.order !== "asc";
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const searched = !q
      ? rows
      : rows.filter((r) => {
          const view = projectViewById[r.project_id];
          return [r.project_code, r.project_name, r.title, r.project_id, view?.customer_name].some(
            (field) => field?.toLowerCase().includes(q),
          );
        });
    return sortProjectMilestonesReportRows(searched, resolvedSort.field, resolvedSort.order);
  }, [rows, projectViewById, query, resolvedSort]);

  function navigate(patch: Partial<ProjectMilestonesReportUrlParams>) {
    router.replace(
      projectMilestonesReportUrl({
        overdue: patch.overdue ?? overdueParam,
        sort: patch.sort ?? sortField,
        order: patch.order ?? sortOrder,
        code: patch.code ?? codeParam,
        milestone: patch.milestone ?? milestoneParam,
      }),
      { scroll: false },
    );
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    router.replace(PROJECT_MILESTONES_REPORT_PATH, { scroll: false });
  }

  function formatDate(value: string | null): string {
    if (!value) return "—";
    const parsed = fmt.date(value);
    return parsed || "—";
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("projects.reports.milestones.pageTitle")}
        searchId="pmr-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as ProjectMilestonesReportColumnId, visible)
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
              layout.getWidth(id as ProjectMilestonesReportColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("code") ? (
                <AppTableHead onResizeStart={resize("code")}>
                  <AppTableColumnHeader
                    title={t("common.id")}
                    sortable={false}
                    filterActive={Boolean(codeParam.trim())}
                    filterPanel={
                      <Input
                        type="search"
                        value={codeVal}
                        onChange={(e) => {
                          const next = e.target.value;
                          setCodeVal(next);
                          if (codeDebounceRef.current) clearTimeout(codeDebounceRef.current);
                          codeDebounceRef.current = setTimeout(() => navigate({ code: next }), 400);
                        }}
                        className="h-8 text-xs"
                        placeholder={t("common.id")}
                        autoComplete="off"
                      />
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              <AppTableHead onResizeStart={resize("name")}>
                <AppTableColumnHeader
                  title={t("projects.reports.milestones.project")}
                  sortActive={resolvedSort.field === "project"}
                  sortOrder={resolvedSort.order}
                  onSortAsc={() => navigate({ sort: "project", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "project", order: "desc" })}
                  onClearSort={() => navigate({ sort: "due", order: "asc" })}
                />
              </AppTableHead>
              {layout.isColumnVisible("milestone") ? (
                <AppTableHead onResizeStart={resize("milestone")}>
                  <AppTableColumnHeader
                    title={t("projects.reports.milestones.milestone")}
                    sortActive={resolvedSort.field === "milestone"}
                    sortOrder={resolvedSort.order}
                    onSortAsc={() => navigate({ sort: "milestone", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "milestone", order: "desc" })}
                    onClearSort={() => navigate({ sort: "due", order: "asc" })}
                    filterActive={Boolean(milestoneParam.trim())}
                    filterPanel={
                      <Input
                        type="search"
                        value={milestoneVal}
                        onChange={(e) => {
                          const next = e.target.value;
                          setMilestoneVal(next);
                          if (milestoneDebounceRef.current) clearTimeout(milestoneDebounceRef.current);
                          milestoneDebounceRef.current = setTimeout(
                            () => navigate({ milestone: next }),
                            400,
                          );
                        }}
                        className="h-8 text-xs"
                        placeholder={t("projects.reports.milestones.milestone")}
                        autoComplete="off"
                      />
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("due") ? (
                <AppTableHead onResizeStart={resize("due")}>
                  <AppTableColumnHeader
                    title={t("projects.reports.milestones.due")}
                    sortActive={resolvedSort.field === "due"}
                    sortOrder={resolvedSort.order}
                    onSortAsc={() => navigate({ sort: "due", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "due", order: "desc" })}
                    onClearSort={() => navigate({ sort: "due", order: "asc" })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("overdue") ? (
                <AppTableHead onResizeStart={resize("overdue")}>
                  <AppTableColumnHeader
                    title={t("projects.reports.milestones.overdue")}
                    sortable={false}
                    filterValue={overdueParam}
                    filterActive={Boolean(overdueParam)}
                    filterOptions={[
                      { value: "", label: overdueLabels[""] },
                      { value: "yes", label: overdueLabels.yes },
                      { value: "no", label: overdueLabels.no },
                    ]}
                    onFilterChange={(v) => navigate({ overdue: v })}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>
                <p>{t("projects.reports.milestones.empty")}</p>
              </AppTableEmptyRow>
            ) : (
              filtered.map((r) => {
                const view = projectViewById[r.project_id];
                return (
                  <TableRow key={r.id}>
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
                    {layout.isColumnVisible("milestone") ? (
                      <AppTableCell className="text-sm">{r.title}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("due") ? (
                      <AppTableCell className="text-xs tabular-nums text-muted-foreground">
                        {formatDate(r.due_date)}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("overdue") ? (
                      <AppTableCell className="py-2">
                        <Badge
                          variant={r.overdue ? "destructive" : "secondary"}
                          className="text-[0.65rem]"
                        >
                          {r.overdue ? t("projects.reports.milestones.yes") : t("projects.reports.milestones.no")}
                        </Badge>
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
        {filtered.length} {t("projects.reports.milestones.title")}
      </div>
    </ListBrowsePageFrame>
  );
}

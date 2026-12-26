"use client";
import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useAtlasCreateQuery } from "@/lib/ai/use-atlas-create-query";
import { useT } from "@/i18n/useT";
import {
  ProjectFormDialog,
  type ProjectFormInitial,
} from "@/components/projects/ProjectFormDialog";
import {
  ProjectCreateDialog,
  type ProjectCustomerOption,
  type ProjectFinanceLinkOption,
} from "@/components/projects/ProjectCreateDialog";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { ProjectsBrowseTable } from "@/components/projects/ProjectsBrowseTable";
import { EntityDocumentCreateProvider } from "@/components/documents/EntityDocumentCreateProvider";
import { OrgChartDialog } from "@/components/projects/OrgChartDialog";
import { ProjectsBrowseOrgChartHeaderButton } from "@/components/projects/ProjectOrgChartOpenButton";
import { useProjectsBrowseLayout, type ProjectBrowseColumnId } from "@/components/projects/use-projects-browse-layout";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { Routes } from "@/lib/routes";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { projectBrowseStatusFilterOptions } from "@/lib/projects/project-browse-status-filter-options";
import {
  PROJECTS_LIST_DEFAULT_PARAMS,
  projectsListFiltersActive,
} from "./projects-list-url";
import { useProjectsListNav } from "./use-projects-list-nav";
import {
  filterProjectBrowseRows,
  sortProjectBrowseRows,
} from "../_lib/projects-browse-client-query";
import type { ProjectBrowseRow } from "../_lib/load-project-browse-data";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";
import { projectsKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type Props = {
  projects: ProjectBrowseRow[];
  projectViewById: Record<string, ProjectFormInitial>;
  favoriteIds: string[];
  filter: string;
  sort: string;
  order: string;
  statusParam?: string;
  dateFromParam?: string;
  dateToParam?: string;
  filterCodeParam?: string;
  filterNameParam?: string;
  filterError?: string;
  tenantId: string;
  canWrite: boolean;
  canSiteLogRead?: boolean;
  canSiteLogWrite?: boolean;
  canSiteLogManagePlan?: boolean;
  customers: ProjectCustomerOption[];
  offersForCreate: ProjectFinanceLinkOption[];
  ordersForCreate: ProjectFinanceLinkOption[];
  offersForEdit: ProjectFinanceLinkOption[];
  ordersForEdit: ProjectFinanceLinkOption[];
  canLinkFinance: boolean;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  financeCreateOptions: FinanceDocumentCreateFormOptions;
};
export function ProjectsListClient({
  projects: projectsProp,
  projectViewById,
  favoriteIds: favoriteIdsProp,
  filter,
  sort,
  order,
  statusParam = "",
  dateFromParam = "",
  dateToParam = "",
  filterCodeParam = "",
  filterNameParam = "",
  filterError,
  tenantId,
  canWrite,
  canSiteLogRead = true,
  canSiteLogWrite = false,
  canSiteLogManagePlan = false,
  customers,
  offersForCreate,
  ordersForCreate,
  offersForEdit,
  ordersForEdit,
  canLinkFinance,
  documentMenuCapabilities,
  financeCreateOptions,
}: Props) {
  const t = useT();
  const router = useRouter();
  const navigate = useProjectsListNav();
  const { tenantId: scopedTenantId } = useQueryScope();
  const queryTenantId = tenantId || scopedTenantId;
  const listParams = {
    filter,
    sort,
    order,
    status: statusParam,
    date_from: dateFromParam,
    date_to: dateToParam,
    filter_code: filterCodeParam,
    filter_name: filterNameParam,
  };
  const listKey = projectsKeys.list(queryTenantId, listParams);
  const projects = useRscSeededQuery({
    queryKey: listKey,
    initialData: projectsProp,
  });
  const favoriteIds = useRscSeededQuery({
    queryKey: [...listKey, "favoriteIds"] as const,
    initialData: favoriteIdsProp,
  });
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [createOpen, setCreateOpen] = useState(false);
  useAtlasCreateQuery(canWrite, () => setCreateOpen(true));
  const [projectEdit, setProjectEdit] = useState<ProjectFormInitial | null>(null);
  const searchParams = useSearchParams();
  const editProjectId = searchParams.get("edit");
  useEffect(() => {
    if (!canWrite || !editProjectId) return;
    const view = projectViewById[editProjectId];
    if (view) setProjectEdit(view);
  }, [canWrite, editProjectId, projectViewById]);
  const [orgChartOpen, setOrgChartOpen] = useState(false);
  const [orgChartProjectId, setOrgChartProjectId] = useState("");

  function openOrgChart(projectId = "") {
    setOrgChartProjectId(projectId);
    setOrgChartOpen(true);
  }

  const tableLayout = useProjectsBrowseLayout(t);

  const allLabel = t("projects.list.statusAll");

  const codeFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(projects, (p) => p.code, allLabel),
    [projects, allLabel],
  );

  const nameFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(projects, (p) => p.name, allLabel),
    [projects, allLabel],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterProjectBrowseRows(projects, {
      query,
      projectViewById,
      status: statusParam,
      date_from: dateFromParam,
      date_to: dateToParam,
      filter_code: filterCodeParam,
      filter_name: filterNameParam,
    });
    return sortProjectBrowseRows(filteredRows, sort, order, projectViewById);
  }, [
    projects,
    projectViewById,
    query,
    statusParam,
    dateFromParam,
    dateToParam,
    filterCodeParam,
    filterNameParam,
    sort,
    order,
  ]);

  const tableFiltersActive = projectsListFiltersActive({
    sort,
    order,
    status: statusParam,
    date_from: dateFromParam,
    date_to: dateToParam,
    filter_code: filterCodeParam,
    filter_name: filterNameParam,
  });
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    navigate(PROJECTS_LIST_DEFAULT_PARAMS);
    clearListSearchQuery();
  }

  return (
    <EntityDocumentCreateProvider
      options={financeCreateOptions}
      enabled={documentMenuCapabilities.canWriteFinance}
    >
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("projects.list.title")}
        searchId="pl-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("common.filter")}
              filtersActive={Boolean(statusParam || filterCodeParam || filterNameParam)}
              fields={[
                {
                  id: "status",
                  label: t("common.status"),
                  value: statusParam,
                  onChange: (value) => navigate({ status: value }),
                  options: projectBrowseStatusFilterOptions(t),
                },
                {
                  id: "code",
                  label: t("common.code"),
                  value: filterCodeParam,
                  onChange: (value) => navigate({ filter_code: value }),
                  options: codeFilterOptions,
                },
                {
                  id: "name",
                  label: t("common.name"),
                  value: filterNameParam,
                  onChange: (value) => navigate({ filter_name: value }),
                  options: nameFilterOptions,
                },
              ]}
            />
            <ProjectsBrowseOrgChartHeaderButton onClick={() => openOrgChart()} />
            <ListTableColumnVisibility
              columns={tableLayout.toggleableColumns}
              visibility={tableLayout.visibility}
              onVisibilityChange={(id, visible) =>
                tableLayout.setColumnVisible(id as ProjectBrowseColumnId, visible)
              }
            />
          </>
        }
        exportActions={
          <FinanceListCsvExportActions
            csvHref={`${Routes.projects.root}/export.csv`}
            excelHref={`${Routes.projects.root}/export-excel.csv`}
            csvLabel={t("projects.list.linkExportCsv")}
            excelLabel={t("projects.list.linkExportExcelCsv")}
            intro={t("projects.list.exportsIntro")}
          />
        }
      />
      {canWrite ? (
        <>
          <ProjectCreateDialog
            open={createOpen}
            onOpenChange={setCreateOpen}
            tenantId={tenantId}
            customers={customers}
            offers={offersForCreate}
            orders={ordersForCreate}
            canLinkFinance={canLinkFinance}
          />
          <ProjectFormDialog
            open={projectEdit !== null}
            onOpenChange={(open) => {
              if (!open) setProjectEdit(null);
            }}
            project={projectEdit}
            tenantId={tenantId}
            customers={customers}
            offers={offersForEdit}
            orders={ordersForEdit}
            canLinkFinance={canLinkFinance}
          />
        </>
      ) : null}
      <OrgChartDialog
        open={orgChartOpen}
        onOpenChange={setOrgChartOpen}
        initialProjectId={orgChartProjectId}
      />
      {filterError && (
        <p className="text-sm text-[var(--status-bad-fg)]">{t("projects.list.errorPrefix")} {filterError}</p>
      )}
      <ListBrowseTableSlot>
        <ProjectsBrowseTable
        projects={filtered}
        projectViewById={projectViewById}
        favoriteIds={favoriteIds}
        actionsMode="list"
        emptyMessage={t("projects.list.noProjects")}
        onOpenOrgChart={openOrgChart}
        onFavoriteChange={() => router.refresh()}
        layout={tableLayout}
        browseHeaderControls={{
          sort,
          order,
          statusParam,
          dateFromParam,
          dateToParam,
          codeFilter: filterCodeParam,
          nameFilter: filterNameParam,
          codeFilterOptions,
          nameFilterOptions,
          onSort: (column, sortOrder) => navigate({ sort: column, order: sortOrder }),
          onClearSort: () => navigate({ sort: "name", order: "asc" }),
          onStatusChange: (value) => navigate({ status: value }),
          onDateFromChange: (value) => navigate({ date_from: value }),
          onDateToChange: (value) => navigate({ date_to: value }),
          onCodeFilterChange: (value) => navigate({ filter_code: value }),
          onNameFilterChange: (value) => navigate({ filter_name: value }),
        }}
        documentMenuCapabilities={documentMenuCapabilities}
      />
      </ListBrowseTableSlot>
      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("projects.title")}
      </div>
    </ListBrowsePageFrame>
    </EntityDocumentCreateProvider>
  );
}

"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useT } from "@/i18n/useT";
import type { ProjectBrowseRow } from "@/app/(main)/dashboard/projects/_lib/load-project-browse-data";
import {
  filterProjectBrowseRows,
  PROJECTS_BROWSE_DEFAULT_QUERY,
  projectsBrowseQueryActive,
  sortProjectBrowseRows,
} from "@/app/(main)/dashboard/projects/_lib/projects-browse-client-query";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import type { ProjectFinanceLinkOption } from "@/components/projects/ProjectCreateDialog";
import { ProjectsBrowseTable } from "@/components/projects/ProjectsBrowseTable";
import { EntityDocumentCreateProvider } from "@/components/documents/EntityDocumentCreateProvider";
import { OrgChartDialog } from "@/components/projects/OrgChartDialog";
import { ProjectsBrowseOrgChartHeaderButton } from "@/components/projects/ProjectOrgChartOpenButton";
import {
  useProjectsBrowseLayout,
  type ProjectBrowseColumnId,
} from "@/components/projects/use-projects-browse-layout";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { projectBrowseStatusFilterOptions } from "@/lib/projects/project-browse-status-filter-options";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { projectsKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

type RecentProjectRow = ProjectBrowseRow & { last_viewed_at: string };

type Props = {
  projects: RecentProjectRow[];
  projectViewById: Record<string, ProjectFormInitial>;
  favoriteIds: string[];
  canWrite: boolean;
  tenantId: string;
  offersForEdit: ProjectFinanceLinkOption[];
  ordersForEdit: ProjectFinanceLinkOption[];
  canLinkFinance: boolean;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  financeCreateOptions: FinanceDocumentCreateFormOptions;
};

export function ProjectsRecentClient({
  projects: projectsProp,
  projectViewById,
  favoriteIds: favoriteIdsProp,
  canWrite: _unused_canWrite,
  tenantId,
  offersForEdit: _unused_offersForEdit,
  ordersForEdit: _unused_ordersForEdit,
  canLinkFinance: _unused_canLinkFinance,
  documentMenuCapabilities,
  financeCreateOptions,
}: Props) {
  const t = useT();
  const router = useRouter();
  const { tenantId: scopedTenantId } = useQueryScope();
  const queryTenantId = tenantId || scopedTenantId;
  const recentKey = projectsKeys.recent(queryTenantId);
  const projects = useRscSeededQuery({
    queryKey: recentKey,
    initialData: projectsProp,
  });
  const favoriteIds = useRscSeededQuery({
    queryKey: [...recentKey, "favoriteIds"] as const,
    initialData: favoriteIdsProp,
  });
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(PROJECTS_BROWSE_DEFAULT_QUERY);
  const [orgChartOpen, setOrgChartOpen] = useState(false);
  const [orgChartProjectId, setOrgChartProjectId] = useState("");

  function openOrgChart(projectId = "") {
    setOrgChartProjectId(projectId);
    setOrgChartOpen(true);
  }

  const tableLayout = useProjectsBrowseLayout(t, {
    storageKey: "easy-erp:projects-browse-recent-v7",
    includeLastViewed: true,
  });

  const lastViewedAtByProjectId = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.id, p.last_viewed_at])),
    [projects],
  );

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
      status: browseQuery.status,
      date_from: browseQuery.date_from,
      date_to: browseQuery.date_to,
      filter_code: browseQuery.filter_code,
      filter_name: browseQuery.filter_name,
    });
    return sortProjectBrowseRows(
      filteredRows,
      browseQuery.sort,
      browseQuery.order,
      projectViewById,
    );
  }, [projects, projectViewById, query, browseQuery]);

  const tableFiltersActive = projectsBrowseQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(PROJECTS_BROWSE_DEFAULT_QUERY);
  }

  return (
    <EntityDocumentCreateProvider
      options={financeCreateOptions}
      enabled={documentMenuCapabilities.canWriteFinance}
    >
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("projects.recent.title")}
        searchId="projects-recent-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("common.filter")}
              filtersActive={Boolean(
                browseQuery.status || browseQuery.filter_code || browseQuery.filter_name,
              )}
              fields={[
                {
                  id: "status",
                  label: t("common.status"),
                  value: browseQuery.status,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, status: value })),
                  options: projectBrowseStatusFilterOptions(t),
                },
                {
                  id: "code",
                  label: t("common.code"),
                  value: browseQuery.filter_code,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, filter_code: value })),
                  options: codeFilterOptions,
                },
                {
                  id: "name",
                  label: t("common.name"),
                  value: browseQuery.filter_name,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, filter_name: value })),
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
      />
      <OrgChartDialog
        open={orgChartOpen}
        onOpenChange={setOrgChartOpen}
        initialProjectId={orgChartProjectId}
      />
      {projects.length === 0 ? (
        <div className="ui-section p-8 text-center text-[var(--shell-text-muted)]">
          <p className="text-sm">{t("projects.recent.empty")}</p>
          <Link href="/dashboard/projects/list" className="mt-2 inline-block text-sm ui-link">
            {t("projects.hub.toList")}
          </Link>
        </div>
      ) : (
        <>
          <ListBrowseTableSlot>
            <ProjectsBrowseTable
              projects={filtered}
              projectViewById={projectViewById}
              favoriteIds={favoriteIds}
              actionsMode="recent"
              emptyMessage={t("projects.list.noProjects")}
              onOpenOrgChart={openOrgChart}
              onFavoriteChange={() => router.refresh()}
              lastViewedAtByProjectId={lastViewedAtByProjectId}
              layout={tableLayout}
              browseHeaderControls={{
                sort: browseQuery.sort,
                order: browseQuery.order,
                statusParam: browseQuery.status,
                dateFromParam: browseQuery.date_from,
                dateToParam: browseQuery.date_to,
                codeFilter: browseQuery.filter_code,
                nameFilter: browseQuery.filter_name,
                codeFilterOptions,
                nameFilterOptions,
                onSort: (column, order) =>
                  setBrowseQuery((prev) => ({ ...prev, sort: column, order })),
                onClearSort: () =>
                  setBrowseQuery((prev) => ({
                    ...prev,
                    sort: PROJECTS_BROWSE_DEFAULT_QUERY.sort,
                    order: PROJECTS_BROWSE_DEFAULT_QUERY.order,
                  })),
                onStatusChange: (value) =>
                  setBrowseQuery((prev) => ({ ...prev, status: value })),
                onDateFromChange: (value) =>
                  setBrowseQuery((prev) => ({ ...prev, date_from: value })),
                onDateToChange: (value) =>
                  setBrowseQuery((prev) => ({ ...prev, date_to: value })),
                onCodeFilterChange: (value) =>
                  setBrowseQuery((prev) => ({ ...prev, filter_code: value })),
                onNameFilterChange: (value) =>
                  setBrowseQuery((prev) => ({ ...prev, filter_name: value })),
              }}
              documentMenuCapabilities={documentMenuCapabilities}
            />
          </ListBrowseTableSlot>
          <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
            {filtered.length} {t("projects.title")}
          </div>
        </>
      )}
    </ListBrowsePageFrame>
    </EntityDocumentCreateProvider>
  );
}

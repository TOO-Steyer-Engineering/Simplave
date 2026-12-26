"use client";

import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { usePanelRef } from "react-resizable-panels";
import { setProjectsWorkspaceListCollapsed } from "@/app/(main)/dashboard/projects/_actions/workspace-prefs";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { BackButton } from "@/components/ui/back-button";
import { Button } from "@/components/ui/button";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import {
  DEFAULT_PROJECT_L3_TAB,
  PROJECT_L3_TABS,
  projectCanonicalHref,
  resolveContextTab,
} from "@/lib/nav/arni-menu-ia";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { projectBrowseStatusFilterOptions } from "@/lib/projects/project-browse-status-filter-options";
import { Routes } from "@/lib/routes";
import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { appToast } from "@/lib/ui/app-toast";
import {
  ProjectsWorkspaceDetailHeaderSlotProvider,
  useProjectsWorkspaceDetailHeaderSlotRender,
} from "./ProjectsWorkspaceDetailHeaderSlot";
import { ProjectsBrowseList } from "./ProjectsBrowseList";
import type { ProjectBrowseRow } from "./_lib/load-project-browse-data";
import {
  PROJECTS_BROWSE_DEFAULT_QUERY,
  filterProjectBrowseRows,
  projectsBrowseQueryActive,
  sortProjectBrowseRows,
  type ProjectsBrowseQueryState,
} from "./_lib/projects-browse-client-query";
import {
  PROJECTS_WORKSPACE_DASHBOARD_ID,
  groupProjectsWorkspaceList,
  projectsWorkspaceMobileDetailTitle,
} from "./_lib/projects-workspace-list";

const PROJECT_LIST_MIN_PX = 280;
const PROJECT_LIST_DEFAULT_SIZE = "34%";
const PROJECT_LIST_RAIL_PX = 60;
const PROJECT_LIST_RAIL_MIN_PX = 56;
const PROJECT_LIST_RAIL_MAX_PX = 64;
const PROJECT_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

function ProjectsWorkspaceDetailHeaderActions() {
  const actions = useProjectsWorkspaceDetailHeaderSlotRender();
  if (!actions) return null;
  return <div className="flex shrink-0 items-center">{actions}</div>;
}

type Props = {
  projects: ProjectBrowseRow[];
  favoriteIds: string[];
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  selectedId: string;
  /** Handy: Übersicht als Vollansicht (`?view=dashboard`). */
  mobileOverview?: boolean;
  /** Server-geladene Collapse-Präferenz (Rail in Task 3). */
  initialListCollapsed?: boolean;
  children: ReactNode;
};

export function ProjectsWorkspaceSplit({
  projects,
  favoriteIds,
  documentMenuCapabilities,
  selectedId,
  mobileOverview = false,
  initialListCollapsed = false,
  children,
}: Props) {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const isMobile = useIsMobile();
  const listPanelRef = usePanelRef();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [listCollapsed, setListCollapsed] = useState(initialListCollapsed);
  const [browseQuery, setBrowseQuery] = useState<ProjectsBrowseQueryState>(
    PROJECTS_BROWSE_DEFAULT_QUERY,
  );

  const railCollapsed = listCollapsed && !isMobile;

  const railProjects = useMemo(() => {
    const { favorites, rest } = groupProjectsWorkspaceList(projects, favoriteIds);
    return [...favorites, ...rest];
  }, [favoriteIds, projects]);

  const filtered = useMemo(() => {
    const searched = filterProjectBrowseRows(projects, {
      query,
      filter_code: browseQuery.filter_code,
      filter_name: browseQuery.filter_name,
    });
    const narrowed = filterProjectBrowseRows(searched, {
      status: browseQuery.status,
      date_from: browseQuery.date_from,
      date_to: browseQuery.date_to,
    });
    const favoriteSet = new Set(favoriteIds);
    const pinned = groupProjectsWorkspaceList(searched, favoriteIds).favorites;
    const rest = sortProjectBrowseRows(
      narrowed.filter((row) => !favoriteSet.has(row.id)),
      browseQuery.sort,
      browseQuery.order,
    );
    return [...pinned, ...rest];
  }, [browseQuery, favoriteIds, projects, query]);

  const listProjects = railCollapsed ? railProjects : filtered;

  const tableFiltersActive = projectsBrowseQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";
  const dashboardSelected = selectedId === PROJECTS_WORKSPACE_DASHBOARD_ID;
  const showMobileDetail = Boolean(isMobile && (!dashboardSelected || mobileOverview));
  const selectedProject = projects.find((row) => row.id === selectedId);
  const mobileDetailTitle = projectsWorkspaceMobileDetailTitle({
    selectedId,
    dashboardId: PROJECTS_WORKSPACE_DASHBOARD_ID,
    projectName: selectedProject?.name,
    overviewLabel: t("nav.arni.uebersicht"),
  });

  useEffect(() => {
    if (isMobile) return;
    listPanelRef.current?.resize(
      railCollapsed ? `${PROJECT_LIST_RAIL_PX}px` : PROJECT_LIST_DEFAULT_SIZE,
    );
  }, [isMobile, railCollapsed]);

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(PROJECTS_BROWSE_DEFAULT_QUERY);
  }

  async function toggleCollapsed() {
    const next = !listCollapsed;
    setListCollapsed(next);
    const result = await setProjectsWorkspaceListCollapsed(next);
    if (!result.ok) {
      setListCollapsed(!next);
      appToast.error(t("saveState.feedback.saveFailed"));
    }
  }

  function selectDashboard() {
    router.push(
      isMobile ? `${Routes.projects.root}?view=dashboard` : Routes.projects.root,
    );
  }

  function selectProject(projectId: string) {
    const tab = resolveContextTab(
      searchParams.get("tab"),
      PROJECT_L3_TABS,
      DEFAULT_PROJECT_L3_TAB,
    );
    router.push(projectCanonicalHref(projectId, tab));
  }

  function backToList() {
    router.push(Routes.projects.root);
  }

  const listToolbarEnd = (
    <ListBrowseFiltersPopover
      title={t("common.filter")}
      filtersActive={Boolean(browseQuery.status || browseQuery.filter_name)}
      fields={[
        {
          id: "status",
          label: t("common.status"),
          value: browseQuery.status,
          onChange: (value) => setBrowseQuery((prev) => ({ ...prev, status: value })),
          options: projectBrowseStatusFilterOptions(t),
        },
        {
          type: "text",
          id: "name",
          label: t("common.name"),
          value: browseQuery.filter_name,
          onChange: (value) => setBrowseQuery((prev) => ({ ...prev, filter_name: value })),
        },
      ]}
    />
  );

  const listExportActions = (
    <FinanceListCsvExportActions
      csvHref={`${Routes.projects.root}/export.csv`}
      excelHref={`${Routes.projects.root}/export-excel.csv`}
      csvLabel={t("projects.list.linkExportCsv")}
      excelLabel={t("projects.list.linkExportExcelCsv")}
      intro={t("projects.list.exportsIntro")}
    />
  );

  const listCollapseToggle = !isMobile ? (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      className="shrink-0"
      onClick={() => void toggleCollapsed()}
      title={
        railCollapsed ? t("projects.workspace.expandList") : t("projects.workspace.collapseList")
      }
      aria-label={
        railCollapsed ? t("projects.workspace.expandList") : t("projects.workspace.collapseList")
      }
    >
      <ChevronLeft className="size-4" aria-hidden />
    </Button>
  ) : null;

  const listHeaderActions = !isMobile && !railCollapsed ? (
    <>
      {listExportActions}
      {listToolbarEnd}
      {listCollapseToggle}
    </>
  ) : null;

  const listPanel = (
    <ProjectsBrowseList
      projects={listProjects}
      favoriteIds={favoriteIds}
      selectedId={selectedId}
      onSelectDashboard={selectDashboard}
      onSelectProject={selectProject}
      documentMenuCapabilities={documentMenuCapabilities}
      headerActions={listHeaderActions}
      variant={railCollapsed ? "rail" : "full"}
      onToggleCollapsed={railCollapsed ? () => void toggleCollapsed() : undefined}
    />
  );

  const detailPanel = (
    <ProjectsWorkspaceDetailHeaderSlotProvider>
      <section className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden">
        {isMobile ? (
          <header className="flex h-9 min-h-9 min-w-0 shrink-0 items-center gap-3 px-3">
            <BackButton aria-label={t("common.back")} onClick={backToList} />
            <h1
              className="min-w-0 flex-1 truncate text-sm font-semibold"
              title={mobileDetailTitle}
            >
              {mobileDetailTitle}
            </h1>
            <ProjectsWorkspaceDetailHeaderActions />
          </header>
        ) : null}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      </section>
    </ProjectsWorkspaceDetailHeaderSlotProvider>
  );

  return (
    <ListBrowsePageFrame>
      {isMobile && !showMobileDetail ? (
        <ListBrowsePageHeader
          title={t("projects.list.title")}
          searchId="projects-workspace-search"
          searchValue={query}
          onSearchChange={() => {}}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={listToolbarEnd}
          exportActions={listExportActions}
        />
      ) : null}

      <ListBrowseTableSlot fillAvailable>
        <div className={HUB_SHELL_CLASS}>
          {isMobile ? (
            showMobileDetail ? detailPanel : listPanel
          ) : (
            <ResizablePanelGroup
              orientation="horizontal"
              className="min-h-0 min-w-0 flex-1 overflow-hidden"
            >
              <ResizablePanel
                id="projects-workspace-list"
                panelRef={listPanelRef}
                defaultSize={railCollapsed ? `${PROJECT_LIST_RAIL_PX}px` : PROJECT_LIST_DEFAULT_SIZE}
                minSize={
                  railCollapsed ? `${PROJECT_LIST_RAIL_MIN_PX}px` : `${PROJECT_LIST_MIN_PX}px`
                }
                maxSize={railCollapsed ? `${PROJECT_LIST_RAIL_MAX_PX}px` : undefined}
                disabled={railCollapsed}
                className="min-w-0 overflow-hidden"
              >
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
              </ResizablePanel>
              <ResizableHandle disabled={railCollapsed} />
              <ResizablePanel
                id="projects-workspace-detail"
                defaultSize="66%"
                minSize={`${PROJECT_DETAIL_MIN_PX}px`}
                className="min-w-0 overflow-hidden"
              >
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{detailPanel}</div>
              </ResizablePanel>
            </ResizablePanelGroup>
          )}
        </div>
      </ListBrowseTableSlot>

      {!showMobileDetail ? (
        <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
          {filtered.length} {t("projects.title")}
        </div>
      ) : null}
    </ListBrowsePageFrame>
  );
}

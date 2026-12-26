"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useT } from "@/i18n/useT";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import {
  AppTable,
  AppTableBody,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableRow,
} from "@/components/ui/app-table";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { ProjectViewDialog } from "@/components/projects/ProjectViewDialog";
import {
  SiteLogQualityDot,
  SiteLogQualityIndicator,
} from "@/components/projects/site-log/SiteLogQualityDot";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  filterAndSortSiteLogsOverviewRows,
  phaseProgressPct,
} from "./site-logs-overview-filters";
import {
  SITE_LOGS_OVERVIEW_DEFAULT_PARAMS,
  SITE_LOGS_OVERVIEW_PATH,
  siteLogsOverviewFiltersActive,
  siteLogsOverviewUrl,
  type SiteLogsOverviewUrlParams,
} from "./site-logs-overview-url";
import type { SiteLogOverviewRow } from "./site-logs-overview-types";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";

export type { SiteLogOverviewRow } from "./site-logs-overview-types";

type Props = {
  rows: SiteLogOverviewRow[];
  projectViewById: Record<string, ProjectFormInitial>;
  canSiteLogWrite: boolean;
  canSiteLogManagePlan: boolean;
  filter: string;
  sort: string;
  order: string;
  qualityParam?: string;
  planParam?: string;
  lastToParam?: string;
  entriesMinParam?: string;
  filterProjectNameParam?: string;
  openProjectIdParam?: string;
};

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

const TABLE_COL_SPAN = 6;

const SITE_LOGS_OVERVIEW_COLUMN_IDS = [
  "quality",
  "project",
  "lastEntry",
  "entries30d",
  "phaseProgress",
  "plan",
] as const;

const SITE_LOGS_OVERVIEW_COL_WIDTHS: Record<(typeof SITE_LOGS_OVERVIEW_COLUMN_IDS)[number], number> = {
  quality: 168,
  project: 280,
  lastEntry: 168,
  entries30d: 112,
  phaseProgress: 112,
  plan: 88,
};

export function SiteLogsOverviewClient({
  rows,
  projectViewById,
  canSiteLogWrite,
  canSiteLogManagePlan,
  filter,
  sort,
  order,
  qualityParam = "",
  planParam = "",
  lastToParam = "",
  entriesMinParam = "",
  filterProjectNameParam = "",
  openProjectIdParam = "",
}: Props) {
  const t = useT();
  const router = useRouter();
  const search = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [entriesMinVal, setEntriesMinVal] = useState(entriesMinParam);
  const initialOpenId =
    openProjectIdParam && projectViewById[openProjectIdParam] ? openProjectIdParam : null;
  const [openProjectId, setOpenProjectId] = useState<string | null>(initialOpenId);
  const [siteLogOpen, setSiteLogOpen] = useState(Boolean(initialOpenId));
  const entriesMinDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => setEntriesMinVal(entriesMinParam), [entriesMinParam]);

  const projectFilterLabels = useMemo(
    () => ({
      active: t("projects.siteLog.overview.filters.active"),
      archived: t("projects.siteLog.overview.filters.archived"),
      all: t("projects.siteLog.overview.filters.all"),
    }),
    [t],
  );

  const qualityFilterLabels = useMemo(
    () => ({
      good: t("projects.siteLog.quality.good"),
      warning: t("projects.siteLog.quality.warning"),
      critical: t("projects.siteLog.quality.critical"),
      none: t("projects.siteLog.quality.none"),
    }),
    [t],
  );

  const allLabel = t("projects.list.statusAll");

  const projectNameFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(rows, (r) => r.project_name, allLabel),
    [rows, allLabel],
  );

  const tableFiltersActive = siteLogsOverviewFiltersActive({
    filter,
    sort,
    order,
    quality: qualityParam,
    plan: planParam,
    last_to: lastToParam,
    entries_min: entriesMinParam,
    filter_project_name: filterProjectNameParam,
  });
  const browseFiltersActive = tableFiltersActive || search.trim() !== "";

  const filtered = useMemo(() => {
    const tableRows = filterAndSortSiteLogsOverviewRows(rows, {
      filter,
      sort,
      order,
      quality: qualityParam,
      plan: planParam,
      last_to: lastToParam,
      entries_min: entriesMinParam,
      filter_project_name: filterProjectNameParam,
    });

    const q = search.trim().toLowerCase();
    if (!q) return tableRows;

    return tableRows.filter(
      (r) =>
        r.project_name.toLowerCase().includes(q) ||
        (r.project_code ?? "").toLowerCase().includes(q),
    );
  }, [
    rows,
    search,
    filter,
    sort,
    order,
    qualityParam,
    planParam,
    lastToParam,
    entriesMinParam,
    filterProjectNameParam,
  ]);

  const selectedProject = openProjectId ? projectViewById[openProjectId] ?? null : null;

  function navigate(patch: Partial<SiteLogsOverviewUrlParams>) {
    router.replace(
      siteLogsOverviewUrl({
        filter: patch.filter ?? filter,
        sort: patch.sort ?? sort,
        order: patch.order ?? order,
        quality: patch.quality ?? qualityParam,
        plan: patch.plan ?? planParam,
        last_to: patch.last_to ?? lastToParam,
        entries_min: patch.entries_min ?? entriesMinParam,
        filter_project_name: patch.filter_project_name ?? filterProjectNameParam,
      }),
      { scroll: false },
    );
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    router.replace(SITE_LOGS_OVERVIEW_PATH, { scroll: false });
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("projects.siteLog.overviewTitle")}
        searchId="site-logs-overview-search"
        searchValue={search}
        onSearchChange={() => {}}
        searchPlaceholder={t("projects.siteLog.overviewSearch")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
      />
      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(SITE_LOGS_OVERVIEW_COLUMN_IDS, (id) =>
              SITE_LOGS_OVERVIEW_COL_WIDTHS[id],
            )}
          />
          <AppTableHeader>
            <TableRow>
              <AppTableHead className="w-10">
                <AppTableColumnHeader
                  title={t("projects.siteLog.overview.columns.quality")}
                  sortActive={sort === "quality"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "quality", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "quality", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort,
                      order: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order,
                    })
                  }
                  filterValue={qualityParam}
                  filterActive={Boolean(qualityParam)}
                  filterOptions={[
                    { value: "", label: t("projects.siteLog.overview.filters.qualityAll") },
                    {
                      value: "good",
                      label: qualityFilterLabels.good,
                      leading: <SiteLogQualityDot status="good" />,
                    },
                    {
                      value: "warning",
                      label: qualityFilterLabels.warning,
                      leading: <SiteLogQualityDot status="warning" />,
                    },
                    {
                      value: "critical",
                      label: qualityFilterLabels.critical,
                      leading: <SiteLogQualityDot status="critical" />,
                    },
                    {
                      value: "none",
                      label: qualityFilterLabels.none,
                      leading: <SiteLogQualityDot status="none" />,
                    },
                  ]}
                  onFilterChange={(v) => navigate({ quality: v })}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("projects.siteLog.overview.columns.project")}
                  sortActive={sort === "name"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "name", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "name", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort,
                      order: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order,
                    })
                  }
                  filterValue={filterProjectNameParam}
                  filterActive={
                    filter !== SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.filter ||
                    Boolean(filterProjectNameParam)
                  }
                  filterOptions={projectNameFilterOptions}
                  onFilterChange={(v) => navigate({ filter_project_name: v })}
                  menuContentClassName="max-h-64 overflow-y-auto"
                  filterPanel={
                    <NativeSelect
                      value={filter}
                      className="w-full"
                      onChange={(e) => navigate({ filter: e.target.value })}
                      aria-label={t("projects.siteLog.overview.columns.project")}
                    >
                      <option value="active">{projectFilterLabels.active}</option>
                      <option value="archived">{projectFilterLabels.archived}</option>
                      <option value="all">{projectFilterLabels.all}</option>
                    </NativeSelect>
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("projects.siteLog.overview.columns.lastEntry")}
                  sortActive={sort === "last_entry"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "last_entry", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "last_entry", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort,
                      order: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order,
                    })
                  }
                  filterActive={Boolean(lastToParam)}
                  filterPanel={
                    <DatePicker
                      className="w-full [&_input]:h-8 [&_input]:text-xs"
                      value={lastToParam}
                      onChange={(v) => navigate({ last_to: v })}
                      aria-label={t("common.to")}
                    />
                  }
                  menuContentClassName="min-w-52"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("projects.siteLog.overview.columns.entries30d")}
                  sortActive={sort === "entries_30d"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "entries_30d", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "entries_30d", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort,
                      order: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order,
                    })
                  }
                  filterActive={Boolean(entriesMinParam.trim())}
                  filterPanel={
                    <Input
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={entriesMinVal}
                      onChange={(e) => {
                        const next = e.target.value;
                        setEntriesMinVal(next);
                        if (entriesMinDebounceRef.current) {
                          clearTimeout(entriesMinDebounceRef.current);
                        }
                        entriesMinDebounceRef.current = setTimeout(
                          () => navigate({ entries_min: next }),
                          400,
                        );
                      }}
                      className="h-8 text-xs"
                      placeholder={t("projects.siteLog.overview.filters.entriesMinPlaceholder")}
                    />
                  }
                  menuContentClassName="min-w-44"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("projects.siteLog.overview.columns.phaseProgress")}
                  sortActive={sort === "phase_progress"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "phase_progress", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "phase_progress", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort,
                      order: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order,
                    })
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("projects.siteLog.overview.columns.plan")}
                  sortActive={sort === "plan"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "plan", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "plan", order: "desc" })}
                  onClearSort={() =>
                    navigate({
                      sort: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.sort,
                      order: SITE_LOGS_OVERVIEW_DEFAULT_PARAMS.order,
                    })
                  }
                  filterValue={planParam}
                  filterActive={Boolean(planParam)}
                  filterOptions={[
                    { value: "", label: t("projects.siteLog.overview.filters.planAll") },
                    { value: "yes", label: t("common.yes") },
                    { value: "no", label: t("common.no") },
                  ]}
                  onFilterChange={(v) => navigate({ plan: v })}
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <AppTableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={TABLE_COL_SPAN}>
                <p>{t("projects.siteLog.overview.empty")}</p>
              </AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const phasePct = phaseProgressPct(row);
                return (
                  <TableRow
                    key={row.project_id}
                    className="cursor-pointer"
                    onClick={() => {
                      setOpenProjectId(row.project_id);
                      setSiteLogOpen(true);
                    }}
                  >
                    <AppTableCell>
                      <SiteLogQualityIndicator
                        status={row.quality_status}
                        label={t(`projects.siteLog.quality.${row.quality_status}`)}
                      />
                    </AppTableCell>
                    <AppTableCell>
                      <div className="font-medium">{row.project_name}</div>
                      {row.project_code ? (
                        <div className="text-xs text-muted-foreground">{row.project_code}</div>
                      ) : null}
                    </AppTableCell>
                    <AppTableCell>{formatDateTime(row.last_occurred_at)}</AppTableCell>
                    <AppTableCell>{row.entries_last_30_days}</AppTableCell>
                    <AppTableCell>{phasePct !== null ? `${phasePct}%` : "—"}</AppTableCell>
                    <AppTableCell>
                      {row.has_plan ? t("common.yes") : t("common.no")}
                    </AppTableCell>
                  </TableRow>
                );
              })
            )}
          </AppTableBody>
        </AppTable>
      </ListBrowseTableSlot>
      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("projects.title")}
      </div>

      <ProjectViewDialog
        open={!!selectedProject}
        onOpenChange={(open) => {
          if (!open) {
            setOpenProjectId(null);
            setSiteLogOpen(false);
          }
        }}
        project={selectedProject}
        canSiteLogRead
        canSiteLogWrite={canSiteLogWrite}
        canSiteLogManagePlan={canSiteLogManagePlan}
        initialSiteLogOpen={siteLogOpen}
      />
    </ListBrowsePageFrame>
  );
}

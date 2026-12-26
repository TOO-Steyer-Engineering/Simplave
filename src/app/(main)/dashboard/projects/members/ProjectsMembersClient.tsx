"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { Trash2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { ProjectMemberRoleBadgeSelect } from "@/components/projects/ProjectMemberRoleBadgeSelect";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import {
  useProjectMembersBrowseLayout,
  type ProjectMembersBrowseColumnId,
} from "@/components/projects/use-project-members-browse-layout";
import type { ProjectFormInitial } from "@/components/projects/ProjectFormDialog";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import {
  ProjectDetailFolderToolbar,
  useProjectDetailFolderToolbarOptional,
} from "@/components/projects/ProjectDetailFolderToolbar";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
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
import { Badge } from "@/components/ui/badge";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { Button } from "@/components/ui/button";
import { AreaCreateMemberDialog } from "@/components/shell/AreaCreateMemberDialog";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { partnerCanonicalHref } from "@/lib/nav/module-hub-tabs";
import {
  type MemberDetailTab,
  type PartnersMembersHubParams,
} from "@/lib/finance/partners-members-hub-url";
import { usePartnersMembersHubNav } from "@/lib/finance/use-partners-members-hub-nav";
import { Routes } from "@/lib/routes";
import {
  PROJECT_MEMBER_ROLE_VALUES,
  memberRoleI18nKey,
} from "@/lib/projects/project-members-ui-patterns";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import {
  removeProjectMember,
  updateMemberNote,
  updateMemberVendor,
  updateProjectMemberRole,
} from "@/app/(main)/dashboard/projects/members/actions";
import type {
  ProjectMemberBrowseRow,
  ProjectMemberEmployeeOption,
  ProjectMemberProjectOption,
  ProjectMemberVendorOption,
} from "./_lib/project-members-types";
import {
  aggregateProjectMembersByEmployee,
  filterProjectMemberRows,
  findMemberPersonAggregate,
  projectMemberEmployeeDisplayName,
  projectMembersFiltersActive,
  sortProjectMemberRows,
  type ProjectMembersBrowseQuery,
} from "./_lib/project-members-client-query";
import { buildDistinctTextFilterOptions } from "@/lib/ui/text-column-filter-options";
import { MemberDetailPanel } from "./MemberDetailPanel";
import { MembersBrowseList } from "./MembersBrowseList";

type Props = {
  rows: ProjectMemberBrowseRow[];
  projects: ProjectMemberProjectOption[];
  employees: ProjectMemberEmployeeOption[];
  vendors: ProjectMemberVendorOption[];
  projectViewById: Record<string, ProjectFormInitial>;
  canManage: boolean;
  browseQuery: ProjectMembersBrowseQuery;
  /** Set when rendered in Beteiligte-Hub (split). Omitted in project-detail folder. */
  hubParams?: PartnersMembersHubParams;
};

const MEMBER_LIST_MIN_PX = 280;
const MEMBER_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

function employeeDisplayName(row: ProjectMemberBrowseRow) {
  return projectMemberEmployeeDisplayName(row);
}

function projectDisplayName(row: ProjectMemberBrowseRow) {
  return row.projectCode ? `${row.projectCode} — ${row.projectName}` : row.projectName;
}

export function ProjectsMembersClient({
  rows,
  projects,
  vendors,
  projectViewById,
  canManage,
  browseQuery,
  hubParams,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const isMobile = useIsMobile();
  const hubNav = usePartnersMembersHubNav();
  const folderToolbar = useProjectDetailFolderToolbarOptional();
  const inFolderRow = Boolean(folderToolbar);
  const hubSplit = Boolean(hubParams) && !inFolderRow;
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [folderEmployeeId, setFolderEmployeeId] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [folderDetailTab, setFolderDetailTab] = useState<MemberDetailTab>("core");
  const [, startTransition] = useTransition();

  const layout = useProjectMembersBrowseLayout(t);
  const resize = (id: ProjectMembersBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const showActions = canManage && layout.isColumnVisible("actions");
  const selectedEmployeeId = hubParams?.employeeId ?? folderEmployeeId;
  const showMobileDetail = Boolean(
    isMobile && selectedEmployeeId && (hubSplit || inFolderRow),
  );

  const visibleColumnIds = useMemo(() => {
    const ids = layout.visibleColumnIds.filter((id) => {
      if (id === "actions" && !canManage) return false;
      if (id === "project" && inFolderRow) return false;
      return true;
    });
    return ids as ProjectMembersBrowseColumnId[];
  }, [layout.visibleColumnIds, canManage, inFolderRow]);

  const tableMinWidth = useMemo(
    () => visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [visibleColumnIds, layout],
  );

  const roleFilterLabels = useMemo(
    () =>
      Object.fromEntries(
        PROJECT_MEMBER_ROLE_VALUES.map((role) => [
          role,
          t(`projects.members.role.${memberRoleI18nKey(role)}`),
        ]),
      ),
    [t],
  );

  const allLabel = t("projects.list.statusAll");

  const employeeFilterOptions = useMemo(
    () =>
      buildDistinctTextFilterOptions(rows, (row) => projectMemberEmployeeDisplayName(row), allLabel),
    [rows, allLabel],
  );

  const noteFilterOptions = useMemo(
    () => buildDistinctTextFilterOptions(rows, (row) => row.comment, allLabel),
    [rows, allLabel],
  );

  const filtered = useMemo(() => {
    const filteredRows = filterProjectMemberRows(rows, {
      query,
      projectId: browseQuery.project,
      role: browseQuery.role,
      filter_employee: browseQuery.filter_employee,
      filter_note: browseQuery.filter_note,
    });
    return sortProjectMemberRows(filteredRows, browseQuery.sort, browseQuery.order);
  }, [rows, query, browseQuery]);

  const personList = useMemo(
    () => aggregateProjectMembersByEmployee(filtered),
    [filtered],
  );

  const selectedPerson = useMemo(
    () => findMemberPersonAggregate(rows, selectedEmployeeId),
    [rows, selectedEmployeeId],
  );

  const tableFiltersActive = projectMembersFiltersActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function navigate(next: Partial<ProjectMembersBrowseQuery>) {
    const params = new URLSearchParams();
    const merged = { ...browseQuery, ...next };
    if (merged.project) params.set("project", merged.project);
    if (merged.role) params.set("role", merged.role);
    if (merged.filter_employee) params.set("filter_employee", merged.filter_employee);
    if (merged.filter_note) params.set("filter_note", merged.filter_note);
    if (merged.sort && merged.sort !== "employee") params.set("sort", merged.sort);
    if (merged.order && merged.order !== "asc") params.set("order", merged.order);
    if (hubParams?.employeeId) params.set("employeeId", hubParams.employeeId);
    if (hubParams?.detailTab && hubParams.detailTab !== "core") {
      params.set("detailTab", hubParams.detailTab);
    }
    const qs = params.toString();
    const base = partnerCanonicalHref("members");
    router.push(qs ? `${base}&${qs}` : base);
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    const params = new URLSearchParams();
    if (hubParams?.employeeId) params.set("employeeId", hubParams.employeeId);
    if (hubParams?.detailTab && hubParams.detailTab !== "core") {
      params.set("detailTab", hubParams.detailTab);
    }
    const qs = params.toString();
    const base = partnerCanonicalHref("members");
    router.push(qs ? `${base}&${qs}` : base);
  }

  function rowKey(row: ProjectMemberBrowseRow) {
    return `${row.projectId}:${row.employeeId}`;
  }

  function selectPerson(employeeId: string) {
    if (!hubSplit) return;
    hubNav({ employeeId, detailTab: "core" });
  }

  function openPerson(employeeId: string) {
    if (hubSplit) {
      selectPerson(employeeId);
      return;
    }
    if (inFolderRow) {
      setFolderEmployeeId(employeeId);
      setFolderDetailTab("core");
      return;
    }
    router.push(Routes.hr.employee(employeeId));
  }

  function runRowAction(key: string, action: () => Promise<void>) {
    setActionError(null);
    setPendingKey(key);
    startTransition(async () => {
      try {
        await action();
        router.refresh();
      } catch (err) {
        setActionError(err instanceof Error ? err.message : t("projects.members.actionError"));
      } finally {
        setPendingKey(null);
      }
    });
  }

  const memberTableTools = (
    <>
      {canManage ? (
        <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setAddOpen(true)}>
          <UserPlus className="size-4" aria-hidden />
          {t("projects.members.addEmployee")}
        </Button>
      ) : null}
      <FinanceListCsvExportActions
        csvHref={`${Routes.finance.partners}/members/export.csv`}
        excelHref={`${Routes.finance.partners}/members/export-excel.csv`}
        csvLabel={t("projects.members.linkExportCsv")}
        excelLabel={t("projects.members.linkExportExcelCsv")}
        intro={t("projects.members.exportsIntro")}
      />
      {!inFolderRow ? (
        <ListBrowseFiltersPopover
          title={t("common.filter")}
          filtersActive={Boolean(
            browseQuery.project || browseQuery.role || browseQuery.filter_employee,
          )}
          fields={[
            {
              id: "project",
              label: t("projects.members.colProject"),
              value: browseQuery.project,
              onChange: (value) => navigate({ project: value }),
              options: [
                { value: "", label: t("projects.list.filterAll") },
                ...projects.map((project) => ({
                  value: project.id,
                  label: project.code ? `${project.code} — ${project.name}` : project.name,
                })),
              ],
            },
            {
              id: "role",
              label: t("projects.members.role.label"),
              value: browseQuery.role,
              onChange: (value) => navigate({ role: value }),
              options: [
                { value: "", label: t("projects.list.filterAll") },
                ...PROJECT_MEMBER_ROLE_VALUES.map((role) => ({
                  value: role,
                  label: roleFilterLabels[role] ?? role,
                })),
              ],
            },
            {
              id: "employee",
              label: t("projects.members.colEmployee"),
              value: browseQuery.filter_employee,
              onChange: (value) => navigate({ filter_employee: value }),
              options: employeeFilterOptions,
            },
          ]}
        />
      ) : null}
      {!hubSplit ? (
        <ListTableColumnVisibility
          columns={layout.toggleableColumns}
          visibility={layout.visibility}
          onVisibilityChange={(id, visible) =>
            layout.setColumnVisible(id as ProjectMembersBrowseColumnId, visible)
          }
        />
      ) : null}
    </>
  );

  const listTable = (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(visibleColumnIds, (id) =>
          layout.getWidth(id as ProjectMembersBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {layout.isColumnVisible("project") && !inFolderRow ? (
            <AppTableHead onResizeStart={resize("project")}>
              <AppTableColumnHeader
                title={t("projects.members.colProject")}
                sortActive={browseQuery.sort === "project"}
                sortOrder={browseQuery.order}
                onSortAsc={() => navigate({ sort: "project", order: "asc" })}
                onSortDesc={() => navigate({ sort: "project", order: "desc" })}
                onClearSort={() => navigate({ sort: "employee", order: "asc" })}
                filterOptions={[
                  { value: "", label: t("projects.list.filterAll") },
                  ...projects.map((project) => ({
                    value: project.id,
                    label: project.code ? `${project.code} — ${project.name}` : project.name,
                  })),
                ]}
                filterValue={browseQuery.project}
                onFilterChange={(value) => navigate({ project: value })}
                filterActive={Boolean(browseQuery.project)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("employee") ? (
            <AppTableHead onResizeStart={resize("employee")}>
              <AppTableColumnHeader
                title={t("projects.members.colEmployee")}
                sortActive={browseQuery.sort === "employee"}
                sortOrder={browseQuery.order}
                onSortAsc={() => navigate({ sort: "employee", order: "asc" })}
                onSortDesc={() => navigate({ sort: "employee", order: "desc" })}
                onClearSort={() => navigate({ sort: "employee", order: "asc" })}
                filterValue={browseQuery.filter_employee}
                filterActive={Boolean(browseQuery.filter_employee)}
                filterOptions={employeeFilterOptions}
                onFilterChange={(value) => navigate({ filter_employee: value })}
                menuContentClassName="max-h-64 overflow-y-auto"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("employeeNumber") ? (
            <AppTableHead onResizeStart={resize("employeeNumber")}>
              <AppTableColumnHeader
                title={t("projects.members.colEmployeeNumber")}
                sortable={false}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("role") ? (
            <AppTableHead onResizeStart={resize("role")}>
              <AppTableColumnHeader
                title={t("projects.members.role.label")}
                sortable={false}
                filterOptions={[
                  { value: "", label: t("projects.list.filterAll") },
                  ...PROJECT_MEMBER_ROLE_VALUES.map((role) => ({
                    value: role,
                    label: roleFilterLabels[role] ?? role,
                  })),
                ]}
                filterValue={browseQuery.role}
                onFilterChange={(value) => navigate({ role: value })}
                filterActive={Boolean(browseQuery.role)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("vendor") ? (
            <AppTableHead onResizeStart={resize("vendor")}>
              <AppTableColumnHeader
                title={t("projects.members.colVendor")}
                sortable={false}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("note") ? (
            <AppTableHead onResizeStart={resize("note")}>
              <AppTableColumnHeader
                title={t("projects.members.note.label")}
                sortActive={browseQuery.sort === "note"}
                sortOrder={browseQuery.order}
                onSortAsc={() => navigate({ sort: "note", order: "asc" })}
                onSortDesc={() => navigate({ sort: "note", order: "desc" })}
                onClearSort={() => navigate({ sort: "employee", order: "asc" })}
                filterValue={browseQuery.filter_note}
                filterActive={Boolean(browseQuery.filter_note)}
                filterOptions={noteFilterOptions}
                onFilterChange={(value) => navigate({ filter_note: value })}
                menuContentClassName="max-h-64 overflow-y-auto"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("updatedAt") ? (
            <AppTableHead onResizeStart={resize("updatedAt")}>
              <AppTableColumnHeader
                title={t("projects.members.colUpdated")}
                sortActive={browseQuery.sort === "updatedAt"}
                sortOrder={browseQuery.order}
                onSortAsc={() => navigate({ sort: "updatedAt", order: "asc" })}
                onSortDesc={() => navigate({ sort: "updatedAt", order: "desc" })}
                onClearSort={() => navigate({ sort: "employee", order: "asc" })}
              />
            </AppTableHead>
          ) : null}
          {showActions ? (
            <AppTableHead onResizeStart={resize("actions")}>
              <AppTableColumnHeader
                title={t("projects.members.colActions")}
                sortable={false}
              />
            </AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {filtered.length === 0 ? (
          <AppTableEmptyRow colSpan={visibleColumnIds.length}>
            {t("projects.members.empty")}
          </AppTableEmptyRow>
        ) : (
          filtered.map((row) => {
            const key = rowKey(row);
            const pending = pendingKey === key;
            const view = projectViewById[row.projectId];

            const rowActions: ListTableRowAction[] = [
              {
                id: "open-member",
                label: t("finance.partners.selectMember"),
                onSelect: () => openPerson(row.employeeId),
              },
              ...(view && !inFolderRow
                ? [
                    {
                      id: "open-project",
                      label: t("common.details"),
                      onSelect: () => router.push(Routes.projects.project(row.projectId)),
                    },
                  ]
                : []),
              ...(!view && !inFolderRow
                ? [
                    {
                      id: "open-project-page",
                      label: t("projects.list.open"),
                      onSelect: () => {
                        window.location.href = Routes.projects.project(row.projectId);
                      },
                    },
                  ]
                : []),
              ...(showActions
                ? [
                    {
                      id: "remove",
                      label: t("projects.members.remove"),
                      icon: <Trash2 className="size-4 text-destructive" aria-hidden />,
                      onSelect: () =>
                        runRowAction(key, () =>
                          removeProjectMember({
                            project_id: row.projectId,
                            employee_id: row.employeeId,
                          }),
                        ),
                      variant: "destructive" as const,
                      separatorBefore: true,
                      disabled: pending,
                    },
                  ]
                : []),
            ];

            return (
              <AppTableContextRow
                key={row.id}
                contextMenuActions={rowActions}
              >
                {layout.isColumnVisible("project") && !inFolderRow ? (
                  <AppTableCell>
                    <div className="flex min-w-0 flex-col gap-0.5">
                      {view ? (
                        <ListTablePrimaryLink
                          label={projectDisplayName(row)}
                          onClick={() => router.push(Routes.projects.project(row.projectId))}
                        />
                      ) : (
                        <Link
                          href={Routes.projects.project(row.projectId)}
                          className="truncate text-left text-sm font-medium text-[var(--theme-link)] hover:underline"
                          title={projectDisplayName(row)}
                        >
                          {projectDisplayName(row)}
                        </Link>
                      )}
                      {!row.projectIsActive ? (
                        <Badge variant="neutral" className="w-fit text-[10px]">
                          {t("projects.detail.archived")}
                        </Badge>
                      ) : null}
                    </div>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("employee") ? (
                  <AppTableCell>
                    <ListTablePrimaryLink
                      label={employeeDisplayName(row)}
                      onClick={() => openPerson(row.employeeId)}
                    />
                    {!row.employeeIsActive ? (
                      <span className="text-muted-foreground">
                        {" "}
                        {t("projects.members.inactive")}
                      </span>
                    ) : null}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("employeeNumber") ? (
                  <AppTableCell>
                    <span className="truncate text-sm text-muted-foreground">
                      {row.employeeNumber ?? "—"}
                    </span>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("role") ? (
                  <AppTableCell>
                    {canManage ? (
                      <ProjectMemberRoleBadgeSelect
                        value={row.memberRole}
                        disabled={pending}
                        label={t(`projects.members.role.${memberRoleI18nKey(row.memberRole)}`)}
                        roleLabel={(role) =>
                          t(`projects.members.role.${memberRoleI18nKey(role)}`)
                        }
                        onChange={(role) =>
                          runRowAction(key, () =>
                            updateProjectMemberRole({
                              project_id: row.projectId,
                              employee_id: row.employeeId,
                              member_role: role,
                            }),
                          )
                        }
                      />
                    ) : (
                      <Badge variant="secondary">
                        {t(`projects.members.role.${memberRoleI18nKey(row.memberRole)}`)}
                      </Badge>
                    )}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("vendor") ? (
                  <AppTableCell>
                    {row.memberRole === "external" ? (
                      canManage ? (
                        <NativeSelect
                          value={row.vendorId ?? ""}
                          disabled={pending}
                          className="w-full min-w-0"
                          onChange={(e) =>
                            runRowAction(key, () =>
                              updateMemberVendor({
                                project_id: row.projectId,
                                employee_id: row.employeeId,
                                vendor_id: e.target.value || null,
                              }),
                            )
                          }
                        >
                          <option value="">{t("projects.members.selectVendor")}</option>
                          {vendors.map((vendor) => (
                            <option key={vendor.id} value={vendor.id}>
                              {vendor.name}
                            </option>
                          ))}
                        </NativeSelect>
                      ) : (
                        <span className="block truncate text-sm text-muted-foreground">
                          {row.vendorName ?? "—"}
                        </span>
                      )
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("note") ? (
                  <AppTableCell>
                    {canManage ? (
                      <Input
                        key={`${key}:${row.comment ?? ""}`}
                        defaultValue={row.comment ?? ""}
                        disabled={pending}
                        className="min-w-0 text-xs"
                        placeholder="—"
                        onBlur={(e) => {
                          const next = e.target.value.trim();
                          const prev = (row.comment ?? "").trim();
                          if (next === prev) return;
                          runRowAction(key, () =>
                            updateMemberNote({
                              project_id: row.projectId,
                              employee_id: row.employeeId,
                              comment: next,
                            }),
                          );
                        }}
                      />
                    ) : (
                      <span className="block truncate text-sm text-muted-foreground">
                        {row.comment ?? "—"}
                      </span>
                    )}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("updatedAt") ? (
                  <AppTableCell>
                    <span className="text-sm text-muted-foreground">
                      {fmt.date(row.updatedAt)}
                    </span>
                  </AppTableCell>
                ) : null}
                {showActions ? (
                  <AppTableCell data-mobile-browse-actions="">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      disabled={pending}
                      aria-label={t("projects.members.remove")}
                      onClick={() =>
                        runRowAction(key, () =>
                          removeProjectMember({
                            project_id: row.projectId,
                            employee_id: row.employeeId,
                          }),
                        )
                      }
                    >
                      <Trash2 className="size-4 text-destructive" aria-hidden />
                    </Button>
                  </AppTableCell>
                ) : null}
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );

  const hubPersonList = hubSplit ? (
    <MembersBrowseList
      persons={personList}
      emptyMessage={t("projects.members.empty")}
      selectedEmployeeId={selectedEmployeeId}
      onSelect={selectPerson}
      headerActions={!isMobile ? memberTableTools : undefined}
    />
  ) : null;

  const detailPanel =
    hubSplit || (inFolderRow && Boolean(selectedEmployeeId)) ? (
      <MemberDetailPanel
        data={selectedPerson}
        tab={hubParams?.detailTab ?? folderDetailTab}
        onTabChange={(detailTab: MemberDetailTab) => {
          if (hubSplit) hubNav({ detailTab });
          else setFolderDetailTab(detailTab);
        }}
        onBack={
          isMobile
            ? () => {
                if (hubSplit) hubNav({ employeeId: "" });
                else setFolderEmployeeId("");
              }
            : undefined
        }
        canManage={canManage}
        vendors={vendors}
        pendingKey={pendingKey}
        notesPending={pendingKey?.startsWith("notes:") ?? false}
        onUpdateRole={(row, role) =>
          runRowAction(rowKey(row), () =>
            updateProjectMemberRole({
              project_id: row.projectId,
              employee_id: row.employeeId,
              member_role: role,
            }),
          )
        }
        onUpdateVendor={(row, vendorId) =>
          runRowAction(rowKey(row), () =>
            updateMemberVendor({
              project_id: row.projectId,
              employee_id: row.employeeId,
              vendor_id: vendorId,
            }),
          )
        }
        onSaveNotes={(updates) =>
          runRowAction(`notes:${selectedEmployeeId}`, async () => {
            for (const { row, comment } of updates) {
              await updateMemberNote({
                project_id: row.projectId,
                employee_id: row.employeeId,
                comment,
              });
            }
          })
        }
        onRemove={(row) =>
          runRowAction(rowKey(row), () =>
            removeProjectMember({
              project_id: row.projectId,
              employee_id: row.employeeId,
            }),
          )
        }
      />
    ) : null;

  return (
    <ListBrowsePageFrame>
      {canManage ? (
        <AreaCreateMemberDialog open={addOpen} onOpenChange={setAddOpen} defaultProjectId={browseQuery.project ?? ""} />
      ) : null}
      {!showMobileDetail && !hubSplit ? (
        inFolderRow ? (
          <ProjectDetailFolderToolbar>{memberTableTools}</ProjectDetailFolderToolbar>
        ) : (
          <ListBrowsePageHeader
            title={t("projects.members.pageTitle")}
            searchId="project-members-search"
            searchValue={query}
            onSearchChange={() => {}}
            filtersActive={browseFiltersActive}
            onResetFilters={resetBrowseFilters}
            toolbarEnd={memberTableTools}
          />
        )
      ) : null}

      {isMobile && !showMobileDetail && hubSplit ? (
        <ListBrowsePageHeader
          title={t("projects.members.pageTitle")}
          searchId="project-members-search"
          searchValue={query}
          onSearchChange={() => {}}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={memberTableTools}
        />
      ) : null}

      {actionError ? (
        <p className="px-1 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      ) : null}

      {hubSplit ? (
        <ListBrowseTableSlot fillAvailable>
          <div className={HUB_SHELL_CLASS}>
            {isMobile ? (
              showMobileDetail ? (
                detailPanel
              ) : (
                <div className="h-full min-h-0 min-w-0 overflow-hidden">{hubPersonList}</div>
              )
            ) : (
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-0 min-w-0 flex-1 overflow-hidden"
              >
                <ResizablePanel
                  id="partners-members-list"
                  defaultSize="34%"
                  minSize={`${MEMBER_LIST_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{hubPersonList}</div>
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel
                  id="partners-members-detail"
                  defaultSize="66%"
                  minSize={`${MEMBER_DETAIL_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{detailPanel}</div>
                </ResizablePanel>
              </ResizablePanelGroup>
            )}
          </div>
        </ListBrowseTableSlot>
      ) : showMobileDetail ? (
        <ListBrowseTableSlot fillAvailable>
          <div className={HUB_SHELL_CLASS}>{detailPanel}</div>
        </ListBrowseTableSlot>
      ) : (
        <ListBrowseTableSlot>{listTable}</ListBrowseTableSlot>
      )}

      {!showMobileDetail ? (
        <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
          {t("projects.members.countFormat", {
            count: hubSplit ? personList.length : filtered.length,
          })}
        </p>
      ) : null}
    </ListBrowsePageFrame>
  );
}

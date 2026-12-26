"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { Upload } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EmployeesBrowseList } from "@/components/hr/EmployeesBrowseList";
import type { EmployeeBrowseRow } from "@/components/hr/EmployeesBrowseTable";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { EmployeeFormDialog } from "@/components/hr/EmployeeFormDialog";
import { EmployeeAccountDialog } from "./EmployeeAccountDialog";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { Button } from "@/components/ui/button";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { useT } from "@/i18n/useT";
import { useIsMobile } from "@/hooks/use-mobile";
import { MOBILE_TAP_SECONDARY_TARGET_CLASS } from "@/lib/ui/mobile-tap";
import { Routes } from "@/lib/routes";
import { employeeDisplayName } from "@/lib/hr/employee-modal-types";
import type { EmployeeDetailTab } from "@/lib/hr/employee-detail-href";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { hrKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { EmployeeDetailPanel } from "./EmployeeDetailPanel";
import type { EmployeeDetailPayload } from "./[employeeId]/types";
import {
  EMPLOYEES_HUB_DEFAULT_PARAMS,
  employeesHubUrl,
  employeesListFiltersActive,
  type EmployeesHubParsedParams,
  type EmployeesListUrlParams,
} from "./employees-list-url";
import { useEmployeesHubNav } from "./use-employees-hub-nav";

const EMPLOYEE_LIST_MIN_PX = 280;
const EMPLOYEE_DETAIL_MIN_PX = 520;
const HUB_SHELL_CLASS =
  "flex min-h-0 flex-1 flex-col overflow-hidden rounded-none border-0 bg-transparent shadow-none";

type DeptLoc = { id: string; name: string };
type ManagerOption = { id: string; label: string };
type CostCenterOption = { id: string; code: string | null; name: string };

type Props = {
  employees: EmployeeBrowseRow[];
  costCenters: CostCenterOption[];
  departments: DeptLoc[];
  locations: DeptLoc[];
  managers: ManagerOption[];
  jobTitleOptions: string[];
  deptFilter: string;
  mgrFilter: string;
  jobFilter: string;
  locFilter: string;
  statusFilter: string;
  showLocationFilter: boolean;
  canWrite: boolean;
  canExport: boolean;
  canImport: boolean;
  canManageAccounts: boolean;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
  suggestedEmployeeNumber?: string | null;
  hubParams: EmployeesHubParsedParams;
  selectedEmployeeId: string;
  selectedEmployeeDetail: EmployeeDetailPayload | null;
};

export function HrEmployeesListClient({
  employees: employeesProp,
  costCenters,
  departments,
  locations,
  managers,
  jobTitleOptions,
  deptFilter,
  mgrFilter,
  jobFilter,
  locFilter,
  statusFilter,
  showLocationFilter,
  canWrite,
  canExport,
  canImport,
  canManageAccounts,
  documentMenuCapabilities,
  suggestedEmployeeNumber = null,
  hubParams,
  selectedEmployeeId,
  selectedEmployeeDetail,
}: Props) {
  const t = useT();
  const isMobile = useIsMobile();
  const router = useRouter();
  const pathname = usePathname();
  const hubNav = useEmployeesHubNav();
  const activeEmployeeId = hubParams.employee || (!isMobile ? selectedEmployeeId : "");
  const { tenantId } = useQueryScope();
  const employees = useRscSeededQuery({
    queryKey: hrKeys.employees(tenantId, {
      dept: deptFilter,
      mgr: mgrFilter,
      job: jobFilter,
      loc: locFilter,
      status: statusFilter,
    }),
    initialData: employeesProp,
  });
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [nameFilter, setNameFilter] = useState("");
  const [emailFilter, setEmailFilter] = useState("");
  const [accountEmployeeId, setAccountEmployeeId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const tableFiltersActive = employeesListFiltersActive({
    dept: deptFilter,
    mgr: mgrFilter,
    job: jobFilter,
    loc: locFilter,
    status: statusFilter,
  });
  const browseFiltersActive =
    tableFiltersActive ||
    query.trim() !== "" ||
    nameFilter.trim() !== "" ||
    emailFilter.trim() !== "";

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const nameQ = nameFilter.trim().toLowerCase();
    const emailQ = emailFilter.trim().toLowerCase();
    return employees.filter((e) => {
      const name = employeeDisplayName(e).toLowerCase();
      const email = (e.work_email ?? e.email ?? "").toLowerCase();
      if (nameQ && !name.includes(nameQ)) return false;
      if (emailQ && !email.includes(emailQ)) return false;
      if (!q) return true;
      const hay = [e.last_name, e.first_name, e.employee_number, e.email, e.work_email, e.job_title]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [employees, query, nameFilter, emailFilter]);

  function navigate(patch: Partial<EmployeesListUrlParams>) {
    hubNav({
      dept: patch.dept ?? deptFilter,
      mgr: patch.mgr ?? mgrFilter,
      job: patch.job ?? jobFilter,
      loc: patch.loc ?? locFilter,
      status: patch.status ?? statusFilter,
      employee: hubParams.employee,
      tab: hubParams.tab,
    });
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    setNameFilter("");
    setEmailFilter("");
    router.replace(employeesHubUrl(EMPLOYEES_HUB_DEFAULT_PARAMS, pathname), { scroll: false });
  }

  function openEmployeeView(id: string) {
    hubNav({ employee: id, tab: hubParams.tab });
  }

  function handleEmployeeSaved() {
    setCreateOpen(false);
  }

  const employeesListFilters = (
    <ListBrowseFiltersPopover
      title={t("common.filter")}
      filtersActive={tableFiltersActive || nameFilter.trim() !== "" || emailFilter.trim() !== ""}
      fields={[
                {
                  id: "name",
                  type: "text",
                  label: t("common.name"),
                  value: nameFilter,
                  placeholder: `${t("common.search")}…`,
                  onChange: setNameFilter,
                },
                {
                  id: "email",
                  type: "text",
                  label: t("dashboard.personnel.hrCore.employees.table.email"),
                  value: emailFilter,
                  placeholder: `${t("common.search")}…`,
                  onChange: setEmailFilter,
                },
                {
                  id: "status",
                  label: t("common.status"),
                  value: statusFilter,
                  onChange: (value) => navigate({ status: value }),
                  options: [
                    { value: "", label: t("dashboard.personnel.hrCore.employees.list.statusAll") },
                    { value: "active", label: t("common.active") },
                    { value: "inactive", label: t("common.inactive") },
                  ],
                },
                {
                  id: "dept",
                  label: t("dashboard.personnel.hrCore.employees.table.department"),
                  value: deptFilter,
                  onChange: (value) => navigate({ dept: value }),
                  options: [
                    { value: "", label: t("dashboard.personnel.hrCore.employees.list.statusAll") },
                    ...departments.map((d) => ({ value: d.id, label: d.name })),
                  ],
                },
                {
                  id: "job",
                  label: t("dashboard.personnel.hrCore.employees.table.job"),
                  value: jobFilter,
                  onChange: (value) => navigate({ job: value }),
                  options: [
                    { value: "", label: t("dashboard.personnel.hrCore.employees.list.statusAll") },
                    ...jobTitleOptions.map((job) => ({ value: job, label: job })),
                  ],
                },
                {
                  id: "mgr",
                  label: t("dashboard.personnel.hrCore.employees.table.manager"),
                  value: mgrFilter,
                  onChange: (value) => navigate({ mgr: value }),
                  options: [
                    { value: "", label: t("dashboard.personnel.hrCore.employees.list.statusAll") },
                    ...managers.map((m) => ({ value: m.id, label: m.label })),
                  ],
                },
                ...(showLocationFilter
                  ? [
                      {
                        id: "loc",
                        label: t("dashboard.personnel.hrCore.employees.table.location"),
                        value: locFilter,
                        onChange: (value: string) => navigate({ loc: value }),
                        options: [
                          { value: "", label: t("dashboard.personnel.hrCore.employees.list.statusAll") },
                          ...locations.map((l) => ({ value: l.id, label: l.name })),
                        ],
                      },
                    ]
                  : []),
              ]}
    />
  );

  const employeesListImportAction = canImport ? (
    <HoverCard>
      <HoverCardTrigger
        delay={10}
        closeDelay={100}
        render={
          <Button
            variant="outline"
            size={isMobile ? "icon" : "icon-sm"}
            className={isMobile ? MOBILE_TAP_SECONDARY_TARGET_CLASS : undefined}
            nativeButton={false}
            render={
              <Link
                href={Routes.hr.employeesImport}
                aria-label={t("dashboard.personnel.hrCore.employees.import.importOpen")}
              />
            }
          />
        }
      >
        <Upload aria-hidden />
      </HoverCardTrigger>
      <HoverCardContent
        side="bottom"
        align="end"
        sideOffset={8}
        className="flex w-64 flex-col gap-0.5"
      >
        <div className="font-semibold">
          {t("dashboard.personnel.hrCore.employees.import.importOpen")}
        </div>
        <div className="text-xs text-muted-foreground">
          {t("dashboard.personnel.hrCore.employees.import.importOpenDesc")}
        </div>
      </HoverCardContent>
    </HoverCard>
  ) : null;

  const employeesListExportActions = canExport ? (
    <FinanceListCsvExportActions
      csvHref={`${Routes.hr.employees}/export.csv`}
      excelHref={`${Routes.hr.employees}/export-excel.csv`}
      csvLabel={t("dashboard.personnel.hrCore.employees.list.linkExportCsv")}
      excelLabel={t("dashboard.personnel.hrCore.employees.list.linkExportExcelCsv")}
      intro={t("dashboard.personnel.hrCore.employees.list.exportsIntro")}
    />
  ) : null;

  const employeesListHeaderActions = !isMobile ? (
    <>
      {employeesListImportAction}
      {employeesListExportActions}
      {employeesListFilters}
    </>
  ) : null;

  return (
    <ListBrowsePageFrame>
      {isMobile ? (
        <ListBrowsePageHeader
          title={t("employees.title")}
          searchId="hr-employees-search"
          searchValue={query}
          onSearchChange={() => {}}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          toolbarEnd={employeesListFilters}
          exportActions={employeesListExportActions}
          trailing={employeesListImportAction}
        />
      ) : null}

      <ListBrowseTableSlot fillAvailable>
        <div className={HUB_SHELL_CLASS}>
          {(() => {
            const listPanel = (
              <EmployeesBrowseList
                employees={filtered}
                emptyMessage={t("dashboard.personnel.hrCore.employees.list.noEmployees")}
                onOpenView={openEmployeeView}
                selectedEmployeeId={activeEmployeeId}
                canManageAccounts={canManageAccounts}
                onManageAccount={setAccountEmployeeId}
                headerActions={employeesListHeaderActions}
                documentMenuCapabilities={documentMenuCapabilities}
              />
            );
            const detailPanel = (
              <EmployeeDetailPanel
                data={selectedEmployeeDetail}
                tab={hubParams.tab}
                onTabChange={(tab: EmployeeDetailTab) => hubNav({ tab })}
                onBack={isMobile ? () => hubNav({ employee: "" }) : undefined}
              />
            );
            if (isMobile) {
              return hubParams.employee && selectedEmployeeDetail ? detailPanel : listPanel;
            }
            return (
              <ResizablePanelGroup
                orientation="horizontal"
                className="min-h-0 min-w-0 flex-1 overflow-hidden"
              >
                <ResizablePanel
                  id="hr-employees-list"
                  defaultSize="34%"
                  minSize={`${EMPLOYEE_LIST_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{listPanel}</div>
                </ResizablePanel>
                <ResizableHandle />
                <ResizablePanel
                  id="hr-employees-detail"
                  defaultSize="66%"
                  minSize={`${EMPLOYEE_DETAIL_MIN_PX}px`}
                  className="min-w-0 overflow-hidden"
                >
                  <div className="h-full min-h-0 min-w-0 overflow-hidden">{detailPanel}</div>
                </ResizablePanel>
              </ResizablePanelGroup>
            );
          })()}
        </div>
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} {t("employees.title")}
      </div>

      <EmployeeFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        departments={departments}
        locations={locations}
        managers={managers}
        costCenters={costCenters}
        suggestedEmployeeNumber={suggestedEmployeeNumber}
        onSaved={handleEmployeeSaved}
      />

      <EmployeeAccountDialog
        employeeId={accountEmployeeId}
        open={accountEmployeeId != null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setAccountEmployeeId(null);
        }}
      />
    </ListBrowsePageFrame>
  );
}

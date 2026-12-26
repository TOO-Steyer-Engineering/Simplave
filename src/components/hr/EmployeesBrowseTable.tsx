"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import type { PointerEvent as ReactPointerEvent } from "react";
import { UserCog, UserPlus } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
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
import { EntityDocumentContextRow } from "@/components/documents/EntityDocumentContextRow";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { HR_EMPLOYEE_LIST_TABLE_CLASS } from "@/lib/hr/employees-ui-patterns";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { employeeDisplayName, type EmployeeViewInitial } from "@/lib/hr/employee-modal-types";
import type { ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";

export type EmployeeBrowseColumnId =
  | "bulk"
  | "id"
  | "name"
  | "job"
  | "department"
  | "location"
  | "manager"
  | "email"
  | "status"
  | "actions";

export type EmployeeBrowseRow = Pick<
  EmployeeViewInitial,
  | "id"
  | "employee_number"
  | "first_name"
  | "last_name"
  | "email"
  | "work_email"
  | "is_active"
  | "photo_url"
  | "job_title"
  | "deptName"
  | "locName"
  | "mgrLabel"
> & {
  user_id?: string | null;
  has_login?: boolean;
};

export type EmployeesBrowseHeaderControls = {
  statusParam: string;
  deptParam: string;
  mgrParam: string;
  jobParam: string;
  locParam: string;
  nameFilter: string;
  emailFilter: string;
  showLocationFilter: boolean;
  departments: { id: string; name: string }[];
  managers: { id: string; label: string }[];
  jobTitleOptions: string[];
  locations: { id: string; name: string }[];
  onStatusChange: (value: string) => void;
  onDeptChange: (value: string) => void;
  onMgrChange: (value: string) => void;
  onJobChange: (value: string) => void;
  onLocChange: (value: string) => void;
  onNameFilterChange: (value: string) => void;
  onEmailFilterChange: (value: string) => void;
};

type Props = {
  employees: EmployeeBrowseRow[];
  emptyMessage: string;
  canBulk: boolean;
  selectedIds: Set<string>;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  allSelected: boolean;
  onOpenView: (employeeId: string) => void;
  canManageAccounts?: boolean;
  onManageAccount?: (employeeId: string) => void;
  layout: ListBrowseTableLayout<EmployeeBrowseColumnId>;
  browseHeaderControls?: EmployeesBrowseHeaderControls;
  /** Bulk-Aktionen-Badge in der Aktionen-Spalte (nur wenn Zeilen ausgewählt). */
  bulkActionsHeader?: ReactNode;
  documentMenuCapabilities?: EntityDocumentMenuCapabilities;
};

export function EmployeesBrowseTable({
  employees,
  emptyMessage,
  canBulk,
  selectedIds,
  onToggleAll,
  onToggleOne,
  allSelected,
  onOpenView,
  canManageAccounts = false,
  onManageAccount,
  layout,
  browseHeaderControls,
  bulkActionsHeader,
  documentMenuCapabilities,
}: Props) {
  const t = useT();
  const showInteractiveHeaders = browseHeaderControls != null;

  const resize = (id: EmployeeBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const deptFilterOptions = [
    { value: "", label: t("common.all") },
    ...(browseHeaderControls?.departments.map((d) => ({ value: d.id, label: d.name })) ?? []),
  ];

  const mgrFilterOptions = [
    { value: "", label: t("common.all") },
    ...(browseHeaderControls?.managers.map((m) => ({ value: m.id, label: m.label })) ?? []),
  ];

  const jobFilterOptions = [
    { value: "", label: t("common.all") },
    ...(browseHeaderControls?.jobTitleOptions.map((jt) => ({ value: jt, label: jt })) ?? []),
  ];

  const locFilterOptions = [
    { value: "", label: t("common.all") },
    ...(browseHeaderControls?.locations.map((l) => ({ value: l.id, label: l.name })) ?? []),
  ];

  return (
    <AppTable className={HR_EMPLOYEE_LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as EmployeeBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          {canBulk && layout.isColumnVisible("bulk") ? (
            <AppTableHead onResizeStart={resize("bulk")}>
              <Checkbox
                checked={allSelected}
                onCheckedChange={() => onToggleAll()}
                aria-label={t("dashboard.personnel.hrCore.employees.list.selectAll")}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("id") ? (
            <AppTableHead onResizeStart={resize("id")}>{t("common.id")}</AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("name")}>
            {showInteractiveHeaders ? (
              <AppTableColumnHeader
                title={t("common.name")}
                sortable={false}
                filterActive={Boolean(browseHeaderControls!.nameFilter.trim())}
                filterPanel={
                  <TableColumnTextFilter
                    value={browseHeaderControls!.nameFilter}
                    onChange={browseHeaderControls!.onNameFilterChange}
                    placeholder={`${t("common.search")}…`}
                  />
                }
                menuContentClassName="min-w-48"
              />
            ) : (
              t("common.name")
            )}
          </AppTableHead>
          {layout.isColumnVisible("job") ? (
            <AppTableHead onResizeStart={resize("job")}>
              {showInteractiveHeaders ? (
                <AppTableColumnHeader
                  title={t("dashboard.personnel.hrCore.employees.table.job")}
                  sortable={false}
                  filterValue={browseHeaderControls!.jobParam}
                  filterActive={Boolean(browseHeaderControls!.jobParam)}
                  filterOptions={jobFilterOptions}
                  onFilterChange={(v) => browseHeaderControls!.onJobChange(v)}
                  menuContentClassName="min-w-52 max-h-64 overflow-y-auto"
                />
              ) : (
                t("dashboard.personnel.hrCore.employees.table.job")
              )}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("department") ? (
            <AppTableHead onResizeStart={resize("department")}>
              {showInteractiveHeaders ? (
                <AppTableColumnHeader
                  title={t("dashboard.personnel.hrCore.employees.table.department")}
                  sortable={false}
                  filterValue={browseHeaderControls!.deptParam}
                  filterActive={Boolean(browseHeaderControls!.deptParam)}
                  filterOptions={deptFilterOptions}
                  onFilterChange={(v) => browseHeaderControls!.onDeptChange(v)}
                  menuContentClassName="min-w-52 max-h-64 overflow-y-auto"
                />
              ) : (
                t("dashboard.personnel.hrCore.employees.table.department")
              )}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("location") ? (
            <AppTableHead onResizeStart={resize("location")}>
              {showInteractiveHeaders && browseHeaderControls!.showLocationFilter ? (
                <AppTableColumnHeader
                  title={t("dashboard.personnel.hrCore.employees.table.location")}
                  sortable={false}
                  filterValue={browseHeaderControls!.locParam}
                  filterActive={Boolean(browseHeaderControls!.locParam)}
                  filterOptions={locFilterOptions}
                  onFilterChange={(v) => browseHeaderControls!.onLocChange(v)}
                  menuContentClassName="min-w-52 max-h-64 overflow-y-auto"
                />
              ) : (
                t("dashboard.personnel.hrCore.employees.table.location")
              )}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("manager") ? (
            <AppTableHead onResizeStart={resize("manager")}>
              {showInteractiveHeaders ? (
                <AppTableColumnHeader
                  title={t("dashboard.personnel.hrCore.employees.table.manager")}
                  sortable={false}
                  filterValue={browseHeaderControls!.mgrParam}
                  filterActive={Boolean(browseHeaderControls!.mgrParam)}
                  filterOptions={mgrFilterOptions}
                  onFilterChange={(v) => browseHeaderControls!.onMgrChange(v)}
                  menuContentClassName="min-w-52 max-h-64 overflow-y-auto"
                />
              ) : (
                t("dashboard.personnel.hrCore.employees.table.manager")
              )}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("email") ? (
            <AppTableHead onResizeStart={resize("email")}>
              {showInteractiveHeaders ? (
                <AppTableColumnHeader
                  title={t("dashboard.personnel.hrCore.employees.table.email")}
                  sortable={false}
                  filterActive={Boolean(browseHeaderControls!.emailFilter.trim())}
                  filterPanel={
                    <TableColumnTextFilter
                      value={browseHeaderControls!.emailFilter}
                      onChange={browseHeaderControls!.onEmailFilterChange}
                      placeholder={`${t("common.search")}…`}
                    />
                  }
                  menuContentClassName="min-w-48"
                />
              ) : (
                t("dashboard.personnel.hrCore.employees.table.email")
              )}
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
                    { value: "", label: t("dashboard.personnel.hrCore.employees.list.statusAll") },
                    { value: "active", label: t("common.active") },
                    { value: "inactive", label: t("common.inactive") },
                  ]}
                  onFilterChange={(v) => browseHeaderControls!.onStatusChange(v)}
                />
              ) : (
                t("common.status")
              )}
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("actions") ? (
            <AppTableHead onResizeStart={resize("actions")} className="text-right">
              <div className="flex min-w-0 flex-col items-end gap-1">
                {canBulk && bulkActionsHeader ? (
                  bulkActionsHeader
                ) : (
                  <span className="truncate text-xs font-medium">{t("common.actions")}</span>
                )}
              </div>
            </AppTableHead>
          ) : null}
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {employees.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>
            <p>{emptyMessage}</p>
          </AppTableEmptyRow>
        ) : (
          employees.map((e) => {
            const name = employeeDisplayName(e);
            const email = (e.work_email ?? e.email ?? "").trim() || "—";
            const job = (e.job_title ?? "").trim() || "—";
            const empNo = (e.employee_number ?? "").trim() || "—";
            const first = (e.first_name ?? "").trim();
            const last = (e.last_name ?? "").trim();
            const hasLogin = Boolean(e.user_id || e.has_login);
            const accountActionLabel = hasLogin
              ? t("dashboard.personnel.hrCore.employees.account.manageAccount")
              : t("dashboard.personnel.hrCore.employees.account.createAccount");
            const AccountActionIcon = hasLogin ? UserCog : UserPlus;

            const rowActions: ListTableRowAction[] = [
              {
                id: "open-view",
                label: t("common.details"),
                onSelect: () => onOpenView(e.id),
              },
              ...(canManageAccounts && onManageAccount
                ? [
                    {
                      id: "manage-account",
                      label: accountActionLabel,
                      onSelect: () => onManageAccount(e.id),
                      separatorBefore: true,
                    },
                  ]
                : []),
            ];

            const rowCells = (
              <>
                {canBulk && layout.isColumnVisible("bulk") ? (
                  <AppTableCell className="px-2">
                    <Checkbox
                      checked={selectedIds.has(e.id)}
                      onCheckedChange={() => onToggleOne(e.id)}
                    />
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("id") ? (
                  <AppTableCell className="font-mono text-xs text-muted-foreground">{empNo}</AppTableCell>
                ) : null}
                <AppTableCell className={listTableNameCellCol()}>
                  <button
                    type="button"
                    className="inline-flex min-w-0 w-full items-center gap-2 ui-link text-left"
                    onClick={() => onOpenView(e.id)}
                  >
                    {e.photo_url ? (
                      <Image
                        src={e.photo_url}
                        alt=""
                        width={28}
                        height={28}
                        className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-border"
                        unoptimized
                      />
                    ) : (
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                        {(first?.[0] ?? "").toUpperCase()}
                        {(last?.[0] ?? "").toUpperCase()}
                      </span>
                    )}
                    <span className="truncate font-medium" title={name}>
                      {name}
                    </span>
                  </button>
                </AppTableCell>
                {layout.isColumnVisible("job") ? (
                  <AppTableCell className="truncate text-sm" title={job}>
                    {job}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("department") ? (
                  <AppTableCell className="truncate text-sm">{e.deptName}</AppTableCell>
                ) : null}
                {layout.isColumnVisible("location") ? (
                  <AppTableCell className="truncate text-sm">{e.locName}</AppTableCell>
                ) : null}
                {layout.isColumnVisible("manager") ? (
                  <AppTableCell className="truncate text-sm" title={e.mgrLabel}>
                    {e.mgrLabel}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("email") ? (
                  <AppTableCell className="truncate text-xs text-muted-foreground" title={email}>
                    {email}
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("status") ? (
                  <AppTableCell className="py-2">
                    <Badge
                      variant={entityStatusBadgeVariant(e.is_active ? "active" : "blocked")}
                      className="max-w-full truncate text-[0.65rem]"
                    >
                      {e.is_active ? t("common.active") : t("common.inactive")}
                    </Badge>
                  </AppTableCell>
                ) : null}
                {layout.isColumnVisible("actions") ? (
                  <AppTableCell className="py-2 text-right">
                    {canManageAccounts && onManageAccount ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => onManageAccount(e.id)}
                        aria-label={accountActionLabel}
                        title={accountActionLabel}
                      >
                        <AccountActionIcon className="size-4" aria-hidden />
                      </Button>
                    ) : canBulk ? null : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </AppTableCell>
                ) : null}
              </>
            );

            if (documentMenuCapabilities) {
              return (
                <EntityDocumentContextRow
                  key={e.id}
                  rowKey={e.id}
                  contextMenuActions={rowActions}
                  entityContext={{
                    entityType: "employee",
                    entityId: e.id,
                    displayName: name,
                  }}
                  capabilities={documentMenuCapabilities}
                >
                  {rowCells}
                </EntityDocumentContextRow>
              );
            }

            return (
              <AppTableContextRow key={e.id} contextMenuActions={rowActions}>
                {rowCells}
              </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

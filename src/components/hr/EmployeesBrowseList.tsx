"use client";

import type { ReactNode } from "react";
import { useMemo } from "react";
import { UserCog, UserPlus } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AppContextMenuSurface } from "@/components/ui/app-context-menu-surface";
import {
  Empty,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { EntityDocumentMenuCapabilities } from "@/lib/documents/entity-document-context";
import { useEntityDocumentRowActions } from "@/lib/documents/use-entity-document-context-menu-actions";
import { employeeDisplayName } from "@/lib/hr/employee-modal-types";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n/useT";
import type { EmployeeBrowseRow } from "./EmployeesBrowseTable";

type EmployeeBrowseListItemProps = {
  employee: EmployeeBrowseRow;
  hubSelected: boolean;
  onOpenView: (employeeId: string) => void;
  canManageAccounts: boolean;
  onManageAccount?: (employeeId: string) => void;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
};

function employeeInitials(employee: EmployeeBrowseRow): string {
  const first = (employee.first_name ?? "").trim();
  const last = (employee.last_name ?? "").trim();
  const fromName = `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();
  if (fromName) return fromName;
  const empNo = (employee.employee_number ?? "").trim();
  return empNo.slice(0, 2).toUpperCase() || "?";
}

function EmployeeBrowseListItem({
  employee,
  hubSelected,
  onOpenView,
  canManageAccounts,
  onManageAccount,
  documentMenuCapabilities,
}: EmployeeBrowseListItemProps) {
  const t = useT();
  const name = employeeDisplayName(employee);
  const job = (employee.job_title ?? "").trim();
  const empNo = (employee.employee_number ?? "").trim();
  const hasLogin = Boolean(employee.user_id || employee.has_login);
  const accountActionLabel = hasLogin
    ? t("dashboard.personnel.hrCore.employees.account.manageAccount")
    : t("dashboard.personnel.hrCore.employees.account.createAccount");
  const AccountActionIcon = hasLogin ? UserCog : UserPlus;

  const baseActions = useMemo<ListTableRowAction[]>(
    () => [
      {
        id: "open-view",
        label: t("common.details"),
        onSelect: () => onOpenView(employee.id),
      },
      ...(canManageAccounts && onManageAccount
        ? [
            {
              id: "manage-account",
              label: accountActionLabel,
              onSelect: () => onManageAccount(employee.id),
              separatorBefore: true,
            },
          ]
        : []),
    ],
    [accountActionLabel, canManageAccounts, employee.id, onManageAccount, onOpenView, t],
  );

  const contextMenuActions = useEntityDocumentRowActions(
    baseActions,
    {
      entityType: "employee",
      entityId: employee.id,
      displayName: name,
    },
    documentMenuCapabilities,
  );

  const metaLine = [
    job || null,
    employee.deptName || null,
    employee.locName || null,
  ]
    .filter(Boolean)
    .join(" · ");

  const item = (
    <Item
      variant={hubSelected ? "muted" : "default"}
      className="cursor-pointer flex-nowrap"
      onClick={() => onOpenView(employee.id)}
    >
      <ItemMedia>
        <Avatar>
          {employee.photo_url ? <AvatarImage src={employee.photo_url} alt="" /> : null}
          <AvatarFallback>{employeeInitials(employee)}</AvatarFallback>
        </Avatar>
      </ItemMedia>
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full">
          <span className="truncate">{name}</span>
        </ItemTitle>
        <div className="flex w-full min-w-0 items-center justify-between gap-2">
          {empNo ? (
            <span className="shrink-0 font-mono text-xs text-muted-foreground" data-employee-number>
              {empNo}
            </span>
          ) : null}
          <Badge
            variant={entityStatusBadgeVariant(employee.is_active ? "active" : "blocked")}
            className={cn("shrink-0 text-[0.65rem]", empNo ? null : "ml-auto")}
          >
            {employee.is_active ? t("common.active") : t("common.inactive")}
          </Badge>
        </div>
        {metaLine ? <ItemDescription className="truncate">{metaLine}</ItemDescription> : null}
      </ItemContent>
      {canManageAccounts && onManageAccount ? (
        <ItemActions>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={(event) => {
              event.stopPropagation();
              onManageAccount(employee.id);
            }}
            aria-label={accountActionLabel}
            title={accountActionLabel}
          >
            <AccountActionIcon className="size-4" aria-hidden />
          </Button>
        </ItemActions>
      ) : null}
    </Item>
  );

  return (
    <AppContextMenuSurface actions={contextMenuActions} render={<div className="w-full" />}>
      {item}
    </AppContextMenuSurface>
  );
}

type Props = {
  employees: EmployeeBrowseRow[];
  emptyMessage: string;
  onOpenView: (employeeId: string) => void;
  selectedEmployeeId: string;
  canManageAccounts?: boolean;
  onManageAccount?: (employeeId: string) => void;
  /** Filter/Export/Import — Desktop-Hub: in der Listen-Unterheader-Zeile statt Shell-Subheader. */
  headerActions?: ReactNode;
  documentMenuCapabilities: EntityDocumentMenuCapabilities;
};

export function EmployeesBrowseList({
  employees,
  emptyMessage,
  onOpenView,
  selectedEmployeeId,
  canManageAccounts = false,
  onManageAccount,
  headerActions,
  documentMenuCapabilities,
}: Props) {
  const t = useT();

  return (
    <section
      aria-label={t("employees.title")}
      className="flex h-full min-h-0 min-w-0 flex-col overflow-hidden"
    >
      {headerActions ? (
        <div className="flex h-9 min-h-9 shrink-0 items-center gap-3 border-b border-[var(--shell-border-subtle)] px-3">
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2">
            {headerActions}
          </div>
        </div>
      ) : null}
      <ScrollArea className="min-h-0 flex-1">
        {employees.length > 0 ? (
          <ItemGroup className="gap-0 p-0">
            {employees.map((employee) => (
              <EmployeeBrowseListItem
                key={employee.id}
                employee={employee}
                hubSelected={employee.id === selectedEmployeeId}
                onOpenView={onOpenView}
                canManageAccounts={canManageAccounts}
                onManageAccount={onManageAccount}
                documentMenuCapabilities={documentMenuCapabilities}
              />
            ))}
          </ItemGroup>
        ) : (
          <Empty className="h-full border-0">
            <EmptyHeader>
              <EmptyTitle>{emptyMessage}</EmptyTitle>
            </EmptyHeader>
          </Empty>
        )}
      </ScrollArea>
    </section>
  );
}

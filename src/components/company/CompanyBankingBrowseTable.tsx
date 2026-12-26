"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { Pencil, Power, PowerOff, Star, Trash2 } from "lucide-react";
import type { CompanyBankAccountDTO, BankingScopeForm, UsageSummaryMap } from "@/app/(main)/company/banking/actions";
import type { CompanyBankCorrespondent } from "@/lib/company/company-bank-correspondent";
import {
  formatCorrespondentLinkedLine,
  historicalBankActionDecision,
} from "@/lib/company/company-bank-history-adjust";
import type { CompanyBankAccountCapabilities } from "@/lib/company/company-bank-capabilities-types";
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
import { Button } from "@/components/ui/button";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { useT } from "@/i18n/useT";
import { listBrowseTableColGroup, type ListBrowseTableLayout } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableCellCol, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { primaryStarClassName } from "@/lib/company/primary-star-class";

export type CompanyBankingBrowseColumnId =
  | "label"
  | "scope"
  | "holder"
  | "iban"
  | "bank"
  | "primary"
  | "status"
  | "capabilities"
  | "usage"
  | "actions";

export type BankingSortKey = "label" | "iban" | "scope";

function scopeOf(a: CompanyBankAccountDTO): BankingScopeForm {
  return a.scope === "company" || a.scope === "legal_entity" || a.scope === "location"
    ? a.scope
    : "company";
}

function scopeI18nKey(s: BankingScopeForm): string {
  return s === "legal_entity" ? "company.banking.scope.legalEntity" : `company.banking.scope.${s}`;
}

type Props = {
  accounts: CompanyBankAccountDTO[];
  emptyMessage: string;
  layout: ListBrowseTableLayout<CompanyBankingBrowseColumnId>;
  scopeFilter: string;
  scopeFilterOptions: { value: string; label: string }[];
  onScopeFilterChange: (value: string) => void;
  statusFilter: string;
  statusFilterOptions: { value: string; label: string }[];
  onStatusFilterChange: (value: string) => void;
  sortKey: BankingSortKey;
  sortOrder: "asc" | "desc";
  onSort: (column: BankingSortKey, order: "asc" | "desc") => void;
  labelFilter: string;
  onLabelFilterChange: (value: string) => void;
  holderFilter: string;
  onHolderFilterChange: (value: string) => void;
  ibanFilter: string;
  onIbanFilterChange: (value: string) => void;
  bankFilter: string;
  onBankFilterChange: (value: string) => void;
  capabilitiesMap?: Record<string, CompanyBankAccountCapabilities>;
  usageSummaries?: UsageSummaryMap;
  correspondentsByAccountId?: Record<string, CompanyBankCorrespondent[]>;
  pending: boolean;
  onEdit: (id: string) => void;
  onSetPrimary: (id: string) => void;
  onToggleActive: (id: string, isActive: boolean) => void;
  onDelete: (id: string) => void;
};

export function CompanyBankingBrowseTable({
  accounts,
  emptyMessage,
  layout,
  scopeFilter,
  scopeFilterOptions,
  onScopeFilterChange,
  statusFilter,
  statusFilterOptions,
  onStatusFilterChange,
  sortKey,
  sortOrder,
  onSort,
  labelFilter,
  onLabelFilterChange,
  holderFilter,
  onHolderFilterChange,
  ibanFilter,
  onIbanFilterChange,
  bankFilter,
  onBankFilterChange,
  capabilitiesMap,
  usageSummaries,
  correspondentsByAccountId,
  pending,
  onEdit,
  onSetPrimary,
  onToggleActive,
  onDelete,
}: Props) {
  const t = useT();

  const resize = (id: CompanyBankingBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const toggleSortAsc = (column: BankingSortKey) => onSort(column, "asc");
  const toggleSortDesc = (column: BankingSortKey) => onSort(column, "desc");
  const clearSort = () => onSort("label", "asc");

  return (
    <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
      <ListBrowseTableColGroup
        columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
          layout.getWidth(id as CompanyBankingBrowseColumnId),
        )}
      />
      <AppTableHeader>
        <TableRow>
          <AppTableHead onResizeStart={resize("label")}>
            <AppTableColumnHeader
              title={t("company.banking.table.label")}
              sortable
              sortActive={sortKey === "label"}
              sortOrder={sortKey === "label" ? sortOrder : undefined}
              onSortAsc={() => toggleSortAsc("label")}
              onSortDesc={() => toggleSortDesc("label")}
              onClearSort={sortKey === "label" ? clearSort : undefined}
              filterActive={Boolean(labelFilter.trim())}
              filterPanel={
                <TableColumnTextFilter
                  value={labelFilter}
                  onChange={onLabelFilterChange}
                  placeholder={`${t("common.search")}…`}
                />
              }
              menuContentClassName="min-w-48"
            />
          </AppTableHead>
          {layout.isColumnVisible("scope") ? (
            <AppTableHead onResizeStart={resize("scope")}>
              <AppTableColumnHeader
                title={t("company.banking.table.scope")}
                sortable
                sortActive={sortKey === "scope"}
                sortOrder={sortKey === "scope" ? sortOrder : undefined}
                onSortAsc={() => toggleSortAsc("scope")}
                onSortDesc={() => toggleSortDesc("scope")}
                onClearSort={sortKey === "scope" ? clearSort : undefined}
                filterValue={scopeFilter}
                filterOptions={scopeFilterOptions}
                onFilterChange={onScopeFilterChange}
                filterActive={Boolean(scopeFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("holder") ? (
            <AppTableHead onResizeStart={resize("holder")}>
              <AppTableColumnHeader
                title={t("company.banking.table.holder")}
                sortable={false}
                filterActive={Boolean(holderFilter.trim())}
                filterPanel={
                  <TableColumnTextFilter
                    value={holderFilter}
                    onChange={onHolderFilterChange}
                    placeholder={`${t("common.search")}…`}
                  />
                }
                menuContentClassName="min-w-48"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("iban") ? (
            <AppTableHead onResizeStart={resize("iban")}>
              <AppTableColumnHeader
                title={t("company.banking.table.iban")}
                sortable
                sortActive={sortKey === "iban"}
                sortOrder={sortKey === "iban" ? sortOrder : undefined}
                onSortAsc={() => toggleSortAsc("iban")}
                onSortDesc={() => toggleSortDesc("iban")}
                onClearSort={sortKey === "iban" ? clearSort : undefined}
                filterActive={Boolean(ibanFilter.trim())}
                filterPanel={
                  <TableColumnTextFilter
                    value={ibanFilter}
                    onChange={onIbanFilterChange}
                    placeholder={`${t("common.search")}…`}
                  />
                }
                menuContentClassName="min-w-48"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("bank") ? (
            <AppTableHead onResizeStart={resize("bank")}>
              <AppTableColumnHeader
                title={t("company.banking.table.bank")}
                sortable={false}
                filterActive={Boolean(bankFilter.trim())}
                filterPanel={
                  <TableColumnTextFilter
                    value={bankFilter}
                    onChange={onBankFilterChange}
                    placeholder={`${t("common.search")}…`}
                  />
                }
                menuContentClassName="min-w-48"
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("primary") ? (
            <AppTableHead onResizeStart={resize("primary")}>
              <AppTableColumnHeader title={t("company.banking.table.primary")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("status") ? (
            <AppTableHead onResizeStart={resize("status")}>
              <AppTableColumnHeader
                title={t("common.status")}
                sortable={false}
                filterValue={statusFilter}
                filterOptions={statusFilterOptions}
                onFilterChange={onStatusFilterChange}
                filterActive={Boolean(statusFilter)}
              />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("capabilities") ? (
            <AppTableHead onResizeStart={resize("capabilities")}>
              <AppTableColumnHeader title={t("company.banking.form.capabilitiesSection")} sortable={false} />
            </AppTableHead>
          ) : null}
          {layout.isColumnVisible("usage") ? (
            <AppTableHead onResizeStart={resize("usage")}>
              <AppTableColumnHeader title={t("company.banking.table.usage")} sortable={false} />
            </AppTableHead>
          ) : null}
          <AppTableHead onResizeStart={resize("actions")}>
            <AppTableColumnHeader title={t("common.actions")} sortable={false} />
          </AppTableHead>
        </TableRow>
      </AppTableHeader>
      <TableBody>
        {accounts.length === 0 ? (
          <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
        ) : (
          accounts.map((a) => {
            const historyAction = historicalBankActionDecision(usageSummaries?.[a.id], a.isActive);
            const usage = usageSummaries?.[a.id];
            const deleteEnabled =
              !usage ||
              usage.canDelete ||
              historyAction.canDeleteWithAdjust ||
              historyAction.canArchive;

            const rowActions: ListTableRowAction[] = [
              {
                id: "edit",
                label: t("company.banking.actions.edit"),
                icon: <Pencil className="size-4" aria-hidden />,
                onSelect: () => onEdit(a.id),
                disabled: pending,
              },
              {
                id: "set-primary",
                label: t("company.banking.actions.setPrimary"),
                icon: (
                  <Star
                    className={primaryStarClassName(
                      a.isPrimaryCompany || a.isPrimaryLegalEntity || a.isPrimaryLocation,
                    )}
                    aria-hidden
                  />
                ),
                onSelect: () => onSetPrimary(a.id),
                disabled: pending || !a.isActive,
              },
              {
                id: "toggle-active",
                label: a.isActive
                  ? t("company.banking.actions.deactivate")
                  : t("company.banking.actions.activate"),
                icon: a.isActive ? (
                  <PowerOff className="size-4" aria-hidden />
                ) : (
                  <Power className="size-4" aria-hidden />
                ),
                onSelect: () => onToggleActive(a.id, a.isActive),
                disabled:
                  pending || (a.isActive && usageSummaries?.[a.id]?.canDeactivate === false),
              },
              {
                id: "delete",
                label: t("company.banking.actions.delete"),
                icon: <Trash2 className="size-4" aria-hidden />,
                onSelect: () => onDelete(a.id),
                variant: "destructive",
                separatorBefore: true,
                disabled: pending || !deleteEnabled,
              },
            ];

            return (
            <AppTableContextRow key={a.id} contextMenuActions={rowActions}>
              <AppTableCell className={listTableNameCellCol()}>
                <span className="truncate font-medium">{a.accountLabel}</span>
              </AppTableCell>
              {layout.isColumnVisible("scope") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  {t(scopeI18nKey(scopeOf(a)))}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("holder") ? (
                <AppTableCell className={listTableCellCol("", "default")}>{a.accountHolder}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("iban") ? (
                <AppTableCell className={listTableCellCol("", "mono")}>{a.iban}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("bank") ? (
                <AppTableCell className={listTableCellCol("", "muted")}>{a.bankName}</AppTableCell>
              ) : null}
              {layout.isColumnVisible("primary") ? (
                <AppTableCell className={listTableCellCol("text-xs", "default")}>
                  {[
                    a.isPrimaryCompany ? t("company.banking.badges.primaryCompanyShort") : null,
                    a.isPrimaryLegalEntity ? t("company.banking.badges.primaryLegalEntityShort") : null,
                    a.isPrimaryLocation ? t("company.banking.badges.primaryLocationShort") : null,
                  ]
                    .filter(Boolean)
                    .join(", ") || "—"}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  <Badge
                    variant={entityStatusBadgeVariant(a.isActive ? "active" : "blocked")}
                    className="max-w-full truncate text-[0.65rem]"
                  >
                    {a.isActive ? t("common.active") : t("company.banking.badges.inactive")}
                  </Badge>
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("capabilities") ? (
                <AppTableCell className={listTableCellCol("", "default")}>
                  {capabilitiesMap?.[a.id] ? (
                    <div className="flex flex-wrap gap-1 text-xs">
                      {capabilitiesMap[a.id].canUseForCustomerDocuments ? (
                        <span className="rounded bg-[var(--status-ok-bg)] px-1 py-0.5 text-[var(--status-ok-fg)]">
                          {t("company.banking.capabilities.customerDocsAllowed")}
                        </span>
                      ) : (
                        <span className="rounded bg-[var(--status-warn-bg)] px-1 py-0.5 text-[var(--status-warn-fg)]">
                          {t("company.banking.capabilities.customerDocsBlocked")}
                        </span>
                      )}
                      {capabilitiesMap[a.id].canUseForVendorPayments ? (
                        <span className="rounded bg-[var(--status-ok-bg)] px-1 py-0.5 text-[var(--status-ok-fg)]">
                          {t("company.banking.capabilities.vendorPaymentsAllowed")}
                        </span>
                      ) : (
                        <span className="rounded bg-[var(--status-warn-bg)] px-1 py-0.5 text-[var(--status-warn-fg)]">
                          {t("company.banking.capabilities.vendorPaymentsBlocked")}
                        </span>
                      )}
                      {capabilitiesMap[a.id].supportsSepaCreditTransfer ? (
                        <span className="rounded bg-[var(--theme-tint)] px-1 py-0.5 text-[var(--theme-ink)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)]">
                          SEPA CT
                        </span>
                      ) : null}
                      {capabilitiesMap[a.id].supportsSepaDirectDebit ? (
                        <span className="rounded bg-[var(--theme-tint)] px-1 py-0.5 text-[var(--theme-ink)] dark:bg-[var(--theme-tint)]/40 dark:text-[var(--theme-ink)]">
                          SEPA DD
                        </span>
                      ) : null}
                      {capabilitiesMap[a.id].exportProfileCode ? (
                        <span className="rounded bg-[var(--status-ok-bg)] px-1 py-0.5 text-[var(--status-ok-fg)]">
                          {capabilitiesMap[a.id].exportProfileCode === "manual"
                            ? t("company.banking.capabilities.manual")
                            : t("company.banking.capabilities.exportProfileSet")}
                        </span>
                      ) : (
                        <span className="rounded bg-[var(--color-neutral-100)] px-1 py-0.5 text-[var(--shell-text-secondary)]">
                          {t("company.banking.capabilities.noExportProfile")}
                        </span>
                      )}
                    </div>
                  ) : (
                    "—"
                  )}
                </AppTableCell>
              ) : null}
              {layout.isColumnVisible("usage") ? (
                <AppTableCell className="overflow-visible whitespace-normal py-2 align-top text-sm">
                  {usageSummaries?.[a.id] ? (
                    <div
                      className="flex flex-wrap gap-1 text-xs"
                      title={`${t("company.banking.usage.legendLive")} / ${t("company.banking.usage.legendHistory")}`}
                    >
                      <span
                        className={
                          usageSummaries[a.id].liveDirectCount > 0
                            ? "text-[var(--status-ok-fg)]"
                            : "text-[var(--shell-text-muted)]"
                        }
                      >
                        {t("company.banking.usage.live")}: {usageSummaries[a.id].liveDirectCount}
                      </span>
                      <span className="text-[var(--shell-text-muted)]">|</span>
                      <span
                        className={
                          usageSummaries[a.id].snapshotFrozenCount > 0
                            ? "text-[var(--status-warn-fg)]"
                            : "text-[var(--shell-text-muted)]"
                        }
                      >
                        {t("company.banking.usage.history")}: {usageSummaries[a.id].snapshotFrozenCount}
                      </span>
                      <span className="text-[var(--shell-text-muted)]">|</span>
                      <span>
                        {t("company.banking.usage.total")}: {usageSummaries[a.id].totalCount}
                      </span>
                    </div>
                  ) : (
                    "—"
                  )}
                  <BankAccountLinkedCorrespondents
                    rows={correspondentsByAccountId?.[a.id]}
                    linkedLabel={t("company.banking.correspondent.linked")}
                  />
                </AppTableCell>
              ) : null}
              <AppTableCell className="py-2">
                <div className="flex flex-wrap items-center justify-end gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onEdit(a.id)}
                    disabled={pending}
                    aria-label={t("company.banking.actions.edit")}
                    title={t("company.banking.actions.edit")}
                  >
                    <Pencil className="size-4" aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || !a.isActive}
                    onClick={() => onSetPrimary(a.id)}
                    aria-label={t("company.banking.actions.setPrimary")}
                    title={t("company.banking.actions.setPrimary")}
                  >
                    <Star
                      className={primaryStarClassName(
                        a.isPrimaryCompany || a.isPrimaryLegalEntity || a.isPrimaryLocation,
                      )}
                      aria-hidden
                    />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || (a.isActive && usageSummaries?.[a.id]?.canDeactivate === false)}
                    onClick={() => onToggleActive(a.id, a.isActive)}
                    aria-label={
                      a.isActive ? t("company.banking.actions.deactivate") : t("company.banking.actions.activate")
                    }
                    title={
                      a.isActive ? t("company.banking.actions.deactivate") : t("company.banking.actions.activate")
                    }
                  >
                    {a.isActive ? (
                      <PowerOff className="size-4" aria-hidden />
                    ) : (
                      <Power className="size-4" aria-hidden />
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    disabled={pending || !deleteEnabled}
                    onClick={() => onDelete(a.id)}
                    aria-label={t("company.banking.actions.delete")}
                    title={t("company.banking.actions.delete")}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
              </AppTableCell>
            </AppTableContextRow>
            );
          })
        )}
      </TableBody>
    </AppTable>
  );
}

export function BankAccountLinkedCorrespondents({
  rows,
  linkedLabel,
}: {
  rows: CompanyBankCorrespondent[] | undefined;
  linkedLabel: string;
}) {
  if (!rows?.length) return null;
  return (
    <div className="mt-1 space-y-0.5 text-xs text-muted-foreground">
      {rows.map((row) => (
        <p key={row.id} className="truncate" title={formatCorrespondentLinkedLine(row)}>
          <span className="font-medium text-foreground">{linkedLabel}:</span>{" "}
          {formatCorrespondentLinkedLine(row)}
        </p>
      ))}
    </div>
  );
}

export { scopeOf, scopeI18nKey };

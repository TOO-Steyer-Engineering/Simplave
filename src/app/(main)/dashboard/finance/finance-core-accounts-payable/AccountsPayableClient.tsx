"use client";

import type { ComponentType } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CircleHelp,
  Clock,
  FileText,
} from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { AccountsPayableScopePopover } from "@/components/finance/AccountsPayableScopePopover";
import { FinanceAccountsPayableCreateDialog } from "@/components/finance/create/FinanceAccountsPayableCreateDialog";
import type {
  AccountsPayableCreateProjectOption,
  AccountsPayableCreateVendorOption,
} from "@/components/finance/create/FinanceAccountsPayableCreateDialog";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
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
import { useAccountsPayableRowActions } from "@/components/finance/accounts-payable/useAccountsPayableRowActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";
import type { AccountsPayablePageData } from "./load-accounts-payable-page";
import {
  ACCOUNTS_PAYABLE_STATUSES,
  type AccountsPayableAgingBucket,
  type AccountsPayableRow,
  type AccountsPayableStatus,
} from "@/lib/finance/accounts-payable-types";
import {
  accountsPayableFiltersActive,
  buildAccountsPayableExportHref,
  buildAccountsPayableHref,
  type AccountsPayablePageQuery,
} from "@/lib/finance/accounts-payable-page-query";
import { sortAccountsPayableRows } from "@/lib/finance/accounts-payable-client-query";
import { isDueBeforeIssue } from "@/lib/finance/finance-due-date";
import {
  buildApAgingBucketDrilldownUrl,
  buildApKpiDrilldownUrl,
} from "@/lib/finance/ap-kpi-service";
import {
  OI_BROWSE_AMOUNT_CELL_CLASS,
  OI_BROWSE_AMOUNT_VALUE_CLASS,
} from "@/lib/finance/open-items-ui-patterns";
import {
  useAccountsPayableBrowseLayout,
  type AccountsPayableBrowseColumnId,
} from "@/lib/finance/use-accounts-payable-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  listTableNameCellCol,
  listTableTruncateCellCol,
} from "@/lib/ui/list-table-patterns";
import { OVERVIEW_KPI_STRIP_CLASS, OVERVIEW_PANEL_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

type Props = {
  data: AccountsPayablePageData;
  canWrite?: boolean;
  vendors?: AccountsPayableCreateVendorOption[];
  projects?: AccountsPayableCreateProjectOption[];
  openCreate?: boolean;
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";

function statusBadgeVariant(status: AccountsPayableStatus): "default" | "secondary" | "destructive" | "outline" {
  if (status === "open") return "default";
  if (status === "partially_paid") return "secondary";
  if (status === "void") return "destructive";
  return "outline";
}

export function AccountsPayableClient({
  data,
  canWrite = false,
  vendors = [],
  projects = [],
  openCreate = false,
}: Props) {
  const t = useT();
  const apMenu = useAccountsPayableRowActions({ canWrite });
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const layout = useAccountsPayableBrowseLayout(t);
  const [createOpen, setCreateOpen] = useState(openCreate);
  const resize = (id: AccountsPayableBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const { items: rawItems, aging, query, projectLabels, statusLabels, agingLabels, kpiFormatted, vendorFilterOptions, projectFilterOptions, invoiceFilterOptions, currencyMixed } = data;

  const items = useMemo(() => sortAccountsPayableRows(rawItems, query), [rawItems, query]);

  const searchDraft = useListSearchQuery();

  const tableFiltersActive = accountsPayableFiltersActive(query);
  const browseFiltersActive = tableFiltersActive || layout.isLayoutCustomized;

  function navigate(next: Partial<AccountsPayablePageQuery>) {
    router.push(buildAccountsPayableHref({ ...query, ...next }));
  }

  function resetBrowseFilters() {
    layout.resetLayout();
    router.push(Routes.finance.accountsPayable);
  }

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...ACCOUNTS_PAYABLE_STATUSES.map((status) => ({
      value: status,
      label: statusLabels[status],
    })),
  ];

  const agingFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...(Object.keys(agingLabels) as AccountsPayableAgingBucket[]).map((bucket) => ({
      value: bucket,
      label: agingLabels[bucket],
    })),
  ];

  const vendorColumnFilterOptions = useMemo(
    () => [{ value: "", label: t("projects.list.statusAll") }, ...vendorFilterOptions],
    [vendorFilterOptions, t],
  );

  const projectColumnFilterOptions = useMemo(
    () => [{ value: "", label: t("projects.list.statusAll") }, ...projectFilterOptions],
    [projectFilterOptions, t],
  );

  const invoiceColumnFilterOptions = useMemo(
    () => [{ value: "", label: t("projects.list.statusAll") }, ...invoiceFilterOptions],
    [invoiceFilterOptions, t],
  );

  function clearSort() {
    navigate({ sort: undefined, order: undefined });
  }

  const exportHref = useMemo(() => buildAccountsPayableExportHref(query), [query]);

  const kpis = [
    {
      key: "notDue",
      label: t("financeAccountsPayable.kpiNotDue"),
      value: kpiFormatted.notDue,
      count: kpiFormatted.notDueCount,
      icon: CalendarClock,
      tone: "default" as const,
      href: buildApKpiDrilldownUrl("not_due_liabilities"),
    },
    {
      key: "dueToday",
      label: t("financeAccountsPayable.kpiDueToday"),
      value: kpiFormatted.dueToday,
      count: kpiFormatted.dueTodayCount,
      icon: Clock,
      tone: "default" as const,
      href: buildApKpiDrilldownUrl("due_today_liabilities"),
    },
    {
      key: "overdue",
      label: t("financeAccountsPayable.kpiOverdue"),
      value: kpiFormatted.overdue,
      count: kpiFormatted.overdueCount,
      icon: AlertTriangle,
      tone: "warning" as const,
      href: buildApKpiDrilldownUrl("overdue_liabilities"),
    },
    {
      key: "noDueDate",
      label: t("financeAccountsPayable.kpiNoDueDate"),
      value: kpiFormatted.noDueDate,
      count: kpiFormatted.noDueDateCount,
      icon: FileText,
      tone: "default" as const,
      href: buildApKpiDrilldownUrl("no_due_date_liabilities"),
    },
  ];

  const pageHintBody = [
    t("financeAccountsPayable.subtitle"),
    t("financeAccountsPayable.operationsHubRole"),
    t("financeAccountsPayable.boundaryHint"),
  ].join(" ");

  return (
    <>
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financeAccountsPayable.title")}
        searchId="finance-accounts-payable-search"
        searchValue={searchDraft}
        onSearchChange={() => {}}
        searchPlaceholder={t("financeAccountsPayable.filterSearchPlaceholder")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">
            <BrowseHoverHint
              title={t("financeAccountsPayable.title")}
              body={pageHintBody}
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                  aria-label={t("financeAccountsPayable.title")}
                />
              }
            >
              <CircleHelp className="size-3.5" aria-hidden />
            </BrowseHoverHint>
          </div>
        }
        toolbarEnd={
          <>
            <AccountsPayableScopePopover
              query={query}
              filtersActive={tableFiltersActive}
              onNavigate={navigate}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as AccountsPayableBrowseColumnId, visible)
              }
            />
            <FinanceListCsvExportActions
              csvHref={exportHref}
              excelHref={exportHref}
              csvLabel={t("financeAccountsPayable.exportCsv")}
              excelLabel={t("dashboard.personnel.hrCore.employees.import.csvExportExcelDe")}
              intro={t("financeAccountsPayable.exportCsvHint")}
            />
          </>
        }
      />

      {currencyMixed ? (
        <p className="rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t("financeAccountsPayable.currencyMixedBanner")}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t("financeAccountsPayable.houseCurrencyNote", { currency: data.displayCurrencyCode })}
        </p>
      )}

      <section className={cn(OVERVIEW_KPI_STRIP_CLASS, "shrink-0")} aria-labelledby="ap-kpi-strip">
        <h2 id="ap-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("financeAccountsPayable.kpiStripTitle")}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">{t("financeAccountsPayable.operationsWorkflowHint")}</p>
        <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(({ key, count, ...kpiProps }) => (
            <ApKpiCard
              key={key}
              {...kpiProps}
              countLabel={t("financeAccountsPayable.kpiCount", { count: String(count) })}
            />
          ))}
        </div>
      </section>

      <section className={cn(OVERVIEW_PANEL_CLASS, "shrink-0")} aria-labelledby="ap-aging-strip">
        <h2 id="ap-aging-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("financeAccountsPayable.agingTitle")}
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {aging.map((a) => (
            <Link
              key={a.bucket}
              href={buildApAgingBucketDrilldownUrl(a.bucket)}
              className="inline-flex items-center gap-1.5 rounded-[5px] border border-border/60 bg-muted/40 px-2.5 py-1.5 text-sm transition-colors hover:bg-muted"
            >
              <span className="text-muted-foreground">{agingLabels[a.bucket]}</span>
              <span className="font-medium tabular-nums">
                {currencyMixed ? "—" : fmt.currency(a.sumRemainingMinor, data.displayCurrencyCode)}
              </span>
              <span className="text-xs text-muted-foreground">({a.count})</span>
            </Link>
          ))}
        </div>
      </section>

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as AccountsPayableBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              <AppTableHead onResizeStart={resize("vendor")}>
                <AppTableColumnHeader
                  title={t("financeAccountsPayable.vendor")}
                  sortActive={query.sort === "vendor"}
                  sortOrder={query.order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "vendor", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "vendor", order: "desc" })}
                  onClearSort={clearSort}
                  filterValue={query.vendorId ?? ""}
                  filterActive={Boolean(query.vendorId)}
                  filterOptions={vendorColumnFilterOptions}
                  onFilterChange={(value) =>
                    navigate({ vendorId: value || undefined, apOpen: value ? true : query.apOpen })
                  }
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
              {layout.isColumnVisible("invoiceNumber") ? (
                <AppTableHead onResizeStart={resize("invoiceNumber")}>
                  <AppTableColumnHeader
                    title={t("financeAccountsPayable.vendorInvoiceNumber")}
                    sortActive={query.sort === "invoiceNumber"}
                    sortOrder={query.order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => navigate({ sort: "invoiceNumber", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "invoiceNumber", order: "desc" })}
                    onClearSort={clearSort}
                    filterValue={query.vendorInvoiceQ ?? ""}
                    filterActive={Boolean(query.vendorInvoiceQ)}
                    filterOptions={invoiceColumnFilterOptions}
                    onFilterChange={(value) => navigate({ vendorInvoiceQ: value || undefined })}
                    menuContentClassName="max-h-64 overflow-y-auto"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("project") ? (
                <AppTableHead onResizeStart={resize("project")}>
                  <AppTableColumnHeader
                    title={t("financeAccountsPayable.projectAllocationLabel")}
                    sortable={false}
                    filterValue={query.projectId ?? ""}
                    filterActive={Boolean(query.projectId)}
                    filterOptions={projectColumnFilterOptions}
                    onFilterChange={(value) => navigate({ projectId: value || undefined })}
                    menuContentClassName="max-h-64 overflow-y-auto"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("dueDate") ? (
                <AppTableHead onResizeStart={resize("dueDate")}>
                  <AppTableColumnHeader
                    title={t("financeAccountsPayable.dueDate")}
                    sortActive={query.sort === "dueDate"}
                    sortOrder={query.order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => navigate({ sort: "dueDate", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "dueDate", order: "desc" })}
                    onClearSort={clearSort}
                    filterValue={query.apAging ?? ""}
                    filterActive={Boolean(query.apAging)}
                    filterOptions={agingFilterOptions}
                    onFilterChange={(value) =>
                      navigate({
                        apAging: (value || undefined) as AccountsPayableAgingBucket | undefined,
                        apOpen: value ? true : query.apOpen,
                      })
                    }
                  />
                </AppTableHead>
              ) : null}
              <AppTableHead onResizeStart={resize("remaining")}>
                <AppTableColumnHeader
                  title={t("financeAccountsPayable.remaining")}
                  sortActive={query.sort === "remaining"}
                  sortOrder={query.order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => navigate({ sort: "remaining", order: "asc" })}
                  onSortDesc={() => navigate({ sort: "remaining", order: "desc" })}
                  onClearSort={clearSort}
                />
              </AppTableHead>
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("financeAccountsPayable.status")}
                    sortable={false}
                    filterValue={query.status ?? ""}
                    filterActive={Boolean(query.status)}
                    filterOptions={statusFilterOptions}
                    onFilterChange={(value) =>
                      navigate({ status: (value || undefined) as AccountsPayableStatus | undefined })
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("action") ? (
                <AppTableHead onResizeStart={resize("action")}>
                  <AppTableColumnHeader title={t("common.actions")} sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {items.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("financeAccountsPayable.noItems")}</AppTableEmptyRow>
            ) : (
              items.map((row) => (
                <ApTableRow
                  key={row.id}
                  row={row}
                  menuActions={apMenu.actionsFor({ id: row.id, number: row.vendorInvoiceNumber, status: row.status })}
                  layout={layout}
                  projectLabels={projectLabels}
                  statusLabels={statusLabels}
                  fmt={fmt}
                  t={t}
                  onVendorFilter={(vendorId) =>
                    navigate({ vendorId, apOpen: true })
                  }
                />
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className="shrink-0 text-xs text-muted-foreground">
        {items.length}
        {query.apOpen ? ` · ${t("financeOpenItems.dueSliceOptionAll")}` : ""}
      </p>
    </ListBrowsePageFrame>
    {apMenu.dialog}
    {canWrite ? (
      <FinanceAccountsPayableCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        vendors={vendors}
        projects={projects}
      />
    ) : null}
    </>
  );
}

function ApTableRow({
  row,
  layout,
  projectLabels,
  statusLabels,
  fmt,
  t,
  onVendorFilter,
  menuActions,
}: {
  menuActions: ListTableRowAction[];
  row: AccountsPayableRow;
  layout: ReturnType<typeof useAccountsPayableBrowseLayout>;
  projectLabels: Record<string, string>;
  statusLabels: Record<AccountsPayableStatus, string>;
  fmt: ReturnType<typeof useRegionalFormatters>;
  t: (key: string, params?: Record<string, string>) => string;
  onVendorFilter: (vendorId: string) => void;
}) {
  const rowActions: ListTableRowAction[] = [
    ...menuActions,
    {
      id: "filter-vendor",
      label: t("contextMenu.finance.filterVendor", { name: row.vendorName ?? row.vendorNumber ?? "—" }),
      separatorBefore: true,
      onSelect: () => onVendorFilter(row.vendorId),
    },
  ];

  return (
    <AppTableContextRow contextMenuActions={rowActions}>
      <AppTableCell className={listTableNameCellCol()}>
        <ListTablePrimaryLink
          label={row.vendorName ?? row.vendorNumber ?? "—"}
          onClick={() => onVendorFilter(row.vendorId)}
        />
      </AppTableCell>
      {layout.isColumnVisible("invoiceNumber") ? (
        <AppTableCell className={listTableTruncateCellCol(LIST_TABLE_CELL_MONO_CLASS)}>
          {row.vendorInvoiceNumber}
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("project") ? (
        <AppTableCell className={listTableTruncateCellCol()}>
          {row.projectId
            ? projectLabels[row.projectId] ?? row.projectId
            : t("financeAccountsPayable.projectNotAllocated")}
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("dueDate") ? (
        <AppTableCell className={listTableTruncateCellCol()}>
          {row.dueDate ? fmt.date(row.dueDate) : "—"}
          {isDueBeforeIssue(row.issueDate, row.dueDate) ? (
            <span className="ml-1 text-xs text-[var(--status-warn-fg)]" title={t("financeOffers.dueBeforeIssue")}>
              !
            </span>
          ) : null}
        </AppTableCell>
      ) : null}
      <AppTableCell className={OI_BROWSE_AMOUNT_CELL_CLASS}>
        <span className={OI_BROWSE_AMOUNT_VALUE_CLASS}>
          {fmt.currency(row.remainingMinor, row.currencyCode)}
        </span>
      </AppTableCell>
      {layout.isColumnVisible("status") ? (
        <AppTableCell className="py-2 whitespace-normal">
          <Badge variant={statusBadgeVariant(row.status)} className="text-[0.65rem]">
            {statusLabels[row.status]}
          </Badge>
        </AppTableCell>
      ) : null}
      {layout.isColumnVisible("action") ? (
        <AppTableCell className={listTableTruncateCellCol()}>
          <Link href={Routes.finance.accountsPayableDetail(row.id)} className="ui-link text-sm">
            {t("financeAccountsPayable.openDetail")}
          </Link>
        </AppTableCell>
      ) : null}
    </AppTableContextRow>
  );
}

function ApKpiCard({
  label,
  value,
  countLabel,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: string;
  countLabel: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  tone: "default" | "warning";
  href: string;
}) {
  return (
    <Link href={href} className={cn(KPI_CARD_CLASS, "cursor-pointer no-underline")}>
      <div className="flex items-start justify-between gap-2">
        <span className="ui-stat-card-label line-clamp-2">{label}</span>
        <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </div>
      <p
        className={cn(
          "ui-stat-card-value mt-2 text-xl leading-none tabular-nums",
          tone === "warning" && "text-[var(--status-warn-fg)]",
        )}
      >
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{countLabel}</p>
    </Link>
  );
}

"use client";

import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { Link2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { setOrderStatus } from "@/app/(main)/dashboard/finance/finance-core-orders/[orderId]/actions";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { OrdersToProjectDialog } from "@/components/finance/OrdersToProjectDialog";
import { Checkbox } from "@/components/ui/checkbox";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { appToast } from "@/lib/ui/app-toast";
import type { PointerEvent as ReactPointerEvent } from "react";
import { FinanceOrderCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { FinanceCustomerNameLink } from "@/components/finance/FinanceCustomerNameLink";
import { FinanceDocumentListContextRow } from "@/components/finance/FinanceDocumentListContextRow";
import { FinanceDocumentListDialogHost } from "@/components/finance/FinanceDocumentListDialogHost";
import { FinanceDocumentNumberLink } from "@/components/finance/FinanceDocumentNumberLink";
import { FinancePartyListDialogHost } from "@/components/finance/FinancePartyListDialogHost";
import {
  FinanceDocumentAmountRangeTableHeader,
  FinanceDocumentCustomerTableHeader,
  FinanceDocumentDateRangeTableHeader,
  FinanceDocumentStatusTableHeader,
  FinanceDocumentTextTableHeader,
} from "@/components/finance/FinanceDocumentTableHeaders";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { useFinanceDocumentBrowseFilters } from "@/lib/finance/use-finance-document-browse-filters";
import { financeColumnSortProps } from "@/lib/finance/finance-document-browse-sort";
import {
  FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS,
  FINANCE_DOCUMENT_LIST_COL_WIDTHS,
  FINANCE_DOCUMENT_LIST_TABLE_CLASS,
} from "@/lib/finance/finance-ui-patterns";
import { useFinanceDocumentListLayout } from "@/lib/finance/use-finance-document-list-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { FinanceDocumentBrowseListShell } from "@/components/finance/FinanceDocumentBrowseListShell";
import { FinanceDocumentScopePopover } from "@/components/finance/FinanceDocumentScopePopover";
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

export type OrderListRow = {
  id: string;
  order_number: string;
  /** Datenbankstatus (open/completed/cancelled), steuert die Aktionen. */
  status: string;
  /** Angezeigter Status: „sent“ für versendete offene ABs. */
  display_status: string;
  order_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  offer_id: string | null;
  created_at: string;
  customer_id: string | null;
  customer_name: string | null;
  subject: string | null;
};

type OrderColumnId =
  | "id"
  | "subject"
  | "customer"
  | "status"
  | "orderDate"
  | "net"
  | "gross"
  | "offers"
  | "created";

type Props = {
  orders: OrderListRow[];
  customerViewById: Record<string, CustomerFormInitial>;
  regionalSettings: EffectiveRegionalSettings;
  ok?: string;
  canWrite: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
};

export default function FinanceOrdersClient({
  orders: ordersProp,
  customerViewById,
  regionalSettings,
  ok,
  canWrite,
  createOptions,
}: Props) {
  const { tenantId } = useQueryScope();
  const orders = useRscSeededQuery({
    queryKey: financeKeys.orders(tenantId),
    initialData: ordersProp,
  });
  const t = useT();
  const listSearchQuery = useListSearchQuery();
  const fmt = regionalFormatters(regionalSettings);
  const [createOpen, setCreateOpen] = useState(false);
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderListRow | null>(null);
  // Mehrfachauswahl für „In Projekt übernehmen“.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [projectOrders, setProjectOrders] = useState<OrderListRow[] | null>(null);
  const toggleSelected = (id: string, on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  async function changeStatus(row: OrderListRow, next: "open" | "completed" | "cancelled") {
    setBusyId(row.id);
    try {
      await setOrderStatus(row.id, next);
    } catch {
      appToast.error(t("financeOrders.listStatus.failed"));
      return;
    } finally {
      setBusyId(null);
    }
    const key = next === "open" ? "reopened" : next;
    appToast.success(t(`financeOrders.listStatus.${key}`, { number: row.order_number }));
    router.refresh();
  }

  /** Rechtsklick: Status setzen, ohne den Beleg zu öffnen (z. B. importierte, längst erledigte ABs). */
  function statusActions(row: OrderListRow): ListTableRowAction[] | undefined {
    if (!canWrite) return undefined;
    const toProject: ListTableRowAction = {
      id: "order-to-project",
      label: t("financeOrders.toProject.action"),
      separatorBefore: true,
      onSelect: () => setProjectOrders(selected.has(row.id) && selected.size > 1 ? selectedRows() : [row]),
    };
    return [toProject, ...(rowStatusActions(row) ?? [])];
  }

  function selectedRows(): OrderListRow[] {
    return (orders ?? []).filter((o) => selected.has(o.id));
  }

  function rowStatusActions(row: OrderListRow): ListTableRowAction[] | undefined {
    const disabled = busyId === row.id;
    if (row.status === "open") {
      return [
        {
          id: "order-complete",
          label: t("financeOrders.listStatus.complete"),
          separatorBefore: true,
          disabled,
          onSelect: () => void changeStatus(row, "completed"),
        },
        {
          id: "order-cancel",
          label: t("financeOrders.listStatus.cancel"),
          variant: "destructive",
          disabled,
          onSelect: () => setCancelTarget(row),
        },
      ];
    }
    if (row.status === "completed") {
      return [
        {
          id: "order-reopen",
          label: t("financeOrders.listStatus.reopen"),
          separatorBefore: true,
          disabled,
          onSelect: () => void changeStatus(row, "open"),
        },
      ];
    }
    return undefined;
  }

  const orderColumns = useMemo(
    () =>
      (
        [
          {
            id: "id" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "subject" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.subject,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.subject,
            label: t("finance.common.subject"),
          },
          {
            id: "customer" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.customer,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.customer,
            hideable: false,
          },
          {
            id: "status" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "orderDate" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("financeOrders.orderDate"),
          },
          {
            id: "net" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.net"),
          },
          {
            id: "gross" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.gross"),
          },
          {
            id: "offers" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.meta,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.meta,
            label: t("finance.offers"),
          },
          {
            id: "created" as OrderColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("common.created"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  const tableLayout = useFinanceDocumentListLayout("easy-erp:finance-orders-v2", orderColumns);
  const resize = (id: OrderColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    tableLayout.startResize(id, e);

  const statusLabels: Record<string, string> = {
    open: t("financeOrders.status.open"),
    sent: t("financeOrders.status.sent"),
    completed: t("financeOrders.status.completed"),
    cancelled: t("financeOrders.status.cancelled"),
  };

  const {
    query,
    statusFilter,
    setStatusFilter,
    customerFilter,
    setCustomerFilter,
    idFilter,
    setIdFilter,
    netMin,
    setNetMin,
    netMax,
    setNetMax,
    grossMin,
    setGrossMin,
    grossMax,
    setGrossMax,
    getDateFilter,
    setDateFilterFrom,
    setDateFilterTo,
    extraTextFilters,
    setExtraTextFilter,
    sort,
    order,
    setSort,
    clearSort,
    filtered,
    filtersActive,
    resetFilters,
  } = useFinanceDocumentBrowseFilters(
    orders,
    (o) => [o.order_number, o.subject, o.customer_name, o.display_status],
    {
      getStatus: (o) => o.display_status,
      getCustomerName: (o) => o.customer_name,
      getDocumentNumber: (o) => o.order_number,
      extraTextFields: [{ key: "subject", getValue: (o) => o.subject }],
      getNetMinor: (o) => o.total_net_minor,
      getGrossMinor: (o) => o.total_gross_minor,
      getDateValue: (o, field) => {
        if (field === "orderDate") return o.order_date;
        if (field === "created") return o.created_at;
        return null;
      },
      dateFields: ["orderDate", "created"],
      getSortValue: (o, column) => {
        switch (column) {
          case "id":
            return o.order_number;
          case "subject":
            return o.subject;
          case "customer":
            return o.customer_name;
          case "status":
            return o.display_status;
          case "orderDate":
            return o.order_date;
          case "net":
            return o.total_net_minor;
          case "gross":
            return o.total_gross_minor;
          case "created":
            return o.created_at;
          default:
            return null;
        }
      },
    },
    listSearchQuery,
  );

  const sortProps = (column: OrderColumnId) =>
    financeColumnSortProps(column, sort, order, setSort, clearSort);

  const okMessage = ok ? (ok === "created" ? t("common.created") : ok) : null;

  return (
    <FinancePartyListDialogHost customerViewById={customerViewById}>
      <FinanceDocumentListDialogHost regionalSettings={regionalSettings} canWrite={canWrite}>
      {canWrite ? (
        <FinanceOrderCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
      ) : null}
      <FinanceDocumentBrowseListShell
        title={t("financeOrders.title")}
        searchId="finance-orders-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={filtersActive}
        onResetFilters={resetFilters}
        okMessage={okMessage}
        toolbarEnd={
          <>
            <FinanceDocumentScopePopover
              filtersActive={
                statusFilter !== "" || customerFilter.trim() !== "" || idFilter.trim() !== ""
              }
              statusFilter={statusFilter}
              statusLabels={statusLabels}
              onStatusFilterChange={setStatusFilter}
              customerFilter={customerFilter}
              onCustomerFilterChange={setCustomerFilter}
              idFilter={idFilter}
              onIdFilterChange={setIdFilter}
            />
            <ListTableColumnVisibility
              columns={tableLayout.toggleableColumns}
              visibility={tableLayout.visibility}
              onVisibilityChange={(id, visible) =>
                tableLayout.setColumnVisible(id as OrderColumnId, visible)
              }
            />
          </>
        }
        count={filtered.length}
        countLabel={t("finance.orders")}
      >
        {selected.size > 0 ? (
          <div
            className="flex flex-wrap items-center gap-3 border-b border-[var(--shell-border-subtle)] bg-[var(--theme-badge-soft-bg)] px-3 py-2 text-sm"
            data-orders-selection-bar
          >
            <span className="font-medium">{t("financeOrders.toProject.selected", { count: selected.size })}</span>
            <button
              type="button"
              className="text-xs text-[var(--theme-link)] hover:underline"
              onClick={() => setSelected(new Set())}
            >
              {t("financeOrders.toProject.clearSelection")}
            </button>
            <Button type="button" size="sm" className="ml-auto" onClick={() => setProjectOrders(selectedRows())} data-orders-to-project>
              {t("financeOrders.toProject.action")}
            </Button>
          </div>
        ) : null}
        <AppTable
          className={FINANCE_DOCUMENT_LIST_TABLE_CLASS}
          style={{ minWidth: tableLayout.tableMinWidth }}
        >
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(tableLayout.visibleColumnIds, (id) =>
              tableLayout.getWidth(id as OrderColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {tableLayout.isColumnVisible("id") ? (
                <AppTableHead onResizeStart={resize("id")}>
                  <FinanceDocumentTextTableHeader
                    title={t("common.id")}
                    filterValue={idFilter}
                    onFilterChange={setIdFilter}
                    {...sortProps("id")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("subject") ? (
                <AppTableHead onResizeStart={resize("subject")}>
                  <FinanceDocumentTextTableHeader
                    title={t("finance.common.subject")}
                    filterValue={extraTextFilters.subject ?? ""}
                    onFilterChange={(v) => setExtraTextFilter("subject", v)}
                    {...sortProps("subject")}
                  />
                </AppTableHead>
              ) : null}
              <AppTableHead onResizeStart={resize("customer")}>
                <FinanceDocumentCustomerTableHeader
                  title={t("finance.common.customer")}
                  filterValue={customerFilter}
                  onFilterChange={setCustomerFilter}
                  {...sortProps("customer")}
                />
              </AppTableHead>
              {tableLayout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <FinanceDocumentStatusTableHeader
                    title={t("common.status")}
                    statusLabels={statusLabels}
                    filterValue={statusFilter}
                    onFilterChange={setStatusFilter}
                    {...sortProps("status")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("orderDate") ? (
                <AppTableHead onResizeStart={resize("orderDate")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("financeOrders.orderDate")}
                    fromValue={getDateFilter("orderDate").from}
                    toValue={getDateFilter("orderDate").to}
                    onFromChange={(v) => setDateFilterFrom("orderDate", v)}
                    onToChange={(v) => setDateFilterTo("orderDate", v)}
                    {...sortProps("orderDate")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("net") ? (
                <AppTableHead onResizeStart={resize("net")}>
                  <FinanceDocumentAmountRangeTableHeader
                    title={t("finance.net")}
                    minValue={netMin}
                    maxValue={netMax}
                    onMinChange={setNetMin}
                    onMaxChange={setNetMax}
                    {...sortProps("net")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("gross") ? (
                <AppTableHead onResizeStart={resize("gross")}>
                  <FinanceDocumentAmountRangeTableHeader
                    title={t("finance.gross")}
                    minValue={grossMin}
                    maxValue={grossMax}
                    onMinChange={setGrossMin}
                    onMaxChange={setGrossMax}
                    {...sortProps("gross")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("offers") ? (
                <AppTableHead onResizeStart={resize("offers")}>
                  <span className="block truncate text-xs font-medium">{t("finance.offers")}</span>
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("created") ? (
                <AppTableHead onResizeStart={resize("created")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("common.created")}
                    fromValue={getDateFilter("created").from}
                    toValue={getDateFilter("created").to}
                    onFromChange={(v) => setDateFilterFrom("created", v)}
                    onToChange={(v) => setDateFilterTo("created", v)}
                    {...sortProps("created")}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={tableLayout.colSpan}>{t("common.noData")}</AppTableEmptyRow>
            ) : (
              filtered.map((o) => (
                <FinanceDocumentListContextRow
                  key={o.id}
                  kind="order"
                  documentId={o.id}
                  status={o.status}
                  extraActions={statusActions(o)}
                >
                  {tableLayout.isColumnVisible("id") ? (
                    <AppTableCell className="font-mono text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-2">
                        {canWrite ? (
                          <Checkbox
                            checked={selected.has(o.id)}
                            onCheckedChange={(v) => toggleSelected(o.id, v === true)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={t("financeOrders.toProject.select", { number: o.order_number })}
                            data-order-select={o.id}
                          />
                        ) : null}
                        <FinanceDocumentNumberLink kind="order" documentId={o.id} label={o.order_number} />
                      </span>
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("subject") ? (
                    <AppTableCell className="text-sm">
                      {o.subject?.trim() ? (
                        o.subject
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </AppTableCell>
                  ) : null}
                  <AppTableCell className={listTableNameCellCol()}>
                    <FinanceCustomerNameLink customerId={o.customer_id} name={o.customer_name} />
                  </AppTableCell>
                  {tableLayout.isColumnVisible("status") ? (
                    <AppTableCell>
                      <Badge variant={financeDocumentStatusBadgeVariant(o.display_status)}>
                        {statusLabels[o.display_status] ?? o.display_status}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("orderDate") ? (
                    <AppTableCell className="text-xs">{fmt.date(o.order_date)}</AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("net") ? (
                    <AppTableCell className="text-right font-mono text-xs">
                      {fmt.currency(o.total_net_minor, o.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("gross") ? (
                    <AppTableCell className="text-right font-mono text-xs">
                      {fmt.currency(o.total_gross_minor, o.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("offers") ? (
                    <AppTableCell className="text-xs">
                      {o.offer_id ? (
                        <FinanceDocumentNumberLink
                          kind="offer"
                          documentId={o.offer_id}
                          label={<Link2 aria-hidden className="size-4" />}
                          title={t("finance.offers")}
                        />
                      ) : (
                        "—"
                      )}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("created") ? (
                    <AppTableCell className="text-xs text-muted-foreground">{fmt.date(o.created_at)}</AppTableCell>
                  ) : null}
                </FinanceDocumentListContextRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </FinanceDocumentBrowseListShell>
      <FinanceStatusConfirmDialog
        open={!!cancelTarget}
        busy={!!cancelTarget && busyId === cancelTarget.id}
        title={t("financeOrders.listStatus.cancelTitle", { number: cancelTarget?.order_number ?? "" })}
        description={t("financeOrders.listStatus.cancelDescription")}
        confirmLabel={t("financeOrders.listStatus.cancel")}
        onCancel={() => setCancelTarget(null)}
        onConfirm={() => {
          const row = cancelTarget;
          if (!row) return;
          void changeStatus(row, "cancelled").finally(() => setCancelTarget(null));
        }}
      />
      <OrdersToProjectDialog
        orders={projectOrders ?? []}
        open={projectOrders !== null}
        onOpenChange={(next) => {
          if (!next) setProjectOrders(null);
        }}
        formatMoney={(minor, currency) => fmt.currency(minor, currency)}
      />
    </FinanceDocumentListDialogHost>
    </FinancePartyListDialogHost>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { cancelCoreInvoice, duplicateInvoice } from "@/app/(main)/dashboard/finance/_actions/invoice-duplicate";
import { FinanceStatusConfirmDialog } from "@/components/finance/FinanceStatusConfirmDialog";
import { appToast } from "@/lib/ui/app-toast";
import { Routes } from "@/lib/routes";
import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { FinanceInvoiceCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { FinanceDocumentBrowseListShell } from "@/components/finance/FinanceDocumentBrowseListShell";
import { FinanceDocumentScopePopover } from "@/components/finance/FinanceDocumentScopePopover";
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
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { isDueBeforeIssue } from "@/lib/finance/finance-due-date";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

export type InvoiceCoreListRow = {
  id: string;
  invoice_number: string;
  status: string;
  invoice_date: string;
  due_date: string | null;
  currency_code: string;
  total_net_minor: number;
  total_tax_minor: number;
  total_gross_minor: number;
  sent_at: string | null;
  created_at: string;
  customer_id: string | null;
  customer_name: string | null;
  subject: string | null;
};

type InvoiceColumnId =
  | "id"
  | "subject"
  | "customer"
  | "status"
  | "invoiceDate"
  | "dueDate"
  | "net"
  | "tax"
  | "gross"
  | "sent";

type Props = {
  invoices: InvoiceCoreListRow[];
  customerViewById: Record<string, CustomerFormInitial>;
  regionalSettings: EffectiveRegionalSettings;
  ok?: string;
  canWrite: boolean;
  canDeleteDrafts?: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
  openCreate?: boolean;
};

export default function FinanceInvoicesCoreClient({
  invoices: invoicesProp,
  customerViewById,
  regionalSettings,
  ok,
  canWrite,
  canDeleteDrafts = false,
  createOptions,
  openCreate = false,
}: Props) {
  const { tenantId } = useQueryScope();
  const invoices = useRscSeededQuery({
    queryKey: financeKeys.invoices(tenantId),
    initialData: invoicesProp,
  });
  const t = useT();
  const router = useRouter();

  /** Fortlaufende Rechnung: neuer Entwurf mit gleichen Positionen, danach öffnen und anpassen. */
  async function duplicate(invoiceId: string) {
    const res = await duplicateInvoice(invoiceId);
    if (!res.ok) {
      appToast.error(t("financeDocumentPage.duplicateFailed"));
      return;
    }
    appToast.success(t("financeDocumentPage.duplicated"));
    router.push(`${Routes.finance.invoicesCore}/${res.invoiceId}`);
  }

  const [cancelTarget, setCancelTarget] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCancelling(true);
    const res = await cancelCoreInvoice(cancelTarget);
    setCancelling(false);
    setCancelTarget(null);
    if (!res.ok) {
      appToast.error(t(res.error));
      return;
    }
    appToast.success(t("financeDocumentPage.cancelInvoice.done"));
    router.refresh();
  }

  const listSearchQuery = useListSearchQuery();
  const fmt = regionalFormatters(regionalSettings);
  const [createOpen, setCreateOpen] = useState(openCreate);

  const invoiceColumns = useMemo(
    () =>
      (
        [
          {
            id: "id" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "subject" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.subject,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.subject,
            label: t("finance.common.subject"),
          },
          {
            id: "customer" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.customer,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.customer,
            hideable: false,
          },
          {
            id: "status" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "invoiceDate" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("financeInvoices.invoiceDate"),
          },
          {
            id: "dueDate" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("finance.dueDate"),
          },
          {
            id: "net" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.net"),
          },
          {
            id: "tax" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.tax"),
          },
          {
            id: "gross" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.gross"),
          },
          {
            id: "sent" as InvoiceColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("finance.sent"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  const tableLayout = useFinanceDocumentListLayout("easy-erp:finance-invoices-v2", invoiceColumns);
  const resize = (id: InvoiceColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    tableLayout.startResize(id, e);

  const statusLabels: Record<string, string> = {
    draft: t("financeInvoices.status.draft"),
    sent: t("financeInvoices.status.sent"),
    partial: t("financeInvoices.status.partial"),
    paid: t("financeInvoices.status.paid"),
    cancelled: t("financeInvoices.status.cancelled"),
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
    taxMin,
    setTaxMin,
    taxMax,
    setTaxMax,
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
    invoices,
    (inv) => [inv.invoice_number, inv.subject, inv.customer_name, inv.status],
    {
      getStatus: (inv) => inv.status,
      getCustomerName: (inv) => inv.customer_name,
      getDocumentNumber: (inv) => inv.invoice_number,
      extraTextFields: [{ key: "subject", getValue: (inv) => inv.subject }],
      getNetMinor: (inv) => inv.total_net_minor,
      getGrossMinor: (inv) => inv.total_gross_minor,
      getTaxMinor: (inv) => inv.total_tax_minor,
      getDateValue: (inv, field) => {
        if (field === "invoiceDate") return inv.invoice_date;
        if (field === "dueDate") return inv.due_date;
        if (field === "sent") return inv.sent_at;
        return null;
      },
      dateFields: ["invoiceDate", "dueDate", "sent"],
      getSortValue: (inv, column) => {
        switch (column) {
          case "id":
            return inv.invoice_number;
          case "subject":
            return inv.subject;
          case "customer":
            return inv.customer_name;
          case "status":
            return inv.status;
          case "invoiceDate":
            return inv.invoice_date;
          case "dueDate":
            return inv.due_date;
          case "net":
            return inv.total_net_minor;
          case "tax":
            return inv.total_tax_minor;
          case "gross":
            return inv.total_gross_minor;
          case "sent":
            return inv.sent_at;
          default:
            return null;
        }
      },
    },
    listSearchQuery,
  );

  const sortProps = (column: InvoiceColumnId) =>
    financeColumnSortProps(column, sort, order, setSort, clearSort);

  const okMessage = ok ? (ok === "created" ? t("common.created") : ok) : null;

  return (
    <FinancePartyListDialogHost customerViewById={customerViewById}>
      <FinanceDocumentListDialogHost regionalSettings={regionalSettings} canWrite={canWrite} canDeleteDrafts={canDeleteDrafts}>
      {canWrite ? (
        <FinanceInvoiceCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
      ) : null}
      <FinanceDocumentBrowseListShell
        title={t("financeInvoices.title")}
        searchId="finance-invoices-search"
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
                tableLayout.setColumnVisible(id as InvoiceColumnId, visible)
              }
            />
          </>
        }
        count={filtered.length}
        countLabel={t("financeInvoices.title")}
      >
        <AppTable
          className={FINANCE_DOCUMENT_LIST_TABLE_CLASS}
          style={{ minWidth: tableLayout.tableMinWidth }}
        >
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(tableLayout.visibleColumnIds, (id) =>
              tableLayout.getWidth(id as InvoiceColumnId),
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
              {tableLayout.isColumnVisible("invoiceDate") ? (
                <AppTableHead onResizeStart={resize("invoiceDate")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("financeInvoices.invoiceDate")}
                    fromValue={getDateFilter("invoiceDate").from}
                    toValue={getDateFilter("invoiceDate").to}
                    onFromChange={(v) => setDateFilterFrom("invoiceDate", v)}
                    onToChange={(v) => setDateFilterTo("invoiceDate", v)}
                    {...sortProps("invoiceDate")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("dueDate") ? (
                <AppTableHead onResizeStart={resize("dueDate")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("finance.dueDate")}
                    fromValue={getDateFilter("dueDate").from}
                    toValue={getDateFilter("dueDate").to}
                    onFromChange={(v) => setDateFilterFrom("dueDate", v)}
                    onToChange={(v) => setDateFilterTo("dueDate", v)}
                    {...sortProps("dueDate")}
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
              {tableLayout.isColumnVisible("tax") ? (
                <AppTableHead onResizeStart={resize("tax")}>
                  <FinanceDocumentAmountRangeTableHeader
                    title={t("finance.tax")}
                    minValue={taxMin}
                    maxValue={taxMax}
                    onMinChange={setTaxMin}
                    onMaxChange={setTaxMax}
                    {...sortProps("tax")}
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
              {tableLayout.isColumnVisible("sent") ? (
                <AppTableHead onResizeStart={resize("sent")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("finance.sent")}
                    fromValue={getDateFilter("sent").from}
                    toValue={getDateFilter("sent").to}
                    onFromChange={(v) => setDateFilterFrom("sent", v)}
                    onToChange={(v) => setDateFilterTo("sent", v)}
                    {...sortProps("sent")}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={tableLayout.colSpan}>{t("common.noData")}</AppTableEmptyRow>
            ) : (
              filtered.map((inv) => {
                const isOverdue =
                  inv.due_date &&
                  inv.status !== "paid" &&
                  inv.status !== "cancelled" &&
                  new Date(inv.due_date) < new Date();
                const dueBeforeIssue = isDueBeforeIssue(inv.invoice_date, inv.due_date);

                return (
                  <FinanceDocumentListContextRow
                    key={inv.id}
                    kind="invoice"
                    documentId={inv.id}
                    status={inv.status}
                    className={isOverdue || dueBeforeIssue ? "bg-destructive/5" : undefined}
                    extraActions={
                      canWrite
                        ? [
                            {
                              id: "invoice-duplicate",
                              label: t("financeDocumentPage.duplicate"),
                              separatorBefore: true,
                              onSelect: () => void duplicate(inv.id),
                            },
                            ...(inv.status === "sent"
                              ? [
                                  {
                                    id: "invoice-cancel",
                                    label: t("financeDocumentPage.cancelInvoice.action"),
                                    variant: "destructive" as const,
                                    onSelect: () => setCancelTarget(inv.id),
                                  },
                                ]
                              : []),
                          ]
                        : undefined
                    }
                  >
                    {tableLayout.isColumnVisible("id") ? (
                      <AppTableCell className="font-mono text-xs text-muted-foreground">
                        <FinanceDocumentNumberLink
                          kind="invoice"
                          documentId={inv.id}
                          label={inv.invoice_number}
                        />
                      </AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("subject") ? (
                      <AppTableCell className="text-sm">
                        {inv.subject?.trim() ? (
                          inv.subject
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </AppTableCell>
                    ) : null}
                    <AppTableCell className={listTableNameCellCol()}>
                      <FinanceCustomerNameLink customerId={inv.customer_id} name={inv.customer_name} />
                    </AppTableCell>
                    {tableLayout.isColumnVisible("status") ? (
                      <AppTableCell>
                        <Badge variant={financeDocumentStatusBadgeVariant(inv.status)}>
                          {statusLabels[inv.status] ?? inv.status}
                        </Badge>
                      </AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("invoiceDate") ? (
                      <AppTableCell className="text-xs">{fmt.date(inv.invoice_date)}</AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("dueDate") ? (
                      <AppTableCell className="text-xs">
                        {inv.due_date ? (
                          <span className={isOverdue || dueBeforeIssue ? "font-semibold text-destructive" : undefined}>
                            {fmt.date(inv.due_date)}
                            {dueBeforeIssue ? (
                              <span className="ml-1" title={t("financeOffers.dueBeforeIssue")}>
                                !
                              </span>
                            ) : null}
                          </span>
                        ) : (
                          "—"
                        )}
                      </AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("net") ? (
                      <AppTableCell className="text-right font-mono text-xs">
                        {fmt.currency(inv.total_net_minor, inv.currency_code)}
                      </AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("tax") ? (
                      <AppTableCell className="text-right font-mono text-xs">
                        {fmt.currency(inv.total_tax_minor, inv.currency_code)}
                      </AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("gross") ? (
                      <AppTableCell className="text-right font-mono text-xs font-medium">
                        {fmt.currency(inv.total_gross_minor, inv.currency_code)}
                      </AppTableCell>
                    ) : null}
                    {tableLayout.isColumnVisible("sent") ? (
                      <AppTableCell className="text-xs text-muted-foreground">
                        {inv.sent_at ? fmt.date(inv.sent_at) : "—"}
                      </AppTableCell>
                    ) : null}
                  </FinanceDocumentListContextRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </FinanceDocumentBrowseListShell>
      <FinanceStatusConfirmDialog
        open={cancelTarget !== null}
        title={t("financeDocumentPage.cancelInvoice.title")}
        description={t("financeDocumentPage.cancelInvoice.description")}
        confirmLabel={t("financeDocumentPage.cancelInvoice.action")}
        busy={cancelling}
        onConfirm={() => void confirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </FinanceDocumentListDialogHost>
    </FinancePartyListDialogHost>
  );
}

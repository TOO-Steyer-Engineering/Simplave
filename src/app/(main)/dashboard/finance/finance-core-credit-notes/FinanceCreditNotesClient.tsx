"use client";

import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { FinanceCreditNoteCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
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
import type { FinanceDocumentCreateFormOptions } from "@/lib/finance/finance-document-create-types";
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
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

export type CreditNoteListRow = {
  id: string;
  credit_note_number: string;
  status: string;
  issue_date: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  reason: string | null;
  customer_id: string | null;
  customer_name: string | null;
};

type CreditNoteColumnId =
  | "id"
  | "customer"
  | "status"
  | "issueDate"
  | "net"
  | "gross"
  | "reason";

type Props = {
  creditNotes: CreditNoteListRow[];
  customerViewById: Record<string, CustomerFormInitial>;
  regionalSettings: EffectiveRegionalSettings;
  ok?: string;
  canWrite: boolean;
  canDeleteDrafts?: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
};

export default function FinanceCreditNotesClient({
  creditNotes: creditNotesProp,
  customerViewById,
  regionalSettings,
  ok,
  canWrite,
  canDeleteDrafts = false,
  createOptions,
}: Props) {
  const { tenantId } = useQueryScope();
  const creditNotes = useRscSeededQuery({
    queryKey: financeKeys.creditNotes(tenantId),
    initialData: creditNotesProp,
  });
  const t = useT();
  const listSearchQuery = useListSearchQuery();
  const fmt = regionalFormatters(regionalSettings);
  const [createOpen, setCreateOpen] = useState(false);

  const creditNoteColumns = useMemo(
    () =>
      (
        [
          {
            id: "id" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "customer" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.customer,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.customer,
            hideable: false,
          },
          {
            id: "status" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "issueDate" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("financeCreditNotes.issueDate"),
          },
          {
            id: "net" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.net"),
          },
          {
            id: "gross" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.gross"),
          },
          {
            id: "reason" as CreditNoteColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.customer,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.customer,
            label: t("financeCreditNotes.reason"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  const tableLayout = useFinanceDocumentListLayout("easy-erp:finance-credit-notes-v2", creditNoteColumns);
  const resize = (id: CreditNoteColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    tableLayout.startResize(id, e);

  const statusLabels: Record<string, string> = {
    draft: t("financeCreditNotes.status.draft"),
    finalized: t("financeCreditNotes.status.finalized"),
    void: t("financeCreditNotes.status.void"),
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
    reasonFilter,
    setReasonFilter,
    getDateFilter,
    setDateFilterFrom,
    setDateFilterTo,
    sort,
    order,
    setSort,
    clearSort,
    filtered,
    filtersActive,
    resetFilters,
  } = useFinanceDocumentBrowseFilters(
    creditNotes,
    (cn) => [cn.credit_note_number, cn.customer_name, cn.reason, cn.status],
    {
      getStatus: (cn) => cn.status,
      getCustomerName: (cn) => cn.customer_name,
      getDocumentNumber: (cn) => cn.credit_note_number,
      getNetMinor: (cn) => cn.total_net_minor,
      getGrossMinor: (cn) => cn.total_gross_minor,
      getReason: (cn) => cn.reason,
      getDateValue: (cn, field) => (field === "issueDate" ? cn.issue_date : null),
      dateFields: ["issueDate"],
      getSortValue: (cn, column) => {
        switch (column) {
          case "id":
            return cn.credit_note_number;
          case "customer":
            return cn.customer_name;
          case "status":
            return cn.status;
          case "issueDate":
            return cn.issue_date;
          case "net":
            return cn.total_net_minor;
          case "gross":
            return cn.total_gross_minor;
          case "reason":
            return cn.reason;
          default:
            return null;
        }
      },
    },
    listSearchQuery,
  );

  const sortProps = (column: CreditNoteColumnId) =>
    financeColumnSortProps(column, sort, order, setSort, clearSort);

  const okMessage = ok ? (ok === "created" ? t("common.created") : ok) : null;

  return (
    <FinancePartyListDialogHost customerViewById={customerViewById}>
      <FinanceDocumentListDialogHost regionalSettings={regionalSettings} canWrite={canWrite} canDeleteDrafts={canDeleteDrafts}>
      {canWrite ? (
        <FinanceCreditNoteCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
      ) : null}
      <FinanceDocumentBrowseListShell
        title={t("financeCreditNotes.title")}
        searchId="finance-credit-notes-search"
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
                tableLayout.setColumnVisible(id as CreditNoteColumnId, visible)
              }
            />
          </>
        }
        count={filtered.length}
        countLabel={t("financeCreditNotes.title")}
      >
        <AppTable
          className={FINANCE_DOCUMENT_LIST_TABLE_CLASS}
          style={{ minWidth: tableLayout.tableMinWidth }}
        >
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(tableLayout.visibleColumnIds, (id) =>
              tableLayout.getWidth(id as CreditNoteColumnId),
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
              {tableLayout.isColumnVisible("issueDate") ? (
                <AppTableHead onResizeStart={resize("issueDate")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("financeCreditNotes.issueDate")}
                    fromValue={getDateFilter("issueDate").from}
                    toValue={getDateFilter("issueDate").to}
                    onFromChange={(v) => setDateFilterFrom("issueDate", v)}
                    onToChange={(v) => setDateFilterTo("issueDate", v)}
                    {...sortProps("issueDate")}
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
              {tableLayout.isColumnVisible("reason") ? (
                <AppTableHead onResizeStart={resize("reason")}>
                  <FinanceDocumentTextTableHeader
                    title={t("financeCreditNotes.reason")}
                    filterValue={reasonFilter}
                    onFilterChange={setReasonFilter}
                    {...sortProps("reason")}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={tableLayout.colSpan}>{t("common.noData")}</AppTableEmptyRow>
            ) : (
              filtered.map((cn) => (
                <FinanceDocumentListContextRow
                  key={cn.id}
                  kind="credit_note"
                  documentId={cn.id}
                  status={cn.status}
                >
                  {tableLayout.isColumnVisible("id") ? (
                    <AppTableCell className="font-mono text-xs text-muted-foreground">
                      <FinanceDocumentNumberLink
                        kind="credit_note"
                        documentId={cn.id}
                        label={cn.credit_note_number}
                      />
                    </AppTableCell>
                  ) : null}
                  <AppTableCell className={listTableNameCellCol()}>
                    <FinanceCustomerNameLink customerId={cn.customer_id} name={cn.customer_name} />
                  </AppTableCell>
                  {tableLayout.isColumnVisible("status") ? (
                    <AppTableCell>
                      <Badge variant={financeDocumentStatusBadgeVariant(cn.status)}>
                        {statusLabels[cn.status] ?? cn.status}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("issueDate") ? (
                    <AppTableCell className="text-xs">{fmt.date(cn.issue_date)}</AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("net") ? (
                    <AppTableCell className="text-right font-mono text-xs">
                      {fmt.currency(cn.total_net_minor, cn.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("gross") ? (
                    <AppTableCell className="text-right font-mono text-xs">
                      {fmt.currency(cn.total_gross_minor, cn.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("reason") ? (
                    <AppTableCell className="text-xs text-muted-foreground">{cn.reason ?? "—"}</AppTableCell>
                  ) : null}
                </FinanceDocumentListContextRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </FinanceDocumentBrowseListShell>
    </FinanceDocumentListDialogHost>
    </FinancePartyListDialogHost>
  );
}

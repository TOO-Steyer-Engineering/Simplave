"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { FinancePaymentsScopePopover } from "@/components/finance/FinancePaymentsScopePopover";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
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
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import {
  FinanceDocumentAmountRangeTableHeader,
  FinanceDocumentDateRangeTableHeader,
  FinanceDocumentTextTableHeader,
} from "@/components/finance/FinanceDocumentTableHeaders";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import {
  FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS,
  FINANCE_PAYMENTS_LIST_COL_WIDTHS,
  FINANCE_PAYMENTS_LIST_TABLE_CLASS,
} from "@/lib/finance/finance-ui-patterns";
import { useFinanceDocumentListLayout } from "@/lib/finance/use-finance-document-list-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { regionalFormatters, type EffectiveRegionalSettings } from "@/lib/regional";
import { Routes } from "@/lib/routes";
import { paymentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

export type PaymentListRow = {
  id: string;
  amount: number;
  currency_code: string;
  status: string;
  paid_at: string | null;
  created_at: string;
  reference: string | null;
  finance_invoices: {
    id: string;
    invoice_number: string | null;
    finance_customers: { name: string } | null;
  } | null;
};

export type PaymentsBrowseQuery = {
  status: string;
  dateFrom: string;
  dateTo: string;
};

type PaymentColumnId =
  | "paymentDate"
  | "amount"
  | "status"
  | "counterparty"
  | "invoiceRef"
  | "reference";

type PaymentSortKey = "paymentDate" | "amount" | "counterparty";

const PAYMENT_STATUS_VALUES = ["pending", "succeeded", "failed", "refunded"] as const;

type Props = {
  payments: PaymentListRow[];
  regionalSettings: EffectiveRegionalSettings;
  browseQuery: PaymentsBrowseQuery;
  csvHref: string;
  excelHref: string;
  errorMessage?: string | null;
};

function paymentDate(row: PaymentListRow): string | null {
  return row.paid_at ?? row.created_at;
}

function counterpartyName(row: PaymentListRow): string {
  return row.finance_invoices?.finance_customers?.name ?? "";
}

export function FinancePaymentsClient({
  payments: paymentsProp,
  regionalSettings,
  browseQuery,
  csvHref,
  excelHref,
  errorMessage,
}: Props) {
  const { tenantId } = useQueryScope();
  const payments = useRscSeededQuery({
    queryKey: financeKeys.payments(tenantId, {
      status: browseQuery.status,
      dateFrom: browseQuery.dateFrom,
      dateTo: browseQuery.dateTo,
    }),
    initialData: paymentsProp,
  });
  const t = useT();
  const router = useRouter();
  const fmt = regionalFormatters(regionalSettings);
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [amountMin, setAmountMin] = useState("");
  const [amountMax, setAmountMax] = useState("");
  const [counterpartyFilter, setCounterpartyFilter] = useState("");
  const [invoiceRefFilter, setInvoiceRefFilter] = useState("");
  const [referenceFilter, setReferenceFilter] = useState("");
  const [sort, setSort] = useState<{ key: PaymentSortKey | null; order: "asc" | "desc" }>({
    key: null,
    order: "asc",
  });

  const paymentColumns = useMemo(
    () =>
      (
        [
          {
            id: "paymentDate" as PaymentColumnId,
            defaultWidth: FINANCE_PAYMENTS_LIST_COL_WIDTHS.paymentDate,
            minWidth: FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS.paymentDate,
            label: t("financePayments.paymentDate"),
          },
          {
            id: "amount" as PaymentColumnId,
            defaultWidth: FINANCE_PAYMENTS_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS.amount,
            label: t("financePayments.amount"),
          },
          {
            id: "status" as PaymentColumnId,
            defaultWidth: FINANCE_PAYMENTS_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
          },
          {
            id: "counterparty" as PaymentColumnId,
            defaultWidth: FINANCE_PAYMENTS_LIST_COL_WIDTHS.counterparty,
            minWidth: FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS.counterparty,
            hideable: false,
          },
          {
            id: "invoiceRef" as PaymentColumnId,
            defaultWidth: FINANCE_PAYMENTS_LIST_COL_WIDTHS.invoiceRef,
            minWidth: FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS.invoiceRef,
            label: t("financePayments.invoiceRef"),
          },
          {
            id: "reference" as PaymentColumnId,
            defaultWidth: FINANCE_PAYMENTS_LIST_COL_WIDTHS.reference,
            minWidth: FINANCE_PAYMENTS_LIST_COL_MIN_WIDTHS.reference,
            label: t("financePayments.reference"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  const tableLayout = useFinanceDocumentListLayout("easy-erp:finance-payments", paymentColumns);
  const resize = (id: PaymentColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    tableLayout.startResize(id, e);

  const statusLabels: Record<string, string> = {
    pending: t("financePayments.status.pending"),
    succeeded: t("financePayments.status.succeeded"),
    failed: t("financePayments.status.failed"),
    refunded: t("financePayments.status.refunded"),
  };

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: t("common.all") },
      ...PAYMENT_STATUS_VALUES.map((s) => ({ value: s, label: statusLabels[s] })),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t],
  );

  /** Strukturierte Filter (Status, Zeitraum) sind URL-getrieben (serverseitig angewandt). */
  function navigate(next: Partial<PaymentsBrowseQuery>) {
    const merged = { ...browseQuery, ...next };
    const params = new URLSearchParams();
    if (merged.status) params.set("status", merged.status);
    if (merged.dateFrom) params.set("date_from", merged.dateFrom);
    if (merged.dateTo) params.set("date_to", merged.dateTo);
    const qs = params.toString();
    router.push(qs ? `${Routes.finance.payments}?${qs}` : Routes.finance.payments);
  }

  const scopeFiltersActive = Boolean(browseQuery.dateFrom || browseQuery.dateTo);
  const structuredFiltersActive = Boolean(
    browseQuery.status ||
      browseQuery.dateFrom ||
      browseQuery.dateTo ||
      amountMin.trim() ||
      amountMax.trim() ||
      counterpartyFilter.trim() ||
      invoiceRefFilter.trim() ||
      referenceFilter.trim() ||
      sort.key,
  );
  const browseFiltersActive = structuredFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setAmountMin("");
    setAmountMax("");
    setCounterpartyFilter("");
    setInvoiceRefFilter("");
    setReferenceFilter("");
    setSort({ key: null, order: "asc" });
    router.push(Routes.finance.payments);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = payments;
    if (counterpartyFilter.trim()) {
      const cq = counterpartyFilter.trim().toLowerCase();
      rows = rows.filter((row) => counterpartyName(row).toLowerCase().includes(cq));
    }
    if (invoiceRefFilter.trim()) {
      const iq = invoiceRefFilter.trim().toLowerCase();
      rows = rows.filter((row) =>
        (row.finance_invoices?.invoice_number ?? row.finance_invoices?.id ?? "")
          .toLowerCase()
          .includes(iq),
      );
    }
    if (referenceFilter.trim()) {
      const rq = referenceFilter.trim().toLowerCase();
      rows = rows.filter((row) => (row.reference ?? "").toLowerCase().includes(rq));
    }
    if (amountMin.trim() || amountMax.trim()) {
      rows = rows.filter((row) => {
        const minor = Math.round((row.amount ?? 0) * 100);
        const min = amountMin.trim() ? Math.round(Number(amountMin.replace(",", ".")) * 100) : null;
        const max = amountMax.trim() ? Math.round(Number(amountMax.replace(",", ".")) * 100) : null;
        if (min != null && !Number.isNaN(min) && minor < min) return false;
        if (max != null && !Number.isNaN(max) && minor > max) return false;
        return true;
      });
    }
    if (q) {
      rows = rows.filter((row) =>
        [
          row.reference,
          row.status,
          row.finance_invoices?.invoice_number,
          row.finance_invoices?.finance_customers?.name,
        ].some((field) => field?.toLowerCase().includes(q)),
      );
    }
    if (sort.key) {
      const key = sort.key;
      const dir = sort.order === "desc" ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        let cmp = 0;
        if (key === "amount") {
          cmp = (a.amount ?? 0) - (b.amount ?? 0);
        } else if (key === "counterparty") {
          cmp = counterpartyName(a).localeCompare(counterpartyName(b), undefined, {
            sensitivity: "base",
          });
        } else {
          cmp = (paymentDate(a) ?? "").localeCompare(paymentDate(b) ?? "");
        }
        return cmp * dir;
      });
    }
    return rows;
  }, [payments, query, sort, amountMin, amountMax, counterpartyFilter, invoiceRefFilter, referenceFilter]);

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financePayments.title")}
        description={t("financePayments.subtitle")}
        searchId="finance-payments-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        exportActions={
          <FinanceListCsvExportActions
            csvHref={csvHref}
            excelHref={excelHref}
            csvLabel={t("financePayments.exportCsv")}
            excelLabel={t("financePayments.exportExcel")}
            intro={t("financePayments.subtitle")}
          />
        }
        toolbarEnd={
          <>
            <FinancePaymentsScopePopover
              dateFrom={browseQuery.dateFrom}
              dateTo={browseQuery.dateTo}
              filtersActive={scopeFiltersActive}
              onDateFromChange={(value) => navigate({ dateFrom: value })}
              onDateToChange={(value) => navigate({ dateTo: value })}
            />
            <ListTableColumnVisibility
              columns={tableLayout.toggleableColumns}
              visibility={tableLayout.visibility}
              onVisibilityChange={(id, visible) =>
                tableLayout.setColumnVisible(id as PaymentColumnId, visible)
              }
            />
          </>
        }
      />

      {errorMessage ? (
        <div className="rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] p-4 text-sm text-[var(--status-bad-fg)]">
          {errorMessage}
        </div>
      ) : null}

      <ListBrowseTableSlot>
        <AppTable
          className={FINANCE_PAYMENTS_LIST_TABLE_CLASS}
          style={{ minWidth: tableLayout.tableMinWidth }}
        >
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(tableLayout.visibleColumnIds, (id) =>
              tableLayout.getWidth(id as PaymentColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {tableLayout.isColumnVisible("paymentDate") ? (
                <AppTableHead onResizeStart={resize("paymentDate")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("financePayments.paymentDate")}
                    fromValue={browseQuery.dateFrom}
                    toValue={browseQuery.dateTo}
                    onFromChange={(v) => navigate({ dateFrom: v })}
                    onToChange={(v) => navigate({ dateTo: v })}
                    sortActive={sort.key === "paymentDate"}
                    sortOrder={sort.order}
                    onSortAsc={() => setSort({ key: "paymentDate", order: "asc" })}
                    onSortDesc={() => setSort({ key: "paymentDate", order: "desc" })}
                    onClearSort={() => setSort({ key: null, order: "asc" })}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("amount") ? (
                <AppTableHead onResizeStart={resize("amount")} className="text-right">
                  <FinanceDocumentAmountRangeTableHeader
                    title={t("financePayments.amount")}
                    minValue={amountMin}
                    maxValue={amountMax}
                    onMinChange={setAmountMin}
                    onMaxChange={setAmountMax}
                    sortActive={sort.key === "amount"}
                    sortOrder={sort.order}
                    onSortAsc={() => setSort({ key: "amount", order: "asc" })}
                    onSortDesc={() => setSort({ key: "amount", order: "desc" })}
                    onClearSort={() => setSort({ key: null, order: "asc" })}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("common.status")}
                    sortable={false}
                    filterOptions={statusFilterOptions}
                    filterValue={browseQuery.status}
                    onFilterChange={(value) => navigate({ status: value })}
                    filterActive={Boolean(browseQuery.status)}
                  />
                </AppTableHead>
              ) : null}
              <AppTableHead onResizeStart={resize("counterparty")}>
                <FinanceDocumentTextTableHeader
                  title={t("financePayments.counterparty")}
                  filterValue={counterpartyFilter}
                  onFilterChange={setCounterpartyFilter}
                  sortActive={sort.key === "counterparty"}
                  sortOrder={sort.order}
                  onSortAsc={() => setSort({ key: "counterparty", order: "asc" })}
                  onSortDesc={() => setSort({ key: "counterparty", order: "desc" })}
                  onClearSort={() => setSort({ key: null, order: "asc" })}
                />
              </AppTableHead>
              {tableLayout.isColumnVisible("invoiceRef") ? (
                <AppTableHead onResizeStart={resize("invoiceRef")}>
                  <FinanceDocumentTextTableHeader
                    title={t("financePayments.invoiceRef")}
                    filterValue={invoiceRefFilter}
                    onFilterChange={setInvoiceRefFilter}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("reference") ? (
                <AppTableHead onResizeStart={resize("reference")}>
                  <FinanceDocumentTextTableHeader
                    title={t("financePayments.reference")}
                    filterValue={referenceFilter}
                    onFilterChange={setReferenceFilter}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={tableLayout.colSpan}>
                <div className="space-y-1">
                  <p>{t("financePayments.noItems")}</p>
                  <p className="text-xs">{t("financePayments.noItemsHint")}</p>
                </div>
              </AppTableEmptyRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id}>
                  {tableLayout.isColumnVisible("paymentDate") ? (
                    <AppTableCell className="text-xs text-muted-foreground">
                      {paymentDate(row) ? fmt.dateTime(paymentDate(row)!) : "—"}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("amount") ? (
                    <AppTableCell className="text-right font-mono text-xs">
                      {fmt.currency(Math.round((row.amount ?? 0) * 100), row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("status") ? (
                    <AppTableCell>
                      <Badge variant={paymentStatusBadgeVariant(row.status)}>
                        {statusLabels[row.status] ?? row.status}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  <AppTableCell className="text-muted-foreground">
                    {row.finance_invoices?.finance_customers?.name ?? "—"}
                  </AppTableCell>
                  {tableLayout.isColumnVisible("invoiceRef") ? (
                    <AppTableCell>
                      {row.finance_invoices ? (
                        <Link
                          href={Routes.finance.invoice(row.finance_invoices.id)}
                          className="ui-link font-mono text-xs"
                        >
                          {row.finance_invoices.invoice_number ??
                            row.finance_invoices.id.slice(0, 8)}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("reference") ? (
                    <AppTableCell className="text-xs text-muted-foreground">
                      {row.reference ?? "—"}
                    </AppTableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} / {payments.length}
      </p>
    </ListBrowsePageFrame>
  );
}

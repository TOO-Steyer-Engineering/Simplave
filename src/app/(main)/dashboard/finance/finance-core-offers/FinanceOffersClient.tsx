"use client";

import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PointerEvent as ReactPointerEvent } from "react";
import { FinanceOfferCreateDialog } from "@/components/finance/create/FinanceVertriebCreateDialogs";
import { FinanceDocumentBrowseListShell } from "@/components/finance/FinanceDocumentBrowseListShell";
import { FinanceDocumentScopePopover } from "@/components/finance/FinanceDocumentScopePopover";
import { FinanceCustomerNameLink } from "@/components/finance/FinanceCustomerNameLink";
import { FinanceDocumentListContextRow } from "@/components/finance/FinanceDocumentListContextRow";
import { OfferSplitDialog } from "@/components/finance/OfferOrderConfirmations";
import { OfferRejectConfirmDialog } from "@/components/finance/OfferRejectConfirmDialog";
import { loadOfferSplitAction } from "@/app/(main)/dashboard/finance/_actions/offer-order-split";
import {
  setOfferStatusAccepted,
  setOfferStatusRejected,
} from "@/app/(main)/dashboard/finance/finance-core-offers/[offerId]/actions";
import type { OfferSplitData } from "@/lib/finance/offer-order-split.server";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { appToast } from "@/lib/ui/app-toast";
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
import {
  financeDocumentListIntent,
  financeDocumentListLinkLabel,
  isOfferDraftStatus,
} from "@/lib/finance/finance-document-list-intent";
import { financeDocumentStatusBadgeVariant } from "@/lib/ui/status-badge-variants";
import type { CustomerFormInitial } from "@/components/finance/CustomerFormDialog";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";

export type OfferListRow = {
  id: string;
  offer_number: string;
  status: string;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  valid_until: string | null;
  revision: number;
  locked_at: string | null;
  created_at: string;
  customer_id: string | null;
  customer_name: string | null;
  subject: string | null;
};

type OfferColumnId =
  | "id"
  | "subject"
  | "customer"
  | "status"
  | "net"
  | "gross"
  | "validUntil"
  | "revision"
  | "created";

type Props = {
  offers: OfferListRow[];
  customerViewById: Record<string, CustomerFormInitial>;
  regionalSettings: EffectiveRegionalSettings;
  ok?: string;
  canWrite: boolean;
  canDeleteDrafts?: boolean;
  createOptions: FinanceDocumentCreateFormOptions;
  openCreate?: boolean;
};

export default function FinanceOffersClient({
  offers: offersProp,
  customerViewById,
  regionalSettings,
  ok,
  canWrite,
  canDeleteDrafts = false,
  createOptions,
  openCreate = false,
}: Props) {
  const { tenantId } = useQueryScope();
  const offers = useRscSeededQuery({
    queryKey: financeKeys.offers(tenantId),
    initialData: offersProp,
  });
  const t = useT();
  const listSearchQuery = useListSearchQuery();
  const fmt = regionalFormatters(regionalSettings);
  const [createOpen, setCreateOpen] = useState(openCreate);
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  /** Nach „Angenommen“: gleich die Auftragsbestätigung anlegen (Dialog mit allen offenen Positionen). */
  const [rejectTarget, setRejectTarget] = useState<OfferListRow | null>(null);
  const [acceptedOffer, setAcceptedOffer] = useState<{ row: OfferListRow; split: OfferSplitData } | null>(null);

  async function changeStatus(row: OfferListRow, next: "accepted" | "rejected") {
    setBusyId(row.id);
    try {
      if (next === "accepted") await setOfferStatusAccepted(row.id);
      else await setOfferStatusRejected(row.id);
    } catch {
      setBusyId(null);
      appToast.error(t("financeOffers.listStatus.failed"));
      return;
    }
    router.refresh();
    if (next === "rejected") {
      setBusyId(null);
      appToast.success(t("financeOffers.listStatus.rejected", { number: row.offer_number }));
      return;
    }
    appToast.success(t("financeOffers.listStatus.accepted", { number: row.offer_number }));
    const split = await loadOfferSplitAction(row.id);
    setBusyId(null);
    if (split && split.rows.some((r) => r.lineType === "item" && r.remaining > 0)) {
      setAcceptedOffer({ row, split });
    }
  }

  function statusActions(row: OfferListRow): ListTableRowAction[] | undefined {
    if (!canWrite || (row.status !== "sent" && row.status !== "negotiation")) return undefined;
    const busy = busyId === row.id;
    return [
      {
        id: "offer-accept",
        label: t("financeOffers.listStatus.accept"),
        separatorBefore: true,
        disabled: busy,
        onSelect: () => void changeStatus(row, "accepted"),
      },
      {
        id: "offer-reject",
        label: t("financeOffers.listStatus.reject"),
        variant: "destructive",
        disabled: busy,
        onSelect: () => setRejectTarget(row),
      },
    ];
  }

  const offerColumns = useMemo(
    () =>
      (
        [
          {
            id: "id" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.id,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.id,
            label: t("common.id"),
          },
          {
            id: "subject" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.subject,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.subject,
            label: t("finance.common.subject"),
          },
          {
            id: "customer" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.customer,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.customer,
            hideable: false,
          },
          {
            id: "status" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.status,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.status,
            label: t("common.status"),
            hideable: false,
          },
          {
            id: "net" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.net"),
          },
          {
            id: "gross" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.amount,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.amount,
            label: t("finance.gross"),
          },
          {
            id: "validUntil" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("finance.validUntil"),
          },
          {
            id: "revision" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.meta,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.meta,
            label: t("finance.revision"),
          },
          {
            id: "created" as OfferColumnId,
            defaultWidth: FINANCE_DOCUMENT_LIST_COL_WIDTHS.date,
            minWidth: FINANCE_DOCUMENT_LIST_COL_MIN_WIDTHS.date,
            label: t("common.created"),
          },
        ] as const
      ).map((col) => ({ ...col })),
    [t],
  );

  const tableLayout = useFinanceDocumentListLayout("easy-erp:finance-offers-v2", offerColumns);
  const resize = (id: OfferColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    tableLayout.startResize(id, e);

  const statusLabels: Record<string, string> = {
    request: t("financeOffers.status.request"),
    draft: t("financeOffers.status.draft"),
    sent: t("financeOffers.status.sent"),
    negotiation: t("financeOffers.status.negotiation"),
    accepted: t("financeOffers.status.accepted"),
    rejected: t("financeOffers.status.rejected"),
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
    offers,
    (o) => [o.offer_number, o.subject, o.customer_name, o.status],
    {
      getStatus: (o) => o.status,
      getCustomerName: (o) => o.customer_name,
      getDocumentNumber: (o) => o.offer_number,
      extraTextFields: [{ key: "subject", getValue: (o) => o.subject }],
      getNetMinor: (o) => o.total_net_minor,
      getGrossMinor: (o) => o.total_gross_minor,
      getDateValue: (o, field) => {
        if (field === "validUntil") return o.valid_until;
        if (field === "created") return o.created_at;
        return null;
      },
      dateFields: ["validUntil", "created"],
      getSortValue: (o, column) => {
        switch (column) {
          case "id":
            return o.offer_number;
          case "subject":
            return o.subject;
          case "customer":
            return o.customer_name;
          case "status":
            return o.status;
          case "net":
            return o.total_net_minor;
          case "gross":
            return o.total_gross_minor;
          case "validUntil":
            return o.valid_until;
          case "revision":
            return o.revision;
          case "created":
            return o.created_at;
          default:
            return null;
        }
      },
    },
    listSearchQuery,
  );

  const sortProps = (column: OfferColumnId) =>
    financeColumnSortProps(column, sort, order, setSort, clearSort);

  const okMessage = ok ? (ok === "created" ? t("common.created") : ok) : null;

  return (
    <FinancePartyListDialogHost customerViewById={customerViewById}>
      <FinanceDocumentListDialogHost regionalSettings={regionalSettings} canWrite={canWrite} canDeleteDrafts={canDeleteDrafts}>
      {canWrite ? (
        <FinanceOfferCreateDialog open={createOpen} onOpenChange={setCreateOpen} options={createOptions} />
      ) : null}
      <FinanceDocumentBrowseListShell
        title={t("financeOffers.title")}
        searchId="finance-offers-search"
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
                tableLayout.setColumnVisible(id as OfferColumnId, visible)
              }
            />
          </>
        }
        count={filtered.length}
        countLabel={t("finance.offers")}
      >
        <AppTable
          className={FINANCE_DOCUMENT_LIST_TABLE_CLASS}
          style={{ minWidth: tableLayout.tableMinWidth }}
        >
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(tableLayout.visibleColumnIds, (id) =>
              tableLayout.getWidth(id as OfferColumnId),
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
              {tableLayout.isColumnVisible("validUntil") ? (
                <AppTableHead onResizeStart={resize("validUntil")}>
                  <FinanceDocumentDateRangeTableHeader
                    title={t("finance.validUntil")}
                    fromValue={getDateFilter("validUntil").from}
                    toValue={getDateFilter("validUntil").to}
                    onFromChange={(v) => setDateFilterFrom("validUntil", v)}
                    onToChange={(v) => setDateFilterTo("validUntil", v)}
                    {...sortProps("validUntil")}
                  />
                </AppTableHead>
              ) : null}
              {tableLayout.isColumnVisible("revision") ? (
                <AppTableHead onResizeStart={resize("revision")}>
                  <span className="block truncate text-xs font-medium">{t("finance.revision")}</span>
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
                  kind="offer"
                  documentId={o.id}
                  status={o.status}
                  extraActions={statusActions(o)}
                >
                  {tableLayout.isColumnVisible("id") ? (
                    <AppTableCell className="overflow-visible whitespace-normal font-mono text-xs text-muted-foreground">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <FinanceDocumentNumberLink
                          kind="offer"
                          documentId={o.id}
                          status={o.status}
                          label={financeDocumentListLinkLabel({
                            intent: financeDocumentListIntent("offer", o.status),
                            documentNumber: o.offer_number,
                            draftLabel: t("financeOffers.status.draft"),
                          })}
                          title={
                            financeDocumentListIntent("offer", o.status) === "edit-draft"
                              ? t("financeOffers.continueDraft")
                              : o.offer_number
                          }
                          className={
                            financeDocumentListIntent("offer", o.status) === "edit-draft"
                              ? "ui-link block min-w-0 truncate text-left font-medium"
                              : undefined
                          }
                        />
                        {isOfferDraftStatus(o.status) ? (
                          <Badge variant="neutral" className="shrink-0">
                            {t("financeOffers.status.draft")}
                          </Badge>
                        ) : null}
                        {o.locked_at ? (
                          <span className="text-muted-foreground" title={t("finance.locked")}>
                            &#128274;
                          </span>
                        ) : null}
                      </div>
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
                      <Badge variant={financeDocumentStatusBadgeVariant(o.status)}>
                        {statusLabels[o.status] ?? o.status}
                      </Badge>
                    </AppTableCell>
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
                  {tableLayout.isColumnVisible("validUntil") ? (
                    <AppTableCell className="text-xs">
                      {o.valid_until ? fmt.date(o.valid_until) : "—"}
                    </AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("revision") ? (
                    <AppTableCell className="text-center text-xs">{o.revision}</AppTableCell>
                  ) : null}
                  {tableLayout.isColumnVisible("created") ? (
                    <AppTableCell className="text-xs text-muted-foreground">
                      {fmt.date(o.created_at)}
                    </AppTableCell>
                  ) : null}
                </FinanceDocumentListContextRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </FinanceDocumentBrowseListShell>
      <OfferRejectConfirmDialog
        open={!!rejectTarget}
        offerNumber={rejectTarget?.offer_number ?? ""}
        busy={!!rejectTarget && busyId === rejectTarget.id}
        onCancel={() => setRejectTarget(null)}
        onConfirm={() => {
          const row = rejectTarget;
          if (!row) return;
          void changeStatus(row, "rejected").finally(() => setRejectTarget(null));
        }}
      />
      {acceptedOffer ? (
        <OfferSplitDialog
          afterAccept
          offerId={acceptedOffer.row.id}
          offerNumber={acceptedOffer.row.offer_number}
          rows={acceptedOffer.split.rows}
          money={(minor) => fmt.currency(minor, acceptedOffer.row.currency_code)}
          onClose={() => setAcceptedOffer(null)}
        />
      ) : null}
    </FinanceDocumentListDialogHost>
    </FinancePartyListDialogHost>
  );
}

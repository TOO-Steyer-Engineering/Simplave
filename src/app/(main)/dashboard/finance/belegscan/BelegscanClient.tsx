"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { Camera, Eye, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import {
  LIST_BROWSE_SHELL_HEADER_PRIMARY_BUTTON_CLASS,
  LIST_BROWSE_SHELL_HEADER_SELECT_FIT_CLASS,
} from "@/components/ui/list-browse-toolbar";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { NativeSelect } from "@/components/ui/native-select";
import { useT } from "@/i18n/useT";
import {
  BELEGSCAN_DEFAULT_QUERY,
  belegscanQueryActive,
  filterBelegscanRows,
  receiptScanAmountMinor,
  receiptScanCurrency,
  receiptScanDocumentDate,
  receiptScanVendorLabel,
  sortBelegscanRows,
} from "@/lib/finance/belegscan-client-query";
import { RECEIPT_SCAN_STATUS_VALUES } from "@/lib/finance/belegscan-ui-patterns";
import type { ReceiptScanListItem } from "@/lib/finance/receipt-scan/scan-list.server";
import {
  useBelegscanBrowseLayout,
  type BelegscanColumnId,
} from "@/lib/finance/use-belegscan-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CLASS,
  LIST_TABLE_CELL_MUTED_CLASS,
  listTableNameCellCol,
  listTableTruncateCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import type { BelegscanPageData } from "./load-belegscan-page";
import { ReceiptScanUploadDialog } from "./ReceiptScanUploadDialog";

const RS = "finance.receiptScan";

const STATUS_BADGE: Record<
  string,
  { variant: "default" | "secondary" | "success" | "destructive" | "outline" | "neutral"; className?: string }
> = {
  extracting: {
    variant: "outline",
    className:
      "ui-status ui-status--warn",
  },
  needs_review: {
    variant: "outline",
    className:
      "border-[var(--theme-brand-callout-border)] bg-[var(--theme-brand-callout-bg)] text-[var(--theme-ink)] dark:border-[var(--theme-brand-primary)]/40 dark:bg-[var(--theme-brand-primary)]/15 dark:text-[var(--theme-ink)]",
  },
  ready: { variant: "success" },
  confirmed: { variant: "neutral" },
  failed: { variant: "destructive" },
  uploaded: { variant: "secondary" },
};

type Props = {
  data: BelegscanPageData;
};

export function BelegscanClient({ data }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(BELEGSCAN_DEFAULT_QUERY);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reviewScan, setReviewScan] = useState<ReceiptScanListItem | null>(null);

  const layout = useBelegscanBrowseLayout(t);
  const resize = (id: BelegscanColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const statusLabels = useMemo(
    () =>
      Object.fromEntries(
        RECEIPT_SCAN_STATUS_VALUES.map((status) => [status, t(`${RS}.status.${status}`)]),
      ),
    [t],
  );

  const filtered = useMemo(() => {
    const rows = filterBelegscanRows(data.scans, {
      query,
      status: browseQuery.status,
      statusLabels,
      scope: data.scope,
      currentUserId: data.currentUserId,
    });
    return sortBelegscanRows(rows, browseQuery.sort, browseQuery.order);
  }, [data.scans, data.scope, data.currentUserId, query, browseQuery, statusLabels]);

  const tableFiltersActive = belegscanQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(BELEGSCAN_DEFAULT_QUERY);
  }

  function setScope(next: "mine" | "all") {
    const params = new URLSearchParams();
    if (next === "all") params.set("scope", "all");
    const qs = params.toString();
    router.push(qs ? `${Routes.finance.receiptScan}?${qs}` : Routes.finance.receiptScan);
  }

  function openReview(scan: ReceiptScanListItem) {
    setReviewScan(scan);
    setUploadOpen(true);
  }

  function closeUpload(open: boolean) {
    setUploadOpen(open);
    if (!open) setReviewScan(null);
  }

  function clearSort() {
    setBrowseQuery((prev) => ({
      ...prev,
      sort: BELEGSCAN_DEFAULT_QUERY.sort,
      order: BELEGSCAN_DEFAULT_QUERY.order,
    }));
  }

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...RECEIPT_SCAN_STATUS_VALUES.map((status) => ({
      value: status,
      label: statusLabels[status],
    })),
  ];

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t(`${RS}.title`)}
        searchId="belegscan-search"
        searchValue={query}
        onSearchChange={() => {}}
        searchPlaceholder={t("common.search")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        grow={false}
        trailing={
          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            <Button
              type="button"
              variant="default"
              size="sm"
              className={LIST_BROWSE_SHELL_HEADER_PRIMARY_BUTTON_CLASS}
              disabled={!data.aiEnabled}
              onClick={() => {
                setReviewScan(null);
                setUploadOpen(true);
              }}
            >
              <Camera aria-hidden />
              {t(`${RS}.uploadButton`)}
            </Button>
            {data.canSeeAll ? (
              <NativeSelect
                size="sm"
                className={LIST_BROWSE_SHELL_HEADER_SELECT_FIT_CLASS}
                value={data.scope}
                onChange={(e) => setScope(e.target.value as "mine" | "all")}
                aria-label={t(`${RS}.scopeLabel`)}
              >
                <option value="mine">{t(`${RS}.scopeMine`)}</option>
                <option value="all">{t(`${RS}.scopeAll`)}</option>
              </NativeSelect>
            ) : null}
          </div>
        }
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as BelegscanColumnId, visible)
            }
          />
        }
      />

      {!data.aiEnabled && (
        <p className="shrink-0 rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t(`${RS}.aiDisabledHint`)}
        </p>
      )}

      <ReceiptScanUploadDialog
        open={uploadOpen}
        onOpenChange={closeUpload}
        aiEnabled={data.aiEnabled}
        initialScan={reviewScan}
        onCompleted={() => router.refresh()}
      />

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as BelegscanColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("preview") ? (
                <AppTableHead onResizeStart={resize("preview")}>
                  <AppTableColumnHeader title="" sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("vendor") ? (
                <AppTableHead onResizeStart={resize("vendor")}>
                  <AppTableColumnHeader
                    title={t(`${RS}.fields.vendor`)}
                    sortActive={browseQuery.sort === "vendor"}
                    sortOrder={browseQuery.order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => setBrowseQuery((prev) => ({ ...prev, sort: "vendor", order: "asc" }))}
                    onSortDesc={() => setBrowseQuery((prev) => ({ ...prev, sort: "vendor", order: "desc" }))}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("date") ? (
                <AppTableHead onResizeStart={resize("date")}>
                  <AppTableColumnHeader
                    title={t(`${RS}.fields.date`)}
                    sortActive={browseQuery.sort === "date"}
                    sortOrder={browseQuery.order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => setBrowseQuery((prev) => ({ ...prev, sort: "date", order: "asc" }))}
                    onSortDesc={() => setBrowseQuery((prev) => ({ ...prev, sort: "date", order: "desc" }))}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("amount") ? (
                <AppTableHead onResizeStart={resize("amount")}>
                  <AppTableColumnHeader
                    title={t(`${RS}.fields.amount`)}
                    sortActive={browseQuery.sort === "amount"}
                    sortOrder={browseQuery.order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => setBrowseQuery((prev) => ({ ...prev, sort: "amount", order: "asc" }))}
                    onSortDesc={() => setBrowseQuery((prev) => ({ ...prev, sort: "amount", order: "desc" }))}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("common.status")}
                    sortable={false}
                    filterValue={browseQuery.status}
                    filterActive={Boolean(browseQuery.status)}
                    filterOptions={statusFilterOptions}
                    onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, status: value }))}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("actions") ? (
                <AppTableHead onResizeStart={resize("actions")}>
                  <AppTableColumnHeader title="" sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t(`${RS}.empty`)}</AppTableEmptyRow>
            ) : (
              filtered.map((scan) => {
                const badge = STATUS_BADGE[scan.status] ?? STATUS_BADGE.uploaded;
                const amountMinor = receiptScanAmountMinor(scan);
                const canReview = ["needs_review", "ready", "failed", "extracting", "uploaded"].includes(
                  scan.status,
                );

                const rowActions: ListTableRowAction[] = [
                  ...(canReview
                    ? [
                        {
                          id: "open-review",
                          label: receiptScanVendorLabel(scan),
                          onSelect: () => openReview(scan),
                        },
                        {
                          id: "review",
                          label: t(`${RS}.reviewTitle`),
                          icon: <Eye className="size-4" aria-hidden />,
                          onSelect: () => openReview(scan),
                          separatorBefore: true,
                        },
                      ]
                    : []),
                  ...(scan.status === "confirmed" && scan.expenseReceiptId
                    ? [
                        {
                          id: "open-receipt",
                          label: t(`${RS}.openReceipt`),
                          icon: <FileText className="size-4" aria-hidden />,
                          onSelect: () => {
                            window.location.href = `${Routes.finance.expenseReceipts}/${scan.expenseReceiptId}`;
                          },
                        },
                      ]
                    : []),
                ];

                return (
                  <AppTableContextRow key={scan.id} contextMenuActions={rowActions}>
                    {layout.isColumnVisible("preview") ? (
                      <AppTableCell className="w-14 p-2">
                        <div className="flex size-10 items-center justify-center overflow-hidden rounded-[5px] border border-border/60 bg-muted/40">
                          {scan.previewUrl && scan.mimeType?.startsWith("image/") ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={scan.previewUrl} alt="" className="size-full object-cover" />
                          ) : (
                            <FileText className="size-4 text-muted-foreground" />
                          )}
                        </div>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("vendor") ? (
                      <AppTableCell className={listTableNameCellCol()}>
                        <button
                          type="button"
                          className="w-full truncate text-left font-medium text-[var(--shell-text-primary)] hover:underline"
                          onClick={() => canReview && openReview(scan)}
                        >
                          {receiptScanVendorLabel(scan)}
                        </button>
                        <p className={cn(LIST_TABLE_CELL_MUTED_CLASS, "truncate text-xs")}>
                          {fmt.dateTime(scan.createdAt)}
                        </p>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("date") ? (
                      <AppTableCell className={listTableTruncateCellCol()}>
                        {receiptScanDocumentDate(scan)
                          ? fmt.date(receiptScanDocumentDate(scan)!)
                          : "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("amount") ? (
                      <AppTableCell className="text-right font-mono text-sm tabular-nums">
                        {amountMinor !== null
                          ? fmt.currency(amountMinor, receiptScanCurrency(scan))
                          : "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("status") ? (
                      <AppTableCell>
                        <Badge variant={badge.variant} className={badge.className}>
                          {scan.status === "extracting" && (
                            <Spinner
                              data-icon="inline-start"
                              className="size-3"
                              aria-label={t("common.loading")}
                            />
                          )}
                          {statusLabels[scan.status] ?? scan.status}
                        </Badge>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("actions") ? (
                      <AppTableCell className="text-right">
                        {scan.status === "confirmed" && scan.expenseReceiptId ? (
                          <Link
                            href={`${Routes.finance.expenseReceipts}/${scan.expenseReceiptId}`}
                            className="inline-flex size-7 items-center justify-center rounded-[5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            aria-label={t(`${RS}.openReceipt`)}
                          >
                            <FileText className="size-4" />
                          </Link>
                        ) : canReview ? (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => openReview(scan)}
                          >
                            <Eye className="size-4" />
                            <span className="sr-only">{t(`${RS}.reviewTitle`)}</span>
                          </Button>
                        ) : null}
                      </AppTableCell>
                    ) : null}
                  </AppTableContextRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className="shrink-0 text-xs text-muted-foreground">
        {filtered.length} / {data.scans.length}
      </p>
    </ListBrowsePageFrame>
  );
}

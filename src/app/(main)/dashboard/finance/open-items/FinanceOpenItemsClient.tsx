"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { AlertTriangle, CircleHelp } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { OpenItemsScopePopover } from "@/components/finance/OpenItemsScopePopover";
import { ReceivablesSavedViewsBar } from "@/app/(main)/dashboard/finance/_components/ReceivablesSavedViewsBar";
import {
  AppTable,
  AppTableCell,
  AppTableContextRow,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import type { ListTableRowAction } from "@/lib/ui/list-table-row-actions";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { OpenItemsPageData } from "./_lib/open-items-loader";
import {
  buildOpenItemsHref,
  openItemsFiltersActive,
  type OpenItemsPageQuery,
} from "@/lib/finance/open-items-query";
import type {
  AgingBucket,
  LegacyDunningBridgeClaim,
  OpenItemRow,
  OpenItemsSortMode,
  PriorityBand,
  ReceivablesStatus,
} from "@/lib/finance/open-items-service";
import {
  OI_BROWSE_AMOUNT_CELL_CLASS,
  OI_BROWSE_AMOUNT_VALUE_CLASS,
  OI_BROWSE_TABLE_CLASS,
  type OpenItemsBrowseColumnId,
} from "@/lib/finance/open-items-ui-patterns";
import { priorityBandForRow } from "@/lib/finance/receivables-priority";
import {
  useOpenItemsBrowseLayout,
} from "@/lib/finance/use-open-items-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes, financeDunningNewHandover } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_PRIMARY_LINK_CLASS,
  listTableNameCellCol,
  listTableTruncateCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import { buildOpenItemsExportHref } from "./_lib/open-items-client-query";
import { financeKeys } from "@/lib/query/domain-keys";
import { useQueryScope } from "@/lib/query/query-scope";
import { useRscSeededQuery } from "@/lib/query/use-rsc-seeded-query";
import { useListSearchQuery } from "@/lib/search/use-list-search-query";

type Props = {
  data: OpenItemsPageData;
  financePlusEnabled: boolean;
  statusLabels: Record<ReceivablesStatus, string>;
  priorityLabels: Record<PriorityBand, string>;
  agingLabels: Record<AgingBucket, string>;
};

function legacyDunningClaimLabel(claim: LegacyDunningBridgeClaim, t: (k: string) => string): string {
  switch (claim.kind) {
    case "unmapped":
      return t("financeOpenItems.legacyDunningClaimUnmapped");
    case "mapped_no_notice":
      return t("financeOpenItems.legacyDunningClaimMappedNoNotice");
    case "draft":
      return t("financeOpenItems.legacyDunningClaimDraft");
    case "sent":
      return t("financeOpenItems.legacyDunningClaimSent");
    case "only_closed":
      return claim.lastStatus === "paid"
        ? t("financeOpenItems.legacyDunningClaimClosedPaid")
        : t("financeOpenItems.legacyDunningClaimClosedVoid");
    default:
      return "—";
  }
}

function StatusHintButton({
  title,
  body,
  tone,
}: {
  title: string;
  body: string;
  tone: "amber" | "rose";
}) {
  return (
    <BrowseHoverHint
      title={title}
      body={body}
      render={
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className={cn(
            LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS,
            tone === "rose" && "border-[var(--status-bad-border)] text-[var(--status-bad-fg)]",
            tone === "amber" && "border-[var(--status-warn-border)] text-[var(--status-warn-fg)]",
          )}
          aria-label={title}
        />
      }
    >
      <AlertTriangle className="size-3.5" aria-hidden />
    </BrowseHoverHint>
  );
}

function sortModeLabel(sortMode: OpenItemsSortMode, t: (k: string) => string): string {
  if (sortMode === "oldest_due") return t("financeOpenItems.sortOldestDue");
  if (sortMode === "largest_open") return t("financeOpenItems.sortLargestOpen");
  return t("financeOpenItems.sortPriority");
}

export function FinanceOpenItemsClient({
  data: dataProp,
  financePlusEnabled,
  statusLabels,
  priorityLabels,
  agingLabels,
}: Props) {
  const { tenantId } = useQueryScope();
  const openItemsParams: Record<string, string> = {
    ...(dataProp.query.q ? { q: dataProp.query.q } : {}),
    ...(dataProp.query.customer ? { customer: dataProp.query.customer } : {}),
    ...(dataProp.query.aging ? { aging: dataProp.query.aging } : {}),
    ...(dataProp.query.status ? { status: dataProp.query.status } : {}),
    ...(dataProp.query.minAmount ? { minAmount: dataProp.query.minAmount } : {}),
    ...(dataProp.query.priority ? { priority: dataProp.query.priority } : {}),
    ...(dataProp.query.asOf ? { asOf: dataProp.query.asOf } : {}),
    ...(dataProp.query.dueSlice ? { dueSlice: dataProp.query.dueSlice } : {}),
    ...(dataProp.query.sort ? { sort: dataProp.query.sort } : {}),
    ...(dataProp.query.overdue ? { overdue: "1" } : {}),
    ...(dataProp.query.dunning ? { dunning: "1" } : {}),
    ...(dataProp.query.legacyDunning ? { legacyDunning: "1" } : {}),
  };
  const items = useRscSeededQuery({
    queryKey: financeKeys.openItems(tenantId, openItemsParams),
    initialData: dataProp.items,
  });
  const data = { ...dataProp, items };
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const layout = useOpenItemsBrowseLayout(t);
  const resize = (id: OpenItemsBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const { query, sortMode, resultTotals } = data;

  const searchDraft = useListSearchQuery();
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [exporting, setExporting] = useState(false);

  const visibleIds = useMemo(() => items.map((i) => i.id), [items]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someVisibleSelected = visibleIds.some((id) => selected.has(id));
  const headerCheckboxRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = headerCheckboxRef.current;
    if (!el) return;
    el.indeterminate = someVisibleSelected && !allVisibleSelected;
  }, [someVisibleSelected, allVisibleSelected]);

  useEffect(() => {
    setSelected((prev) => {
      const next = new Set([...prev].filter((id) => visibleIds.includes(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [visibleIds]);

  const toggleAllVisible = useCallback(() => {
    if (allVisibleSelected) {
      setSelected((prev) => {
        const next = new Set(prev);
        for (const id of visibleIds) next.delete(id);
        return next;
      });
    } else {
      setSelected((prev) => {
        const next = new Set(prev);
        for (const id of visibleIds) next.add(id);
        return next;
      });
    }
  }, [allVisibleSelected, visibleIds]);

  const toggleOne = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clearSelection = useCallback(() => setSelected(new Set()), []);

  const exportSelection = useCallback(async () => {
    if (selected.size === 0) return;
    if (!window.confirm(t("financeOpenItems.bulkExportConfirm", { count: String(selected.size) }))) return;
    setExporting(true);
    try {
      const res = await fetch(`${Routes.finance.openItems}/bulk-export`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ invoice_ids: [...selected] }),
      });
      if (!res.ok) {
        let msg = t("financeOpenItems.bulkExportErrorHttp");
        try {
          const j = (await res.json()) as { error?: string };
          if (j.error) msg = j.error;
        } catch {
          /* ignore */
        }
        window.alert(msg);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "open_items_selection_export.csv";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  }, [selected, t]);

  const tableFiltersActive = openItemsFiltersActive(query);
  const browseFiltersActive = tableFiltersActive || layout.isLayoutCustomized;

  const csvExportHref = useMemo(() => buildOpenItemsExportHref(query), [query]);

  function navigate(next: Partial<OpenItemsPageQuery>) {
    router.push(buildOpenItemsHref({ ...query, ...next }));
  }

  function resetBrowseFilters() {
    layout.resetLayout();
    clearSelection();
    router.push(Routes.finance.openItems);
  }

  const hasMixedCurrency = resultTotals.mixedCurrency;
  const dunningEligibleCount = items.filter((r) => r.is_dunning_eligible).length;

  const pageHintBody = financePlusEnabled
    ? `${t("financeOpenItems.pageHint")} ${t("financeReceivablesSavedViews.hint")}`
    : t("financeOpenItems.pageHint");

  const statusHintActions = (
    <>
      {hasMixedCurrency ? (
        <StatusHintButton
          tone="amber"
          title={t("finance.openItems.mixedCurrencyHintTitle")}
          body={t("financeOpenItems.resultSummaryMixed")}
        />
      ) : null}
      {dunningEligibleCount > 0 ? (
        <StatusHintButton
          tone="amber"
          title={t("financeOpenItems.collectionsFocus")}
          body={t("financeOpenItems.collectionsFocusSubtitle")}
        />
      ) : null}
      <BrowseHoverHint
        title={t("financeOpenItems.title")}
        body={pageHintBody}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={t("financeOpenItems.title")}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </BrowseHoverHint>
      {financePlusEnabled ? (
        <ReceivablesSavedViewsBar
          placement="header"
          surface="open_items"
          basePath={Routes.finance.openItems}
          initialViews={[...data.savedViews]}
          currentOpenFilters={data.currentOpenFilters}
        />
      ) : null}
    </>
  );

  function statusBadgeVariant(status: ReceivablesStatus): "default" | "secondary" | "destructive" {
    if (status === "overdue") return "destructive";
    if (status === "partial") return "default";
    return "secondary";
  }

  function priorityBadgeVariant(pb: PriorityBand): "default" | "secondary" | "destructive" {
    if (pb === "high") return "destructive";
    if (pb === "medium") return "default";
    return "secondary";
  }

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    { value: "open", label: statusLabels.open },
    { value: "partial", label: statusLabels.partial },
    { value: "overdue", label: statusLabels.overdue },
  ];

  const agingFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...(Object.keys(agingLabels) as AgingBucket[]).map((bucket) => ({
      value: bucket,
      label: agingLabels[bucket],
    })),
  ];

  const priorityFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    { value: "high", label: priorityLabels.high },
    { value: "medium", label: priorityLabels.medium },
    { value: "low", label: priorityLabels.low },
  ];

  function renderActionCell(row: OpenItemRow) {
    if (row.is_dunning_eligible) {
      return (
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link
            href={financeDunningNewHandover(
              "open_items",
              row.legacy_dunning_bridge?.finance_invoice_id
                ? { prefillFinanceInvoiceId: row.legacy_dunning_bridge.finance_invoice_id }
                : undefined,
            )}
            className={LIST_TABLE_PRIMARY_LINK_CLASS}
          >
            {t("financeOpenItems.actionHandoverLegacy")}
          </Link>
          <span className="truncate text-[10px] text-muted-foreground">
            {t("financeOpenItems.actionHandoverHint")}
          </span>
        </div>
      );
    }
    return (
      <Link href={Routes.finance.invoice(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
        {t("financeOpenItems.actionObserve")}
      </Link>
    );
  }

  const emptyMessage = items.length === 0 ? t("financeOpenItems.noItems") : null;

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financeOpenItems.title")}
        searchId="finance-open-items-search"
        searchValue={searchDraft}
        onSearchChange={() => {}}
        searchPlaceholder={t("financeOpenItems.filterSearchPlaceholder")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">{statusHintActions}</div>
        }
        toolbarEnd={
          <>
            <OpenItemsScopePopover
              query={query}
              filtersActive={tableFiltersActive}
              onNavigate={navigate}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as OpenItemsBrowseColumnId, visible)
              }
            />
            <FinanceListCsvExportActions
              csvHref={csvExportHref}
              excelHref={csvExportHref}
              csvLabel={t("financeOpenItems.exportCsv")}
              excelLabel={t("dashboard.personnel.hrCore.employees.import.csvExportExcelDe")}
              intro={t("financeOpenItems.exportCsvHint")}
            />
          </>
        }
      />

      <ListBrowseTableSlot>
        {selected.size > 0 ? (
          <div className="mb-2 flex flex-wrap items-center gap-2 rounded-[5px] border border-border/60 bg-muted/40 px-3 py-2 text-sm">
            <span>{t("financeOpenItems.bulkSelectedCount", { count: String(selected.size) })}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7"
              disabled={exporting}
              onClick={() => void exportSelection()}
            >
              {exporting ? t("financeOpenItems.bulkExporting") : t("financeOpenItems.bulkExportSelection")}
            </Button>
            <Button type="button" variant="ghost" size="sm" className="h-7" onClick={clearSelection}>
              {t("financeOpenItems.bulkClearSelection")}
            </Button>
            <span className="text-[10px] text-muted-foreground">{t("financeOpenItems.bulkToolbarHint")}</span>
          </div>
        ) : null}

        <AppTable className={OI_BROWSE_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(
              layout.visibleColumnIds as OpenItemsBrowseColumnId[],
              (id) => layout.getWidth(id as OpenItemsBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("select") ? (
                <AppTableHead className="overflow-visible" onResizeStart={resize("select")}>
                  <label className="flex cursor-pointer items-center justify-center" title={t("financeOpenItems.bulkSelectVisible")}>
                    <input
                      ref={headerCheckboxRef}
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleAllVisible}
                      className="size-4 rounded border-input"
                    />
                  </label>
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("document") ? (
                <AppTableHead onResizeStart={resize("document")}>
                  <AppTableColumnHeader title={t("financeOpenItems.document")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("counterparty") ? (
                <AppTableHead onResizeStart={resize("counterparty")}>
                  <AppTableColumnHeader title={t("financeOpenItems.counterparty")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("dueDate") ? (
                <AppTableHead onResizeStart={resize("dueDate")}>
                  <AppTableColumnHeader
                    title={t("financeOpenItems.dueDate")}
                    sortActive={sortMode === "oldest_due"}
                    sortOrder="asc"
                    onSortAsc={() => navigate({ sort: "oldest_due" })}
                    onSortDesc={() => navigate({ sort: "oldest_due" })}
                    onClearSort={() => navigate({ sort: undefined })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("financeOpenItems.status")}
                    sortable={false}
                    filterValue={query.status ?? ""}
                    filterActive={Boolean(query.status)}
                    filterOptions={statusFilterOptions}
                    onFilterChange={(value) =>
                      navigate({ status: (value || undefined) as ReceivablesStatus | undefined })
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("aging") ? (
                <AppTableHead onResizeStart={resize("aging")}>
                  <AppTableColumnHeader
                    title={t("financeOpenItems.aging")}
                    sortable={false}
                    filterValue={query.aging ?? ""}
                    filterActive={Boolean(query.aging)}
                    filterOptions={agingFilterOptions}
                    onFilterChange={(value) =>
                      navigate({ aging: (value || undefined) as AgingBucket | undefined })
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("priority") ? (
                <AppTableHead onResizeStart={resize("priority")}>
                  <AppTableColumnHeader
                    title={t("financeOpenItems.priorityColumn")}
                    sortable={false}
                    filterValue={query.priority ?? ""}
                    filterActive={Boolean(query.priority)}
                    filterOptions={priorityFilterOptions}
                    onFilterChange={(value) =>
                      navigate({ priority: (value || undefined) as PriorityBand | undefined })
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("legacyDunning") ? (
                <AppTableHead onResizeStart={resize("legacyDunning")}>
                  <AppTableColumnHeader title={t("financeOpenItems.legacyDunningColumn")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("openAmount") ? (
                <AppTableHead onResizeStart={resize("openAmount")}>
                  <AppTableColumnHeader
                    title={t("financeOpenItems.openAmount")}
                    sortActive={sortMode === "largest_open"}
                    sortOrder="desc"
                    onSortAsc={() => navigate({ sort: "largest_open" })}
                    onSortDesc={() => navigate({ sort: "largest_open" })}
                    onClearSort={() => navigate({ sort: undefined })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("action") ? (
                <AppTableHead onResizeStart={resize("action")}>
                  <AppTableColumnHeader title={t("financeOpenItems.action")} sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {items.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
            ) : (
              items.map((row) => (
                <AppTableContextRow
                  key={row.id}
                  contextMenuActions={openItemContextActions(row, t, (href) => router.push(href))}
                >
                  {layout.isColumnVisible("select") ? (
                    <AppTableCell className="overflow-visible text-center">
                      <label className="flex cursor-pointer items-center justify-center">
                        <Checkbox
                          checked={selected.has(row.id)}
                          onCheckedChange={() => toggleOne(row.id)}
                        />
                      </label>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("document") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <Link href={Routes.finance.invoice(row.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.invoice_number ?? row.id.slice(0, 8)}
                      </Link>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("counterparty") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>
                      {row.customer_name ?? "—"}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("dueDate") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>
                      <span className={row.is_overdue ? "font-medium text-[var(--status-bad-fg)]" : ""}>
                        {row.due_date ? fmt.date(row.due_date) : "—"}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("status") ? (
                    <AppTableCell className="py-2 whitespace-normal">
                      <Badge
                        variant={statusBadgeVariant(row.receivables_status)}
                        className="text-[0.65rem]"
                      >
                        {statusLabels[row.receivables_status]}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("aging") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>
                      {agingLabels[row.aging_bucket]}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("priority") ? (
                    <AppTableCell className="py-2 whitespace-normal">
                      {(() => {
                        const pb = priorityBandForRow(row);
                        return (
                          <Badge variant={priorityBadgeVariant(pb)} className="text-[0.65rem]">
                            {priorityLabels[pb]}
                          </Badge>
                        );
                      })()}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("legacyDunning") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>
                      {row.legacy_dunning_bridge
                        ? legacyDunningClaimLabel(row.legacy_dunning_bridge.claim, t)
                        : "—"}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("openAmount") ? (
                    <AppTableCell className={OI_BROWSE_AMOUNT_CELL_CLASS}>
                      <span className={OI_BROWSE_AMOUNT_VALUE_CLASS}>
                        {fmt.currency(row.open_amount_cents, row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("action") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>{renderActionCell(row)}</AppTableCell>
                  ) : null}
                </AppTableContextRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      {items.length > 0 ? (
        <p className="shrink-0 text-xs text-muted-foreground">
          {t("finance.openItems.tableCountLabel", { count: String(resultTotals.count) })}
          {resultTotals.mixedCurrency ? (
            <> · {t("financeOpenItems.resultSummaryMixed")}</>
          ) : resultTotals.sumOpenCents != null && resultTotals.currencyCode ? (
            <>
              {" "}
              · {t("financeOpenItems.resultSummaryOpenTotal")}{" "}
              {fmt.currency(resultTotals.sumOpenCents, resultTotals.currencyCode)}
            </>
          ) : null}
          {" "}
          · {t("financeOpenItems.resultSummarySortNote", { mode: sortModeLabel(sortMode, t) })}
        </p>
      ) : null}
    </ListBrowsePageFrame>
  );
}

function openItemContextActions(
  row: OpenItemRow,
  t: (key: string) => string,
  navigate: (href: string) => void,
): ListTableRowAction[] {
  const actions: ListTableRowAction[] = [
    {
      id: "open-page",
      label: t("financeOpenItems.actionObserve"),
      onSelect: () => navigate(Routes.finance.invoice(row.id)),
    },
  ];
  if (!row.is_dunning_eligible) return actions;
  actions.push({
    id: "handover",
    label: t("financeOpenItems.actionHandoverLegacy"),
    separatorBefore: true,
    onSelect: () =>
      navigate(
        financeDunningNewHandover(
          "open_items",
          row.legacy_dunning_bridge?.finance_invoice_id
            ? { prefillFinanceInvoiceId: row.legacy_dunning_bridge.finance_invoice_id }
            : undefined,
        ),
      ),
  });
  return actions;
}

"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AlertTriangle, CircleHelp } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import {
  AppTableColumnHeader,
  type TableSortOrder,
} from "@/components/ui/app-table-column-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import type { ReceivablesReportingPageData } from "@/lib/finance/receivables-reporting-types";
import {
  buildReceivablesReportingTableRows,
  dunningHandoverHrefForRow,
  dunningOpenItemsHrefForRow,
  type ReceivablesReportingAmount,
  type ReceivablesReportingSectionKey,
} from "@/lib/finance/receivables-reporting-table-rows";
import {
  RR_BROWSE_AMOUNT_CELL_CLASS,
  RR_BROWSE_AMOUNT_VALUE_CLASS,
  RR_BROWSE_COUNT_CELL_CLASS,
  RR_BROWSE_COUNT_VALUE_CLASS,
  RR_BROWSE_SECTION_CELL_CLASS,
  RR_BROWSE_SECTION_VALUE_CLASS,
  RR_BROWSE_TABLE_CLASS,
  RR_BROWSE_TABLE_ROW_CLASS,
  RR_BROWSE_WARNING_AMOUNT_CLASS,
  RR_EMPTY_AMOUNT_LABEL,
} from "@/lib/finance/receivables-reporting-ui-patterns";
import {
  useReceivablesReportingBrowseLayout,
  type ReceivablesReportingBrowseColumnId,
} from "@/lib/finance/use-receivables-reporting-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_PRIMARY_LINK_CLASS,
  listTableNameCellCol,
  listTableTruncateCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import { ReceivablesVisualCharts } from "./ReceivablesVisualCharts";
import {
  buildReceivablesReportingExportHref,
  receivablesReportingFiltersActive,
  resolveReceivablesReportingDisplayRows,
  type ReceivablesReportingSortColumn,
} from "./_lib/receivables-reporting-client-query";

type Props = {
  data: ReceivablesReportingPageData;
  displayCurrencyCode: string;
  financePlusEnabled: boolean;
  statusLabels: Record<string, string>;
  agingLabels: Record<string, string>;
};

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

export function FinanceReceivablesReportingClient({
  data,
  displayCurrencyCode,
  financePlusEnabled,
  statusLabels,
  agingLabels,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const searchQuery = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [sortCol, setSortCol] = useState<ReceivablesReportingSortColumn>("section");
  const [sortOrder, setSortOrder] = useState<TableSortOrder>("asc");
  const [sectionFilter, setSectionFilter] = useState<ReceivablesReportingSectionKey | "">("");

  const layout = useReceivablesReportingBrowseLayout(t);
  const resize = (id: ReceivablesReportingBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const tableLabels = useMemo(
    () => ({
      sectionSummary: t("finance.receivablesReporting.sectionSummary"),
      sectionTriage: t("finance.receivablesReporting.sectionTriage"),
      sectionDunning: t("finance.receivablesReporting.sectionDunning"),
      sectionAging: t("financeReceivablesReporting.agingTitle"),
      sectionStatus: t("financeReceivablesReporting.statusTitle"),
      sectionDrilldown: t("financeReceivablesReporting.drilldownsTitle"),
      totalOpenCount: t("financeReceivablesReporting.totalOpenCount"),
      overdueCount: t("financeReceivablesReporting.overdueCount"),
      priorityHigh: t("financeOpenItems.priorityHigh"),
      priorityMedium: t("financeOpenItems.priorityMedium"),
      priorityLow: t("financeOpenItems.priorityLow"),
      dunningEligibleSummary: t("financeReceivablesReporting.dunningFocusTitle"),
      dunningRowOpenItems: t("financeReceivablesReporting.dunningRowOpenItems"),
      dunningHandoverAction: t("financeOpenItems.actionHandoverLegacy"),
      agingBucketLabel: (bucket: keyof typeof agingLabels) => agingLabels[bucket],
      statusOpen: statusLabels.open,
      statusPartial: statusLabels.partial,
      statusOverdue: statusLabels.overdue,
      collectionsWorklist: t("financeReceivablesReporting.collectionsWorklist"),
      dunningQueueTitle: t("financeReceivablesReporting.dunningQueueTitle"),
      overdueOnly: t("financeReceivablesReporting.overdueOnly"),
      dunningHandover: t("financeReceivablesReporting.dunningHandover"),
      invoicesList: t("financeReceivablesReporting.invoicesList"),
      daysOverdueSuffix: t("financeOpenItems.daysOverdue"),
    }),
    [agingLabels, statusLabels, t],
  );

  const allRows = useMemo(
    () => buildReceivablesReportingTableRows(data, tableLabels, displayCurrencyCode),
    [data, tableLabels, displayCurrencyCode],
  );

  const tableView = useMemo(
    () => ({
      searchQuery,
      sectionFilter,
      sortCol,
      sortOrder,
      visibleColumns: layout.visibleColumnIds,
    }),
    [searchQuery, sectionFilter, sortCol, sortOrder, layout.visibleColumnIds],
  );

  const displayRows = useMemo(
    () => resolveReceivablesReportingDisplayRows(allRows, tableView),
    [allRows, tableView],
  );

  const csvExportHref = useMemo(
    () => buildReceivablesReportingExportHref(tableView),
    [tableView],
  );

  const tableFiltersActive = receivablesReportingFiltersActive({
    sectionKey: sectionFilter || undefined,
  });
  const sortFiltersActive = sortCol !== "section" || sortOrder !== "asc";
  const browseFiltersActive =
    tableFiltersActive || searchQuery.trim() !== "" || sortFiltersActive;

  const sectionFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      { value: "summary", label: t("finance.receivablesReporting.sectionSummary") },
      { value: "triage", label: t("finance.receivablesReporting.sectionTriage") },
      { value: "dunning", label: t("finance.receivablesReporting.sectionDunning") },
      { value: "aging", label: t("financeReceivablesReporting.agingTitle") },
      { value: "status", label: t("financeReceivablesReporting.statusTitle") },
      { value: "drilldown", label: t("financeReceivablesReporting.drilldownsTitle") },
    ],
    [t],
  );

  const sectionHoverBody: Record<ReceivablesReportingSectionKey, string> = useMemo(
    () => ({
      summary: t("financeReceivablesReporting.summaryDrillHint"),
      triage: t("financeReceivablesReporting.triageIntro"),
      dunning: t("financeReceivablesReporting.dunningFocusSubtitle"),
      aging: t("financeReceivablesReporting.agingBucketMixedHint"),
      status: t("financeReceivablesReporting.statusBucketMixedHint"),
      drilldown: t("financeReceivablesReporting.drilldownsIntro"),
    }),
    [t],
  );

  const hasMixedCurrency =
    data.aggregates.valuationMode === "mixed_without_total" ||
    data.agingBuckets.some((b) => b.count > 0 && b.valuationMode === "mixed_without_total") ||
    data.statusSummary.some((s) => s.count > 0 && s.valuationMode === "mixed_without_total") ||
    (data.dunningEligible.eligibleCount > 0 &&
      data.dunningEligible.valuationMode === "mixed_without_total");

  function resetBrowseFilters() {
    clearListSearchQuery();
    setSectionFilter("");
    setSortCol("section");
    setSortOrder("asc");
  }

  function formatAmount(amount: ReceivablesReportingAmount): string {
    if (amount.kind === "empty") return RR_EMPTY_AMOUNT_LABEL;
    if (amount.kind === "minor") {
      if (amount.minor === 0) return RR_EMPTY_AMOUNT_LABEL;
      return fmt.currency(amount.minor, amount.currencyCode);
    }
    return formatOpenAmountMinorAggregateForDisplay(
      amount.aggregate,
      (minor, code) => fmt.currency(minor, code),
      RR_EMPTY_AMOUNT_LABEL,
    );
  }

  function renderAmountCell(amount: ReceivablesReportingAmount, href: string | null, isWarning: boolean) {
    const text = formatAmount(amount);
    const hasValue = text !== RR_EMPTY_AMOUNT_LABEL;
    const content = (
      <span
        className={cn(
          RR_BROWSE_AMOUNT_VALUE_CLASS,
          hasValue && isWarning && RR_BROWSE_WARNING_AMOUNT_CLASS,
        )}
      >
        {text}
      </span>
    );
    if (href && hasValue) {
      return (
        <Link href={href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
          {content}
        </Link>
      );
    }
    return content;
  }

  function renderDrillCell(row: (typeof displayRows)[number]) {
    if (row.sectionKey === "dunning" && row.id.startsWith("dunning-row-")) {
      const itemId = row.id.replace("dunning-row-", "");
      const item = data.dunningEligibleList.find((r) => r.id === itemId);
      if (!item) return RR_EMPTY_AMOUNT_LABEL;
      return (
        <div className="flex min-w-0 flex-col gap-0.5">
          <Link href={dunningHandoverHrefForRow(item)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
            {t("financeOpenItems.actionHandoverLegacy")}
          </Link>
          <Link
            href={dunningOpenItemsHrefForRow(item)}
            className="truncate text-[10px] text-muted-foreground underline-offset-2 hover:underline"
          >
            {t("financeReceivablesReporting.dunningRowOpenItems")}
          </Link>
        </div>
      );
    }

    if (row.href && row.drillLabel) {
      return (
        <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
          {row.drillLabel}
        </Link>
      );
    }
    return RR_EMPTY_AMOUNT_LABEL;
  }

  const emptyMessage =
    (searchQuery.trim() || sectionFilter) && displayRows.length === 0
      ? t("common.noResults")
      : null;

  const pageHintBody = [
    t("finance.receivablesReporting.pageSubtitle"),
    t("financeReceivablesReporting.workflowHint"),
    t("financeReceivablesReporting.farw3CoherenceBody"),
    t("financeReceivablesReporting.triageBoundaryHint"),
  ].join(" ");

  const csvExcelHref = `${csvExportHref}${csvExportHref.includes("?") ? "&" : "?"}format=excel-de`;

  const statusHintActions = (
    <>
      {hasMixedCurrency ? (
        <StatusHintButton
          tone="amber"
          title={t("finance.receivablesReporting.mixedCurrencyHintTitle")}
          body={t("finance.receivablesReporting.mixedCurrencyHintBody")}
        />
      ) : null}
      {data.dunningEligible.eligibleCount > 0 ? (
        <StatusHintButton
          tone="amber"
          title={t("financeReceivablesReporting.dunningFocusTitle")}
          body={t("financeReceivablesReporting.dunningPriorityHint")}
        />
      ) : null}
      <BrowseHoverHint
        title={t("finance.receivablesReporting.pageTitle")}
        body={pageHintBody}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={t("finance.receivablesReporting.pageTitle")}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </BrowseHoverHint>
    </>
  );

  return (
    <>
      <ListBrowsePageFrame>
        <ListBrowsePageHeader
          title={t("finance.receivablesReporting.pageTitle")}
          searchId="finance-receivables-reporting-search"
          searchValue={searchQuery}
          onSearchChange={() => {}}
          filtersActive={browseFiltersActive}
          onResetFilters={resetBrowseFilters}
          trailing={
            <div className="flex shrink-0 items-center gap-2 overflow-visible">{statusHintActions}</div>
          }
          toolbarEnd={
            <>
              <ListTableColumnVisibility
                columns={layout.toggleableColumns}
                visibility={layout.visibility}
                onVisibilityChange={(id, visible) =>
                  layout.setColumnVisible(id as ReceivablesReportingBrowseColumnId, visible)
                }
              />
              <FinanceListCsvExportActions
                csvHref={csvExportHref}
                excelHref={csvExcelHref}
                csvLabel={t("finance.planBudget.exportCsv")}
                excelLabel={t("dashboard.personnel.hrCore.employees.import.csvExportExcelDe")}
                intro={t("finance.planBudget.exportCsvHint")}
              />
            </>
          }
        />

        <ListBrowseTableSlot>
          <AppTable className={RR_BROWSE_TABLE_CLASS}>
            <ListBrowseTableColGroup
              columns={listBrowseTableColGroup(
                layout.visibleColumnIds as ReceivablesReportingBrowseColumnId[],
                (id) => layout.getWidth(id as ReceivablesReportingBrowseColumnId),
              )}
            />
            <AppTableHeader>
              <TableRow>
                {layout.isColumnVisible("section") ? (
                  <AppTableHead onResizeStart={resize("section")}>
                    <AppTableColumnHeader
                      title={t("finance.receivablesReporting.colSection")}
                      sortActive={sortCol === "section"}
                      sortOrder={sortOrder}
                      onSortAsc={() => {
                        setSortCol("section");
                        setSortOrder("asc");
                      }}
                      onSortDesc={() => {
                        setSortCol("section");
                        setSortOrder("desc");
                      }}
                      onClearSort={() => {
                        setSortCol("section");
                        setSortOrder("asc");
                      }}
                      filterActive={Boolean(sectionFilter)}
                      filterOptions={sectionFilterOptions}
                      filterValue={sectionFilter}
                      onFilterChange={(value) =>
                        setSectionFilter((value || "") as ReceivablesReportingSectionKey | "")
                      }
                      menuContentClassName="min-w-52"
                    />
                  </AppTableHead>
                ) : null}
                {layout.isColumnVisible("metric") ? (
                  <AppTableHead onResizeStart={resize("metric")}>
                    <AppTableColumnHeader
                      title={t("finance.receivablesReporting.colMetric")}
                      sortActive={sortCol === "metric"}
                      sortOrder={sortOrder}
                      onSortAsc={() => {
                        setSortCol("metric");
                        setSortOrder("asc");
                      }}
                      onSortDesc={() => {
                        setSortCol("metric");
                        setSortOrder("desc");
                      }}
                      onClearSort={() => {
                        setSortCol("section");
                        setSortOrder("asc");
                      }}
                    />
                  </AppTableHead>
                ) : null}
                {layout.isColumnVisible("count") ? (
                  <AppTableHead onResizeStart={resize("count")}>
                    <AppTableColumnHeader
                      title={t("finance.receivablesReporting.colCount")}
                      sortActive={sortCol === "count"}
                      sortOrder={sortOrder}
                      onSortAsc={() => {
                        setSortCol("count");
                        setSortOrder("asc");
                      }}
                      onSortDesc={() => {
                        setSortCol("count");
                        setSortOrder("desc");
                      }}
                      onClearSort={() => {
                        setSortCol("section");
                        setSortOrder("asc");
                      }}
                    />
                  </AppTableHead>
                ) : null}
                {layout.isColumnVisible("amount") ? (
                  <AppTableHead onResizeStart={resize("amount")} className="text-right">
                    <AppTableColumnHeader
                      className="w-full justify-end"
                      title={t("finance.receivablesReporting.colAmount")}
                      sortActive={sortCol === "amount"}
                      sortOrder={sortOrder}
                      onSortAsc={() => {
                        setSortCol("amount");
                        setSortOrder("asc");
                      }}
                      onSortDesc={() => {
                        setSortCol("amount");
                        setSortOrder("desc");
                      }}
                      onClearSort={() => {
                        setSortCol("section");
                        setSortOrder("asc");
                      }}
                    />
                  </AppTableHead>
                ) : null}
                {layout.isColumnVisible("drill") ? (
                  <AppTableHead onResizeStart={resize("drill")}>
                    <AppTableColumnHeader
                      title={t("finance.receivablesReporting.colDrill")}
                      sortable={false}
                    />
                  </AppTableHead>
                ) : null}
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {emptyMessage ? (
                <AppTableEmptyRow colSpan={layout.colSpan}>{emptyMessage}</AppTableEmptyRow>
              ) : (
                displayRows.map((row) => (
                  <TableRow key={row.id} className={RR_BROWSE_TABLE_ROW_CLASS}>
                    {layout.isColumnVisible("section") ? (
                      row.showSectionCell ? (
                        <AppTableCell rowSpan={row.sectionRowSpan} className={RR_BROWSE_SECTION_CELL_CLASS}>
                          <BrowseHoverHint
                            title={row.sectionLabel}
                            body={sectionHoverBody[row.sectionKey] ?? row.sectionLabel}
                            align="start"
                            render={
                              <span
                                className={cn(
                                  RR_BROWSE_SECTION_VALUE_CLASS,
                                  "cursor-default outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                                )}
                                tabIndex={0}
                              />
                            }
                          >
                            {row.sectionLabel}
                          </BrowseHoverHint>
                        </AppTableCell>
                      ) : null
                    ) : null}
                    {layout.isColumnVisible("metric") ? (
                      <AppTableCell className={listTableNameCellCol()}>
                        {row.href && row.sectionKey !== "dunning" ? (
                          <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                            <span className="block truncate font-medium">{row.metricLabel}</span>
                          </Link>
                        ) : row.href && row.id.startsWith("dunning-row-") ? (
                          <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                            <span className="block truncate font-medium">{row.metricLabel}</span>
                          </Link>
                        ) : (
                          <span className="block truncate font-medium">{row.metricLabel}</span>
                        )}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("count") ? (
                      <AppTableCell className={RR_BROWSE_COUNT_CELL_CLASS}>
                        {row.count != null ? (
                          <span className={RR_BROWSE_COUNT_VALUE_CLASS}>
                            {row.id.startsWith("dunning-row-")
                              ? `${row.count} ${tableLabels.daysOverdueSuffix}`
                              : row.count}
                          </span>
                        ) : (
                          RR_EMPTY_AMOUNT_LABEL
                        )}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("amount") ? (
                      <AppTableCell className={RR_BROWSE_AMOUNT_CELL_CLASS}>
                        {renderAmountCell(row.amount, row.href, row.isWarning)}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("drill") ? (
                      <AppTableCell className={listTableTruncateCellCol()}>
                        {renderDrillCell(row)}
                      </AppTableCell>
                    ) : null}
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </ListBrowseTableSlot>

        <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
          {t("finance.receivablesReporting.tableCountLabel", { count: displayRows.length })}
        </div>
      </ListBrowsePageFrame>

      {financePlusEnabled ? (
        <div className="mt-4 shrink-0">
          <ReceivablesVisualCharts
            agingBuckets={data.agingBuckets}
            statusSummary={data.statusSummary}
            dunningEligible={data.dunningEligible}
            agingLabels={agingLabels}
            statusLabels={statusLabels}
            formatCurrency={(cents, currency) => fmt.currency(cents, currency)}
            t={t}
          />
        </div>
      ) : null}
    </>
  );
}

"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { AlertTriangle, CircleHelp } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { ReceivablesVsLiabilitiesScopePopover } from "@/components/finance/ReceivablesVsLiabilitiesScopePopover";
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
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { CentralSteeringQuery } from "@/lib/finance/central-steering-query";
import {
  ECF_AP_STATUS_LABEL_KEY,
  ECF_AP_STATUS_VALUES,
} from "@/lib/finance/expected-cash-flows-filter-options";
import { formatOpenAmountMinorAggregateForDisplay } from "@/lib/finance/finance-currency-aggregation";
import type { ReceivablesVsLiabilitiesPhase2Data } from "@/lib/finance/receivables-vs-liabilities-phase-2-service";
import {
  buildRvlPhase2TableRows,
  type RvlAmountCell,
  type RvlSectionKey,
} from "@/lib/finance/rvl-phase-2-table-rows";
import {
  RVL_BROWSE_AMOUNT_CELL_CLASS,
  RVL_BROWSE_AMOUNT_VALUE_CLASS,
  RVL_BROWSE_COUNT_CELL_CLASS,
  RVL_BROWSE_COUNT_VALUE_CLASS,
  RVL_BROWSE_SECTION_CELL_CLASS,
  RVL_BROWSE_SECTION_VALUE_CLASS,
  RVL_BROWSE_TABLE_CLASS,
  RVL_BROWSE_TABLE_ROW_CLASS,
  RVL_BROWSE_WARNING_AMOUNT_CLASS,
  RVL_EMPTY_AMOUNT_LABEL,
} from "@/lib/finance/rvl-phase-2-ui-patterns";
import {
  useRvlPhase2BrowseLayout,
  type RvlPhase2BrowseColumnId,
} from "@/lib/finance/use-rvl-phase-2-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_PRIMARY_LINK_CLASS,
  listTableNameCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import {
  buildRvlPhase2ExportHref,
  buildRvlPhase2Href,
  resolveRvlPhase2DisplayRows,
  rvlPhase2FiltersActive,
  type RvlPhase2SortColumn,
} from "@/lib/finance/rvl-phase-2-client-query";

type Customer = { id: string; name: string | null };
type Vendor = { id: string; name: string | null; vendor_number: string | null };
type LegalEntity = { id: string; name: string | null };

type Props = {
  data: ReceivablesVsLiabilitiesPhase2Data;
  query: CentralSteeringQuery;
  defaultQuery: Pick<CentralSteeringQuery, "asOf" | "processFrom" | "processTo">;
  displayCurrencyCode: string;
  customers: readonly Customer[];
  vendors: readonly Vendor[];
  legalEntities: readonly LegalEntity[];
  /** One-Pager: ohne Browse-Page-Chrome / Scope-Filter (Filter kommt von der Steuerung). */
  embedded?: boolean;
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

export function FinanceReceivablesVsLiabilitiesPhase2Client({
  data,
  query,
  defaultQuery,
  displayCurrencyCode,
  customers,
  vendors,
  legalEntities,
  embedded = false,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchQuery = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [sortCol, setSortCol] = useState<RvlPhase2SortColumn>("section");
  const [sortOrder, setSortOrder] = useState<TableSortOrder>("asc");
  const [sectionFilter, setSectionFilter] = useState<RvlSectionKey | "">("");

  const setSort = (column: RvlPhase2SortColumn, order: TableSortOrder) => {
    setSortCol(column);
    setSortOrder(order);
  };

  const clearSort = () => {
    setSortCol("section");
    setSortOrder("asc");
  };

  const layout = useRvlPhase2BrowseLayout(t);
  const resize = (id: RvlPhase2BrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const agingLabelsAp = useMemo(
    () => ({
      current: t("financeAccountsPayable.agingCurrent"),
      "1_30": t("financeAccountsPayable.aging1_30"),
      "31_60": t("financeAccountsPayable.aging31_60"),
      "61_90": t("financeAccountsPayable.aging61_90"),
      "90_plus": t("financeAccountsPayable.aging90_plus"),
    }),
    [t],
  );

  const agingLabelsAr = useMemo(
    () => ({
      current: t("financeOpenItems.agingCurrent"),
      "1_30": t("financeOpenItems.aging1_30"),
      "31_60": t("financeOpenItems.aging31_60"),
      "61_90": t("financeOpenItems.aging61_90"),
      "90_plus": t("financeOpenItems.aging90_plus"),
    }),
    [t],
  );

  const tableLabels = useMemo(
    () => ({
      sectionSnapshotReceivables: t(
        "finance.receivablesVsLiabilitiesPhase2.sectionSnapshotReceivables",
      ),
      sectionSnapshotLiabilities: t(
        "finance.receivablesVsLiabilitiesPhase2.sectionSnapshotLiabilities",
      ),
      sectionDue: t("finance.receivablesVsLiabilitiesPhase2.sectionDueTitle"),
      sectionAging: t("finance.receivablesVsLiabilitiesPhase2.sectionAgingTitle"),
      arOpenTotal: t("financeCentralSteering.arOpenTotal"),
      arDueToday: t("financeCentralSteering.arDueToday"),
      arOverdue: t("financeCentralSteering.arOverdue"),
      arNotDueYet: t("financeCentralSteering.arNotDueYet"),
      kpiNoDueDateReceivables: t("financeReceivablesVsLiabilitiesPhase2.kpiNoDueDateReceivables"),
      apOpenLiabilities: t("financeApKpi.openLiabilities"),
      apDueTodayLiabilities: t("financeApKpi.dueTodayLiabilities"),
      apOverdueLiabilities: t("financeApKpi.overdueLiabilities"),
      apNotDueLiabilities: t("financeApKpi.notDueLiabilities"),
      apNoDueDateLiabilities: t("financeApKpi.noDueDateLiabilities"),
      rowDueToday: t("financeReceivablesVsLiabilitiesPhase2.rowDueToday"),
      rowOverdue: t("financeReceivablesVsLiabilitiesPhase2.rowOverdue"),
      rowNotDueYet: t("financeReceivablesVsLiabilitiesPhase2.rowNotDueYet"),
      rowNoDueDate: t("financeReceivablesVsLiabilitiesPhase2.rowNoDueDate"),
      agingBucketLabel: (bucket: keyof typeof agingLabelsAp) =>
        `${agingLabelsAp[bucket]} / ${agingLabelsAr[bucket]}`,
    }),
    [agingLabelsAp, agingLabelsAr, t],
  );

  const allRows = useMemo(
    () => buildRvlPhase2TableRows(data, tableLabels, displayCurrencyCode),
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
    () => resolveRvlPhase2DisplayRows(allRows, tableView),
    [allRows, tableView],
  );

  const csvExportHref = useMemo(
    () => buildRvlPhase2ExportHref(query, tableView),
    [query, tableView],
  );

  const urlFiltersActive = rvlPhase2FiltersActive(query, defaultQuery);
  const tableFiltersActive = rvlPhase2FiltersActive(query, defaultQuery, {
    sectionKey: sectionFilter || undefined,
  });
  const sortFiltersActive = sortCol !== "section" || sortOrder !== "asc";
  const browseFiltersActive =
    tableFiltersActive || searchQuery.trim() !== "" || sortFiltersActive;

  const customerFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...customers.map((c) => ({ value: c.id, label: c.name ?? c.id })),
    ],
    [customers, t],
  );

  const vendorFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...vendors.map((v) => ({
        value: v.id,
        label: [v.vendor_number, v.name].filter(Boolean).join(" · ") || v.id,
      })),
    ],
    [vendors, t],
  );

  const legalEntityFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...legalEntities.map((e) => ({ value: e.id, label: e.name ?? e.id })),
    ],
    [legalEntities, t],
  );

  const apStatusFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      ...ECF_AP_STATUS_VALUES.map((s) => ({
        value: s,
        label: t(ECF_AP_STATUS_LABEL_KEY[s]),
      })),
    ],
    [t],
  );

  const sectionFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      {
        value: "snapshotReceivables",
        label: t("finance.receivablesVsLiabilitiesPhase2.sectionSnapshotReceivables"),
      },
      {
        value: "snapshotLiabilities",
        label: t("finance.receivablesVsLiabilitiesPhase2.sectionSnapshotLiabilities"),
      },
      { value: "due", label: t("finance.receivablesVsLiabilitiesPhase2.sectionDueTitle") },
      { value: "aging", label: t("finance.receivablesVsLiabilitiesPhase2.sectionAgingTitle") },
    ],
    [t],
  );

  const datePickerClass = "w-full [&_button]:h-8 [&_button]:text-xs";

  const currencyMixed = data.crossDomainCurrency.kind === "forbidden_mixed_currency";

  const sectionHoverBody: Record<RvlSectionKey, string> = useMemo(
    () => ({
      snapshotReceivables: t("financeReceivablesVsLiabilitiesPhase2.moduleReceivablesBody"),
      snapshotLiabilities: t("financeReceivablesVsLiabilitiesPhase2.moduleLiabilitiesBody"),
      due: t("financeReceivablesVsLiabilitiesPhase2.sectionDueBody"),
      aging: t("financeReceivablesVsLiabilitiesPhase2.sectionAgingBody"),
    }),
    [t],
  );

  function navigate(next: Partial<CentralSteeringQuery>) {
    router.push(buildRvlPhase2Href({ ...query, ...next }));
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    setSectionFilter("");
    clearSort();
    router.push(Routes.finance.steering);
  }

  function formatAmount(cell: RvlAmountCell): string {
    if (cell.kind === "empty") return RVL_EMPTY_AMOUNT_LABEL;
    if (cell.kind === "openAggregate") {
      return formatOpenAmountMinorAggregateForDisplay(
        cell.aggregate,
        (minor, code) => fmt.currency(minor, code),
        RVL_EMPTY_AMOUNT_LABEL,
      );
    }
    if (cell.minor === 0) return RVL_EMPTY_AMOUNT_LABEL;
    return fmt.currency(cell.minor, cell.currencyCode);
  }

  function renderAmountCell(
    cell: RvlAmountCell,
    href: string | null,
    isWarning: boolean,
  ) {
    const text = formatAmount(cell);
    const hasValue = text !== RVL_EMPTY_AMOUNT_LABEL;
    const content = (
      <span
        className={cn(
          RVL_BROWSE_AMOUNT_VALUE_CLASS,
          hasValue && isWarning && RVL_BROWSE_WARNING_AMOUNT_CLASS,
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

  function renderCountCell(receivablesCount: number | null, liabilitiesCount: number | null) {
    if (receivablesCount != null && liabilitiesCount != null) {
      return (
        <span className={RVL_BROWSE_COUNT_VALUE_CLASS}>
          {receivablesCount} / {liabilitiesCount}
        </span>
      );
    }
    const count = receivablesCount ?? liabilitiesCount;
    if (count != null) {
      return (
        <span className={RVL_BROWSE_COUNT_VALUE_CLASS}>
          {t("financeCentralSteering.kpiCount", { count })}
        </span>
      );
    }
    return RVL_EMPTY_AMOUNT_LABEL;
  }

  const emptyMessage =
    (searchQuery.trim() || sectionFilter) && displayRows.length === 0
      ? t("common.noResults")
      : null;

  const pageHintBody = [
    t("finance.receivablesVsLiabilitiesPhase2.pageSubtitle"),
    t("financeReceivablesVsLiabilitiesPhase2.principleBanner"),
    t("financeReceivablesVsLiabilitiesPhase2.scopeBanner"),
    t("financeReceivablesVsLiabilitiesPhase2.footerNoNet"),
  ].join(" ");

  const csvExcelHref = `${csvExportHref}${csvExportHref.includes("?") ? "&" : "?"}format=excel-de`;

  const statusHintActions = (
    <>
      {currencyMixed ? (
        <StatusHintButton
          tone="amber"
          title={t("financeReceivablesVsLiabilitiesPhase2.currencyMixedBanner")}
          body={t("finance.receivablesVsLiabilitiesPhase2.currencyMixedHintBody")}
        />
      ) : null}
      <BrowseHoverHint
        title={t("finance.receivablesVsLiabilitiesPhase2.pageTitle")}
        body={pageHintBody}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={t("finance.receivablesVsLiabilitiesPhase2.pageTitle")}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </BrowseHoverHint>
    </>
  );

  const tableBlock = (
    <>
      <ListBrowseTableSlot>
        <AppTable className={RVL_BROWSE_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(
              layout.visibleColumnIds as RvlPhase2BrowseColumnId[],
              (id) => layout.getWidth(id as RvlPhase2BrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("section") ? (
                <AppTableHead onResizeStart={resize("section")}>
                  <AppTableColumnHeader
                    title={t("finance.receivablesVsLiabilitiesPhase2.colSection")}
                    sortActive={sortCol === "section"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("section", "asc")}
                    onSortDesc={() => setSort("section", "desc")}
                    onClearSort={clearSort}
                    filterActive={
                      Boolean(sectionFilter) || (!embedded && query.asOf !== defaultQuery.asOf)
                    }
                    filterOptions={sectionFilterOptions}
                    filterValue={sectionFilter}
                    onFilterChange={(value) =>
                      setSectionFilter((value || "") as RvlSectionKey | "")
                    }
                    filterPanel={
                      embedded ? undefined : (
                      <div className="space-y-1.5">
                        <Label className="text-xs font-normal text-muted-foreground">
                          {t("financeCentralSteering.filterAsOf")}
                        </Label>
                        <DatePicker
                          className={datePickerClass}
                          value={query.asOf}
                          onChange={(asOf) => navigate({ asOf })}
                          aria-label={t("financeCentralSteering.filterAsOf")}
                          popoverPositionerClassName="z-[100]"
                        />
                      </div>
                      )
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("metric") ? (
                <AppTableHead onResizeStart={resize("metric")}>
                  <AppTableColumnHeader
                    title={t("finance.receivablesVsLiabilitiesPhase2.colMetric")}
                    sortActive={sortCol === "metric"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("metric", "asc")}
                    onSortDesc={() => setSort("metric", "desc")}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("receivables") ? (
                <AppTableHead onResizeStart={resize("receivables")} className="text-right">
                  <AppTableColumnHeader
                    className="w-full justify-end"
                    title={t("finance.receivablesVsLiabilitiesPhase2.colReceivables")}
                    sortActive={sortCol === "receivables"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("receivables", "asc")}
                    onSortDesc={() => setSort("receivables", "desc")}
                    onClearSort={clearSort}
                    filterActive={Boolean(query.customerId)}
                    filterPanel={
                      <div className="space-y-1.5">
                        <Label className="text-xs font-normal text-muted-foreground">
                          {t("finance.receivablesVsLiabilitiesPhase2.filterLabelAr")}
                        </Label>
                        <NativeSelect
                          value={query.customerId ?? ""}
                          onChange={(e) =>
                            navigate({ customerId: e.target.value || undefined })
                          }
                          className="h-8 w-full text-xs"
                        >
                          {customerFilterOptions.map((opt) => (
                            <option key={opt.value || "all"} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </NativeSelect>
                      </div>
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("liabilities") ? (
                <AppTableHead onResizeStart={resize("liabilities")} className="text-right">
                  <AppTableColumnHeader
                    className="w-full justify-end"
                    title={t("finance.receivablesVsLiabilitiesPhase2.colLiabilities")}
                    sortActive={sortCol === "liabilities"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("liabilities", "asc")}
                    onSortDesc={() => setSort("liabilities", "desc")}
                    onClearSort={clearSort}
                    filterActive={Boolean(query.vendorId || query.apStatus || query.legalEntityId)}
                    filterPanel={
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-normal text-muted-foreground">
                            {t("finance.receivablesVsLiabilitiesPhase2.filterLabelApVendor")}
                          </Label>
                          <NativeSelect
                            value={query.vendorId ?? ""}
                            onChange={(e) =>
                              navigate({ vendorId: e.target.value || undefined })
                            }
                            className="h-8 w-full text-xs"
                          >
                            {vendorFilterOptions.map((opt) => (
                              <option key={opt.value || "all"} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </NativeSelect>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-normal text-muted-foreground">
                            {t("financeCentralSteering.filterLegalEntity")}
                          </Label>
                          <NativeSelect
                            value={query.legalEntityId ?? ""}
                            onChange={(e) =>
                              navigate({ legalEntityId: e.target.value || undefined })
                            }
                            className="h-8 w-full text-xs"
                          >
                            {legalEntityFilterOptions.map((opt) => (
                              <option key={opt.value || "all"} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </NativeSelect>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-normal text-muted-foreground">
                            {t("financeCentralSteering.filterApStatus")}
                          </Label>
                          <NativeSelect
                            value={query.apStatus ?? ""}
                            onChange={(e) =>
                              navigate({
                                apStatus: (e.target.value || undefined) as
                                  | typeof query.apStatus
                                  | undefined,
                              })
                            }
                            className="h-8 w-full text-xs"
                          >
                            {apStatusFilterOptions.map((opt) => (
                              <option key={opt.value || "all"} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </NativeSelect>
                        </div>
                      </div>
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("count") ? (
                <AppTableHead onResizeStart={resize("count")}>
                  <AppTableColumnHeader
                    title={t("finance.receivablesVsLiabilitiesPhase2.colCount")}
                    sortActive={sortCol === "count"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("count", "asc")}
                    onSortDesc={() => setSort("count", "desc")}
                    onClearSort={clearSort}
                    filterActive={
                      query.processFrom !== defaultQuery.processFrom ||
                      query.processTo !== defaultQuery.processTo
                    }
                    filterPanel={
                      <div className="space-y-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-normal text-muted-foreground">
                            {t("financeCentralSteering.filterProcFrom")}
                          </Label>
                          <DatePicker
                            className={datePickerClass}
                            value={query.processFrom}
                            onChange={(processFrom) => navigate({ processFrom })}
                            aria-label={t("financeCentralSteering.filterProcFrom")}
                            popoverPositionerClassName="z-[100]"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-normal text-muted-foreground">
                            {t("financeCentralSteering.filterProcTo")}
                          </Label>
                          <DatePicker
                            className={datePickerClass}
                            value={query.processTo}
                            onChange={(processTo) => navigate({ processTo })}
                            aria-label={t("financeCentralSteering.filterProcTo")}
                            popoverPositionerClassName="z-[100]"
                          />
                        </div>
                      </div>
                    }
                    menuContentClassName="min-w-52"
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
                <TableRow key={row.id} className={RVL_BROWSE_TABLE_ROW_CLASS}>
                  {layout.isColumnVisible("section") ? (
                    row.showSectionCell ? (
                      <AppTableCell rowSpan={row.sectionRowSpan} className={RVL_BROWSE_SECTION_CELL_CLASS}>
                        <BrowseHoverHint
                          title={row.sectionLabel}
                          body={sectionHoverBody[row.sectionKey] ?? row.sectionLabel}
                          align="start"
                          render={
                            <span
                              className={cn(
                                RVL_BROWSE_SECTION_VALUE_CLASS,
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
                      <span className="block truncate font-medium">{row.metricLabel}</span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("receivables") ? (
                    <AppTableCell className={RVL_BROWSE_AMOUNT_CELL_CLASS}>
                      {renderAmountCell(row.receivables, row.receivablesHref, row.isWarning)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("liabilities") ? (
                    <AppTableCell className={RVL_BROWSE_AMOUNT_CELL_CLASS}>
                      {renderAmountCell(row.liabilities, row.liabilitiesHref, row.isWarning)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("count") ? (
                    <AppTableCell className={RVL_BROWSE_COUNT_CELL_CLASS}>
                      {renderCountCell(row.receivablesCount, row.liabilitiesCount)}
                    </AppTableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {t("finance.receivablesVsLiabilitiesPhase2.tableCountLabel", {
          count: displayRows.length,
        })}
      </div>
    </>
  );

  if (embedded) {
    return <div className="space-y-3">{tableBlock}</div>;
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.receivablesVsLiabilitiesPhase2.pageTitle")}
        searchId="finance-rvl-phase-2-search"
        searchValue={searchQuery}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">{statusHintActions}</div>
        }
        toolbarEnd={
          <>
            <ReceivablesVsLiabilitiesScopePopover
              query={query}
              filtersActive={urlFiltersActive}
              customerFilterOptions={customerFilterOptions}
              vendorFilterOptions={vendorFilterOptions}
              legalEntityFilterOptions={legalEntityFilterOptions}
              apStatusFilterOptions={apStatusFilterOptions}
              onNavigate={navigate}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as RvlPhase2BrowseColumnId, visible)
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
      {tableBlock}
    </ListBrowsePageFrame>
  );
}

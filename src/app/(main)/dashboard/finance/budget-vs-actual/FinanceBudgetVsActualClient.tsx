"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { BudgetVsActualScopePopover } from "@/components/finance/BudgetVsActualScopePopover";
import { BudgetVsActualRowBreakdownHover } from "@/components/finance/BudgetVsActualRowBreakdownHoverCard";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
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
import { AppTableColumnHeader, type TableSortOrder } from "@/components/ui/app-table-column-header";
import { useT } from "@/i18n/useT";
import type { BudgetVsActualDetailRow } from "@/lib/finance/budget-vs-actual-detail-rows";
import type { PlanBudgetScenarioRow } from "@/lib/finance/plan-budget-scenarios-service";
import { BVA_ACTUAL_MODE_PARAMS } from "@/lib/finance/budget-vs-actual-ui-patterns";
import {
  useBudgetVsActualBrowseLayout,
  type BudgetVsActualBrowseColumnId,
} from "@/lib/finance/use-budget-vs-actual-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import {
  budgetVsActualFiltersActive,
  buildBudgetVsActualHref,
  sortBudgetVsActualRows,
  type BudgetVsActualBrowseQuery,
  type BudgetVsActualSortColumn,
} from "./_lib/budget-vs-actual-client-query";

type ProjectOption = { id: string; code: string | null; name: string | null };
type LegalEntityOption = { id: string; name: string | null };
type VendorOption = { id: string; name: string | null; vendor_number: string | null };
type EmployeeOption = { id: string; first_name: string | null; last_name: string | null };

type Props = {
  rows: BudgetVsActualDetailRow[];
  scenarios: PlanBudgetScenarioRow[];
  projects: ProjectOption[];
  legalEntities: LegalEntityOption[];
  vendors: VendorOption[];
  employees: EmployeeOption[];
  browseQuery: BudgetVsActualBrowseQuery;
  defaultScenarioId: string;
  defaultMonth: string;
  availableMonths: string[];
  canRun: boolean;
  hasRows: boolean;
  hasScenarios: boolean;
  noLocationsForActual: boolean;
  periodStart: string | null;
  periodEndExclusive: string | null;
  isCashMode: boolean;
  isVendorApMode: boolean;
  isFeprMode: boolean;
  csvExportHref: string;
  aiExplainEnabled?: boolean;
};

function projectLabel(p: ProjectOption) {
  return [p.code, p.name].filter(Boolean).join(" · ");
}

function vendorLabel(v: VendorOption) {
  return [v.vendor_number, v.name].filter(Boolean).join(" · ") || v.id;
}

function employeeLabel(e: EmployeeOption) {
  return [e.first_name, e.last_name].filter(Boolean).join(" ") || e.id;
}

function findGroupStartIndex(rows: BudgetVsActualDetailRow[], index: number): number {
  for (let i = index; i >= 0; i -= 1) {
    if (rows[i].show_group_cells) return i;
  }
  return index;
}

function rowBreakdownLabel(row: BudgetVsActualDetailRow): string {
  return [
    row.project_label,
    row.currency_code,
    row.vendor_label !== "—" ? row.vendor_label : null,
    row.employee_label !== "—" ? row.employee_label : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function FinanceBudgetVsActualClient({
  rows,
  scenarios,
  projects,
  legalEntities,
  vendors,
  employees,
  browseQuery,
  defaultScenarioId,
  defaultMonth,
  availableMonths,
  canRun,
  hasRows,
  hasScenarios,
  noLocationsForActual,
  periodStart,
  periodEndExclusive,
  isCashMode,
  isVendorApMode,
  isFeprMode,
  csvExportHref,
  aiExplainEnabled = false,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [sortCol, setSortCol] = useState<BudgetVsActualSortColumn>("currency");
  const [sortOrder, setSortOrder] = useState<TableSortOrder>("asc");

  const setSort = (column: BudgetVsActualSortColumn, order: TableSortOrder) => {
    setSortCol(column);
    setSortOrder(order);
  };

  const layout = useBudgetVsActualBrowseLayout(t);
  const resize = (id: BudgetVsActualBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  useEffect(() => {
    layout.setColumnVisible("vendor", isVendorApMode);
    layout.setColumnVisible("employee", isFeprMode);
  }, [isVendorApMode, isFeprMode, layout.setColumnVisible]);

  const visibleColumnIds = layout.visibleColumnIds as BudgetVsActualBrowseColumnId[];

  const isInvoiceMode = !isCashMode && !isVendorApMode && !isFeprMode;

  const displayColumnIds = useMemo(() => {
    if (isInvoiceMode) return visibleColumnIds;
    return visibleColumnIds.filter(
      (id) => id !== "pipeline" && id !== "cashPayment" && id !== "vendorAp",
    );
  }, [visibleColumnIds, isInvoiceMode]);

  const tableMinWidth = useMemo(
    () => displayColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [displayColumnIds, layout],
  );

  const showVendorFilter = isVendorApMode && vendors.length > 0;
  const showEmployeeFilter = isFeprMode && employees.length > 0;

  const actualModeLabels = useMemo(
    () =>
      Object.fromEntries(
        BVA_ACTUAL_MODE_PARAMS.map((mode) => [
          mode,
          t(
            mode === "invoice"
              ? "finance.budgetVsActual.actualModeInvoice"
              : mode === "cash"
                ? "finance.budgetVsActual.actualModeCash"
                : mode === "ap"
                  ? "finance.budgetVsActual.actualModeVendorAp"
                  : "finance.budgetVsActual.actualModeFepr",
          ),
        ]),
      ),
    [t],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = !q
      ? rows
      : rows.filter((r) =>
          [
            r.project_label,
            r.currency_code,
            r.vendor_label,
            r.employee_label,
          ].some((part) => part.toLowerCase().includes(q)),
        );
    return sortBudgetVsActualRows(base, sortCol, sortOrder);
  }, [rows, query, sortCol, sortOrder]);

  const tableFiltersActive = budgetVsActualFiltersActive(
    browseQuery,
    defaultMonth,
    defaultScenarioId,
  );
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  const actualColTitle = isVendorApMode
    ? t("finance.budgetVsActual.colActualVendorAp")
    : isCashMode
      ? t("finance.budgetVsActual.colActualCash")
      : isFeprMode
        ? t("finance.budgetVsActual.colActualFepr")
        : t("finance.budgetVsActual.colActual");

  const varianceColTitle =
    isVendorApMode || isFeprMode
      ? t("finance.budgetVsActual.breakdownVarianceExpense")
      : t("finance.budgetVsActual.breakdownVarianceInvoice");

  const variancePctColTitle =
    isVendorApMode || isFeprMode
      ? t("finance.budgetVsActual.breakdownVariancePctExpense")
      : t("finance.budgetVsActual.colVariancePct");

  const modeHintText = isCashMode
    ? t("finance.budgetVsActual.modeHintCash")
    : isVendorApMode
      ? t("finance.budgetVsActual.modeHintVendorAp")
      : isFeprMode
        ? t("finance.budgetVsActual.modeHintFepr")
        : null;

  const varianceFooterText = isCashMode
    ? t("finance.budgetVsActual.varianceFooterCash")
    : isVendorApMode
      ? t("finance.budgetVsActual.varianceFooterVendorAp")
      : isFeprMode
        ? t("finance.budgetVsActual.varianceFooterFepr")
        : null;

  function navigate(next: Partial<BudgetVsActualBrowseQuery>) {
    router.push(buildBudgetVsActualHref({ ...browseQuery, ...next }));
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    router.push(Routes.finance.budgetVsActual);
  }

  const scenarioFilterOptions = useMemo(
    () =>
      scenarios.map((s) => ({
        value: s.id,
        label: s.is_default
          ? `${s.name} (${t("finance.planBudget.scenarioDefaultSuffix")})`
          : s.name,
      })),
    [scenarios, t],
  );

  const projectFilterOptions = useMemo(
    () => [
      { value: "", label: t("finance.actualFamiliesComparison.filterAllProjects") },
      ...projects.map((p) => ({ value: p.id, label: projectLabel(p) })),
    ],
    [projects, t],
  );

  const legalEntityOptions = useMemo(
    () => [
      { value: "", label: t("finance.budgetVsActual.selectPlaceholder") },
      ...legalEntities.map((le) => ({ value: le.id, label: le.name ?? le.id })),
    ],
    [legalEntities, t],
  );

  const vendorFilterOptions = useMemo(
    () =>
      showVendorFilter
        ? [
            { value: "", label: t("finance.budgetVsActual.optionalAllVendors") },
            ...vendors.map((v) => ({ value: v.id, label: vendorLabel(v) })),
          ]
        : [],
    [vendors, showVendorFilter, t],
  );

  const employeeFilterOptions = useMemo(
    () =>
      showEmployeeFilter
        ? [
            { value: "", label: t("finance.budgetVsActual.optionalAllEmployees") },
            ...employees.map((e) => ({ value: e.id, label: employeeLabel(e) })),
          ]
        : [],
    [employees, showEmployeeFilter, t],
  );

  const breakdownMode = isVendorApMode
    ? "vendor_ap"
    : isFeprMode
      ? "fepr"
      : isCashMode
        ? "cash"
        : "invoice";

  const periodMeta =
    periodStart && periodEndExclusive
      ? isVendorApMode
        ? t("finance.budgetVsActual.apPeriodMeta", {
            start: periodStart,
            end: periodEndExclusive,
          })
        : isCashMode
          ? t("finance.budgetVsActual.cashPeriodMeta", {
              start: periodStart,
              end: periodEndExclusive,
            })
          : isFeprMode
            ? t("finance.budgetVsActual.feprPeriodMeta", {
                start: periodStart,
                end: periodEndExclusive,
              })
            : t("finance.budgetVsActual.periodMeta", {
                start: periodStart,
                end: periodEndExclusive,
              })
      : null;

  const breakdownPeriodHint =
    browseQuery.monthTo !== browseQuery.month
      ? t("finance.budgetVsActual.breakdownPeriodRange", {
          from: browseQuery.month,
          to: browseQuery.monthTo,
        })
      : t("finance.budgetVsActual.breakdownPeriodSingle", { month: browseQuery.month });

  const activeScenarioName = useMemo(() => {
    const scenario = scenarios.find((s) => s.id === browseQuery.scenarioId);
    return scenario?.name ?? null;
  }, [scenarios, browseQuery.scenarioId]);

  const emptyMessage = useMemo(() => {
    if (!hasScenarios) return t("finance.budgetVsActual.noScenarios");
    if (!canRun) return t("finance.budgetVsActual.emptySelectLe");
    if (!hasRows) {
      return isVendorApMode
        ? t("finance.budgetVsActual.emptyNoDataVendorAp")
        : isCashMode
          ? t("finance.budgetVsActual.emptyNoDataCash")
          : isFeprMode
            ? t("finance.budgetVsActual.emptyNoDataFepr")
            : t("finance.budgetVsActual.emptyNoData");
    }
    if (query.trim() && filtered.length === 0) return t("common.noResults");
    return null;
  }, [
    hasScenarios,
    canRun,
    hasRows,
    query,
    filtered.length,
    isVendorApMode,
    isCashMode,
    isFeprMode,
    t,
  ]);

  const showTableRows = emptyMessage === null && filtered.length > 0;
  const csvExcelHref = `${csvExportHref}${csvExportHref.includes("?") ? "&" : "?"}format=excel-de`;

  const EXPENSE_AMOUNT_CLASS = "text-[var(--status-bad-fg)]";

  function amountCell(minor: bigint, currency: string) {
    if (minor === BigInt(0)) return "—";
    return (
      <span className="whitespace-nowrap tabular-nums">
        {fmt.currency(Number(minor), currency)}
      </span>
    );
  }

  function expenseAmountCell(minor: bigint, currency: string) {
    if (minor === BigInt(0)) return "—";
    return (
      <span className={`whitespace-nowrap tabular-nums ${EXPENSE_AMOUNT_CLASS}`}>
        −{fmt.currency(Number(minor), currency)}
      </span>
    );
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.budgetVsActual.pageTitle")}
        searchId="finance-budget-vs-actual-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <BudgetVsActualScopePopover
              browseQuery={browseQuery}
              filtersActive={tableFiltersActive}
              actualModeLabels={actualModeLabels}
              availableMonths={availableMonths}
              scenarioFilterOptions={scenarioFilterOptions}
              legalEntityOptions={legalEntityOptions}
              projectFilterOptions={projectFilterOptions}
              vendors={vendors.map((v) => ({ value: v.id, label: vendorLabel(v) }))}
              employees={employees.map((e) => ({ value: e.id, label: employeeLabel(e) }))}
              isVendorApMode={isVendorApMode}
              isFeprMode={isFeprMode}
              showVendorFilter={showVendorFilter}
              showEmployeeFilter={showEmployeeFilter}
              onNavigate={navigate}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as BudgetVsActualBrowseColumnId, visible)
              }
            />
            {canRun ? (
              <FinanceListCsvExportActions
                csvHref={csvExportHref}
                excelHref={csvExcelHref}
                csvLabel={t("finance.budgetVsActual.exportCsv")}
                excelLabel={t("dashboard.personnel.hrCore.employees.import.csvExportExcelDe")}
                intro={t("finance.budgetVsActual.exportCsvHint")}
              />
            ) : null}
          </>
        }
      />

      {noLocationsForActual ? (
        <p className="text-sm text-[var(--status-warn-fg)]">
          {t("finance.budgetVsActual.noLocationsForLe")}
        </p>
      ) : null}

      {modeHintText ? (
        <div className="rounded-[5px] border border-border/60 bg-muted/20 px-3 py-2 text-sm text-muted-foreground">
          {modeHintText}
        </div>
      ) : null}

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(displayColumnIds, (id) =>
              layout.getWidth(id as BudgetVsActualBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("project") ? (
                <AppTableHead onResizeStart={resize("project")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colProject")}
                    sortActive={sortCol === "project"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("project", "asc")}
                    onSortDesc={() => setSort("project", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                    filterOptions={projectFilterOptions}
                    filterValue={browseQuery.projectId}
                    onFilterChange={(value) => navigate({ projectId: value })}
                    filterActive={Boolean(browseQuery.projectId)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("currency") ? (
                <AppTableHead onResizeStart={resize("currency")}>
                  <AppTableColumnHeader
                    title={t("finance.budgetVsActual.colCurrency")}
                    sortActive={sortCol === "currency"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("currency", "asc")}
                    onSortDesc={() => setSort("currency", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("vendor") ? (
                <AppTableHead onResizeStart={resize("vendor")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colVendor")}
                    sortActive={sortCol === "vendor"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("vendor", "asc")}
                    onSortDesc={() => setSort("vendor", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                    {...(showVendorFilter
                      ? {
                          filterOptions: vendorFilterOptions,
                          filterValue: browseQuery.vendorId,
                          onFilterChange: (value: string) => navigate({ vendorId: value }),
                          filterActive: Boolean(browseQuery.vendorId),
                        }
                      : {})}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("employee") ? (
                <AppTableHead onResizeStart={resize("employee")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colEmployee")}
                    sortActive={sortCol === "employee"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("employee", "asc")}
                    onSortDesc={() => setSort("employee", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                    {...(showEmployeeFilter
                      ? {
                          filterOptions: employeeFilterOptions,
                          filterValue: browseQuery.employeeId,
                          onFilterChange: (value: string) => navigate({ employeeId: value }),
                          filterActive: Boolean(browseQuery.employeeId),
                        }
                      : {})}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("planRevenue") ? (
                <AppTableHead onResizeStart={resize("planRevenue")}>
                  <AppTableColumnHeader
                    title={t("finance.budgetVsActual.colPlanRevenue")}
                    sortActive={sortCol === "planRevenue"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("planRevenue", "asc")}
                    onSortDesc={() => setSort("planRevenue", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                    filterOptions={scenarioFilterOptions}
                    filterValue={browseQuery.scenarioId}
                    onFilterChange={(value) => navigate({ scenarioId: value })}
                    filterActive={
                      Boolean(browseQuery.scenarioId && browseQuery.scenarioId !== defaultScenarioId)
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("planExpense") ? (
                <AppTableHead onResizeStart={resize("planExpense")}>
                  <AppTableColumnHeader
                    title={t("finance.budgetVsActual.colPlanExpense")}
                    sortActive={sortCol === "planExpense"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("planExpense", "asc")}
                    onSortDesc={() => setSort("planExpense", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {isInvoiceMode && layout.isColumnVisible("pipeline") ? (
                <AppTableHead onResizeStart={resize("pipeline")}>
                  <AppTableColumnHeader
                    title={t("finance.budgetVsActual.colPipeline")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("actual") ? (
                <AppTableHead onResizeStart={resize("actual")}>
                  <AppTableColumnHeader
                    title={actualColTitle}
                    sortActive={sortCol === "actual"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("actual", "asc")}
                    onSortDesc={() => setSort("actual", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {isInvoiceMode && layout.isColumnVisible("cashPayment") ? (
                <AppTableHead onResizeStart={resize("cashPayment")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colCashPayment")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {isInvoiceMode && layout.isColumnVisible("vendorAp") ? (
                <AppTableHead onResizeStart={resize("vendorAp")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colVendorAp")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("variance") ? (
                <AppTableHead onResizeStart={resize("variance")}>
                  <AppTableColumnHeader
                    title={varianceColTitle}
                    sortActive={sortCol === "variance"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("variance", "asc")}
                    onSortDesc={() => setSort("variance", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("variancePct") ? (
                <AppTableHead onResizeStart={resize("variancePct")}>
                  <AppTableColumnHeader
                    title={variancePctColTitle}
                    sortActive={sortCol === "variancePct"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("variancePct", "asc")}
                    onSortDesc={() => setSort("variancePct", "desc")}
                    onClearSort={() => setSort("currency", "asc")}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {showTableRows ? (
              filtered.map((row, rowIndex) => {
                const groupStart = findGroupStartIndex(filtered, rowIndex);
                const groupRows = filtered.slice(
                  groupStart,
                  groupStart + filtered[groupStart].group_row_span,
                );
                return (
                  <BudgetVsActualRowBreakdownHover
                    key={row.row_key}
                    groupRows={groupRows}
                    mode={breakdownMode}
                    periodHint={breakdownPeriodHint}
                    rowLabel={rowBreakdownLabel(row)}
                    scenarioName={activeScenarioName}
                    aiExplainEnabled={aiExplainEnabled}
                  >
                    <TableRow>
                  {layout.isColumnVisible("project") && row.show_group_cells ? (
                    <AppTableCell
                      rowSpan={row.group_row_span}
                      className={listTableNameCellCol("align-middle")}
                    >
                      <span
                        className="block truncate text-sm font-medium"
                        title={row.project_label}
                      >
                        {row.project_label}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("currency") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle">
                      <span className="font-medium">{row.currency_code}</span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("vendor") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm text-muted-foreground data-[scoped=true]:text-foreground"
                        data-scoped={row.vendor_label !== "—"}
                        title={row.vendor_label !== "—" ? row.vendor_label : undefined}
                      >
                        {row.vendor_label}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("employee") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm text-muted-foreground data-[scoped=true]:text-foreground"
                        data-scoped={row.employee_label !== "—"}
                        title={row.employee_label !== "—" ? row.employee_label : undefined}
                      >
                        {row.employee_label}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("planRevenue") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      {amountCell(row.plan_revenue_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("planExpense") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      {expenseAmountCell(row.plan_expense_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {isInvoiceMode && layout.isColumnVisible("pipeline") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      {amountCell(row.pipeline_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("actual") ? (
                    <AppTableCell className="text-center">
                      {amountCell(row.actual_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {isInvoiceMode &&
                  layout.isColumnVisible("cashPayment") &&
                  row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      {amountCell(row.cash_payment_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {isInvoiceMode &&
                  layout.isColumnVisible("vendorAp") &&
                  row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      {expenseAmountCell(row.vendor_ap_cost_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {isInvoiceMode &&
                  layout.isColumnVisible("vendorAp") &&
                  !row.show_group_cells &&
                  isVendorApMode ? (
                    <AppTableCell className="text-center">
                      {expenseAmountCell(row.vendor_ap_cost_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("variance") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      <span className="whitespace-nowrap">
                        {fmt.currency(Number(row.variance_minor), row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("variancePct") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      <span className="whitespace-nowrap">
                        {row.variance_pct != null ? `${row.variance_pct.toFixed(1)} %` : "—"}
                      </span>
                    </AppTableCell>
                  ) : null}
                    </TableRow>
                  </BudgetVsActualRowBreakdownHover>
                );
              })
            ) : (
              <AppTableEmptyRow colSpan={displayColumnIds.length}>{emptyMessage}</AppTableEmptyRow>
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {periodMeta ? (
          <>
            {periodMeta}
            {isInvoiceMode ? (
              <span className="block mt-1 text-muted-foreground">
                {t("finance.budgetVsActual.planColumnHint")}
              </span>
            ) : varianceFooterText ? (
              <span className="block mt-1 text-muted-foreground">{varianceFooterText}</span>
            ) : null}
          </>
        ) : (
          t("finance.budgetVsActual.varianceFormulaNote")
        )}
      </p>
    </ListBrowsePageFrame>
  );
}

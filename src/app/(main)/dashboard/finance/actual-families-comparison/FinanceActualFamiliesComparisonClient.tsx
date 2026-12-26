"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { ActualFamiliesScopePopover } from "@/components/finance/ActualFamiliesScopePopover";
import { ActualFamiliesRowBreakdownHover } from "@/components/finance/ActualFamiliesRowBreakdownHover";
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
import type { ActualFamiliesDetailRow } from "@/lib/finance/actual-families-detail-rows";
import {
  actualFamiliesGroupKey,
  computeActualFamiliesCurrencyTotals,
  computeActualFamiliesGroupNetMinor,
} from "@/lib/finance/actual-families-totals";
import type { PlanBudgetScenarioRow } from "@/lib/finance/plan-budget-scenarios-service";
import { AFC_NET_TOTAL_SURFACE_CLASS } from "@/lib/finance/actual-families-ui-patterns";
import {
  useActualFamiliesBrowseLayout,
  type ActualFamiliesBrowseColumnId,
} from "@/lib/finance/use-actual-families-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import {
  buildActualFamiliesHref,
  actualFamiliesFiltersActive,
  sortActualFamiliesRows,
  type ActualFamiliesBrowseQuery,
  type ActualFamiliesSortColumn,
} from "./_lib/actual-families-client-query";

type ProjectOption = { id: string; code: string | null; name: string | null };
type LegalEntityOption = { id: string; name: string | null };
type VendorOption = { id: string; name: string | null; vendor_number: string | null };
type EmployeeOption = { id: string; first_name: string | null; last_name: string | null };

type Props = {
  rows: ActualFamiliesDetailRow[];
  scenarios: PlanBudgetScenarioRow[];
  projects: ProjectOption[];
  legalEntities: LegalEntityOption[];
  vendors: VendorOption[];
  employees: EmployeeOption[];
  browseQuery: ActualFamiliesBrowseQuery;
  defaultScenarioId: string;
  defaultMonth: string;
  availableMonths: string[];
  canRun: boolean;
  hasRows: boolean;
  hasScenarios: boolean;
  noLocationsForInvoiceCash: boolean;
  periodStart: string | null;
  periodEndExclusive: string | null;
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

function findGroupStartIndex(rows: ActualFamiliesDetailRow[], index: number): number {
  for (let i = index; i >= 0; i -= 1) {
    if (rows[i].show_group_cells) return i;
  }
  return index;
}

function rowBreakdownLabel(row: ActualFamiliesDetailRow): string {
  return [
    row.project_label,
    row.currency_code,
    row.vendor_label !== "—" ? row.vendor_label : null,
    row.employee_label !== "—" ? row.employee_label : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function FinanceActualFamiliesComparisonClient({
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
  noLocationsForInvoiceCash,
  periodStart,
  periodEndExclusive,
  csvExportHref,
  aiExplainEnabled = false,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [sortCol, setSortCol] = useState<ActualFamiliesSortColumn>("project");
  const [sortOrder, setSortOrder] = useState<TableSortOrder>("asc");

  const setSort = (column: ActualFamiliesSortColumn, order: TableSortOrder) => {
    setSortCol(column);
    setSortOrder(order);
  };

  const layout = useActualFamiliesBrowseLayout(t);
  const resize = (id: ActualFamiliesBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const visibleColumnIds = layout.visibleColumnIds as ActualFamiliesBrowseColumnId[];

  const tableMinWidth = useMemo(
    () => visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [visibleColumnIds, layout],
  );

  const tableFiltersActive = actualFamiliesFiltersActive(
    browseQuery,
    defaultMonth,
    defaultScenarioId,
  );
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  const showVendorFilter = vendors.length > 0;
  const showEmployeeFilter = employees.length > 0;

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

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = !q
      ? rows
      : rows.filter((r) =>
          [r.project_label, r.currency_code, r.vendor_label, r.employee_label].some((part) =>
            part.toLowerCase().includes(q),
          ),
        );
    return sortActualFamiliesRows(base, sortCol, sortOrder);
  }, [rows, query, sortCol, sortOrder]);

  function navigate(next: Partial<ActualFamiliesBrowseQuery>) {
    const merged = { ...browseQuery, ...next };
    router.push(buildActualFamiliesHref(merged));
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    router.push(
      buildActualFamiliesHref({
        month: defaultMonth,
        monthTo: defaultMonth,
        legalEntityId: "",
        projectId: "",
        scenarioId: defaultScenarioId,
        vendorId: "",
        employeeId: "",
      }),
    );
  }

  const breakdownPeriodHint =
    browseQuery.monthTo !== browseQuery.month
      ? t("finance.actualFamiliesComparison.breakdownPeriodRange", {
          from: browseQuery.month,
          to: browseQuery.monthTo,
        })
      : t("finance.actualFamiliesComparison.breakdownPeriodSingle", {
          month: browseQuery.month,
        });

  const activeScenarioName = useMemo(() => {
    const scenario = scenarios.find((s) => s.id === browseQuery.scenarioId);
    return scenario?.name ?? null;
  }, [scenarios, browseQuery.scenarioId]);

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

  const legalEntityOptions = useMemo(
    () => [
      { value: "", label: t("finance.budgetVsActual.selectPlaceholder") },
      ...legalEntities.map((le) => ({ value: le.id, label: le.name ?? le.id })),
    ],
    [legalEntities, t],
  );

  const projectFilterOptions = useMemo(
    () => [
      { value: "", label: t("finance.actualFamiliesComparison.filterAllProjects") },
      ...projects.map((p) => ({ value: p.id, label: projectLabel(p) })),
    ],
    [projects, t],
  );

  const emptyMessage = useMemo(() => {
    if (!hasScenarios) return t("finance.budgetVsActual.noScenarios");
    if (!canRun) return t("finance.budgetVsActual.emptySelectLe");
    if (!hasRows) return t("finance.actualFamiliesComparison.emptyNoData");
    if (query.trim() && filtered.length === 0) return t("common.noResults");
    return null;
  }, [hasScenarios, canRun, hasRows, query, filtered.length, t]);

  const showTableRows = emptyMessage === null && filtered.length > 0;

  const groupNetByKey = useMemo(() => {
    const byGroup = new Map<string, ActualFamiliesDetailRow[]>();
    for (const r of filtered) {
      const gk = actualFamiliesGroupKey(r);
      const group = byGroup.get(gk) ?? [];
      group.push(r);
      byGroup.set(gk, group);
    }
    const nets = new Map<string, bigint>();
    for (const [gk, groupRows] of byGroup) {
      nets.set(gk, computeActualFamiliesGroupNetMinor(groupRows));
    }
    return nets;
  }, [filtered]);

  const currencyTotals = useMemo(
    () => (showTableRows ? computeActualFamiliesCurrencyTotals(filtered) : []),
    [filtered, showTableRows],
  );

  const csvExcelHref = `${csvExportHref}${csvExportHref.includes("?") ? "&" : "?"}format=excel-de`;

  const EXPENSE_AMOUNT_CLASS = "text-[var(--status-bad-fg)]";

  function amountCell(minor: bigint, currency: string) {
    return minor !== BigInt(0) ? fmt.currency(Number(minor), currency) : "—";
  }

  function expenseAmountCell(minor: bigint, currency: string) {
    if (minor === BigInt(0)) return "—";
    return (
      <span className={`whitespace-nowrap tabular-nums ${EXPENSE_AMOUNT_CLASS}`}>
        −{fmt.currency(Number(minor), currency)}
      </span>
    );
  }

  function signedNetAmountCell(minor: bigint, currency: string) {
    if (minor === BigInt(0)) return "—";
    if (minor < BigInt(0)) {
      return (
        <span className={`whitespace-nowrap tabular-nums ${EXPENSE_AMOUNT_CLASS}`}>
          −{fmt.currency(Number(-minor), currency)}
        </span>
      );
    }
    return (
      <span className="whitespace-nowrap tabular-nums">
        {fmt.currency(Number(minor), currency)}
      </span>
    );
  }

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.actualFamiliesComparison.pageTitle")}
        searchId="finance-actual-families-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ActualFamiliesScopePopover
              browseQuery={browseQuery}
              filtersActive={tableFiltersActive}
              availableMonths={availableMonths}
              scenarioFilterOptions={scenarioFilterOptions}
              legalEntityOptions={legalEntityOptions}
              projectFilterOptions={projectFilterOptions}
              vendors={vendors.map((v) => ({ value: v.id, label: vendorLabel(v) }))}
              employees={employees.map((e) => ({ value: e.id, label: employeeLabel(e) }))}
              showVendorFilter={showVendorFilter}
              showEmployeeFilter={showEmployeeFilter}
              onNavigate={navigate}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as ActualFamiliesBrowseColumnId, visible)
              }
            />
            {canRun ? (
              <FinanceListCsvExportActions
                csvHref={csvExportHref}
                excelHref={csvExcelHref}
                csvLabel={t("finance.actualFamiliesComparison.exportCsv")}
                excelLabel={t("dashboard.personnel.hrCore.employees.import.csvExportExcelDe")}
                intro={t("finance.actualFamiliesComparison.exportCsvHint")}
              />
            ) : null}
          </>
        }
      />

      {noLocationsForInvoiceCash ? (
        <p className="text-sm text-[var(--status-warn-fg)]">
          {t("finance.budgetVsActual.noLocationsForLe")}
        </p>
      ) : null}

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(visibleColumnIds, (id) =>
              layout.getWidth(id as ActualFamiliesBrowseColumnId),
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
                    onClearSort={() => setSort("project", "asc")}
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
                    onClearSort={() => setSort("project", "asc")}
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
                    onClearSort={() => setSort("project", "asc")}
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
                    onClearSort={() => setSort("project", "asc")}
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
              {layout.isColumnVisible("plan") ? (
                <AppTableHead onResizeStart={resize("plan")}>
                  <AppTableColumnHeader
                    title={t("finance.budgetVsActual.colPlan")}
                    sortActive={sortCol === "plan"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("plan", "asc")}
                    onSortDesc={() => setSort("plan", "desc")}
                    onClearSort={() => setSort("project", "asc")}
                    filterOptions={scenarioFilterOptions}
                    filterValue={browseQuery.scenarioId}
                    onFilterChange={(value) => navigate({ scenarioId: value })}
                    filterActive={
                      Boolean(browseQuery.scenarioId && browseQuery.scenarioId !== defaultScenarioId)
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("invoicePipeline") ? (
                <AppTableHead onResizeStart={resize("invoicePipeline")}>
                  <AppTableColumnHeader
                    title={t("finance.budgetVsActual.colPipeline")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("invoiceIssued") ? (
                <AppTableHead onResizeStart={resize("invoiceIssued")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colInvoiceIssued")}
                    sortActive={sortCol === "invoiceIssued"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("invoiceIssued", "asc")}
                    onSortDesc={() => setSort("invoiceIssued", "desc")}
                    onClearSort={() => setSort("project", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("cashPayment") ? (
                <AppTableHead onResizeStart={resize("cashPayment")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colCashPayment")}
                    sortActive={sortCol === "cashPayment"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("cashPayment", "asc")}
                    onSortDesc={() => setSort("cashPayment", "desc")}
                    onClearSort={() => setSort("project", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("vendorAp") ? (
                <AppTableHead onResizeStart={resize("vendorAp")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colVendorAp")}
                    sortActive={sortCol === "vendorAp"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("vendorAp", "asc")}
                    onSortDesc={() => setSort("vendorAp", "desc")}
                    onClearSort={() => setSort("project", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("fepr") ? (
                <AppTableHead onResizeStart={resize("fepr")}>
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colFepr")}
                    sortActive={sortCol === "fepr"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("fepr", "asc")}
                    onSortDesc={() => setSort("fepr", "desc")}
                    onClearSort={() => setSort("project", "asc")}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("netTotal") ? (
                <AppTableHead
                  onResizeStart={resize("netTotal")}
                  className={AFC_NET_TOTAL_SURFACE_CLASS}
                >
                  <AppTableColumnHeader
                    title={t("finance.actualFamiliesComparison.colNetTotal")}
                    sortable={false}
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
                  <ActualFamiliesRowBreakdownHover
                    key={row.row_key}
                    groupRows={groupRows}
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
                      <span className="block truncate text-sm font-medium" title={row.project_label}>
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
                  {layout.isColumnVisible("plan") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      <span className="whitespace-nowrap">
                        {amountCell(row.plan_minor, row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("invoicePipeline") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      <span className="whitespace-nowrap">
                        {amountCell(row.invoice_pipeline_minor, row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("invoiceIssued") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      <span className="whitespace-nowrap">
                        {amountCell(row.invoice_issued_actual_minor, row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("cashPayment") && row.show_group_cells ? (
                    <AppTableCell rowSpan={row.group_row_span} className="align-middle text-center">
                      <span className="whitespace-nowrap">
                        {amountCell(row.cash_payment_actual_minor, row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("vendorAp") ? (
                    <AppTableCell className="text-center">
                      {expenseAmountCell(row.vendor_ap_cost_actual_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("fepr") &&
                  (row.show_group_cells || row.vendor_label === "—") ? (
                    <AppTableCell
                      rowSpan={
                        row.show_group_cells && row.vendor_label !== "—"
                          ? row.group_row_span
                          : undefined
                      }
                      className={
                        row.show_group_cells && row.vendor_label !== "—"
                          ? "align-middle text-center"
                          : "text-center"
                      }
                    >
                      {expenseAmountCell(row.employee_payment_run_actual_minor, row.currency_code)}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("netTotal") && row.show_group_cells ? (
                    <AppTableCell
                      rowSpan={row.group_row_span}
                      className={cn(
                        "align-middle text-center",
                        AFC_NET_TOTAL_SURFACE_CLASS,
                      )}
                    >
                      {signedNetAmountCell(
                        groupNetByKey.get(actualFamiliesGroupKey(row)) ?? BigInt(0),
                        row.currency_code,
                      )}
                    </AppTableCell>
                  ) : null}
                    </TableRow>
                  </ActualFamiliesRowBreakdownHover>
                );
              })
            ) : (
              <AppTableEmptyRow colSpan={visibleColumnIds.length}>{emptyMessage}</AppTableEmptyRow>
            )}
            {showTableRows
              ? currencyTotals.map((tot) => (
                  <TableRow
                    key={`total-${tot.currency_code}`}
                    className={cn(
                      "border-t-2 border-border font-semibold",
                      AFC_NET_TOTAL_SURFACE_CLASS,
                    )}
                  >
                    {layout.isColumnVisible("project") ? (
                      <AppTableCell className={listTableNameCellCol()}>
                        <span className="text-sm font-semibold">
                          {t("finance.actualFamiliesComparison.rowTotalLabel")}
                        </span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("currency") ? (
                      <AppTableCell>
                        <span className="font-semibold">{tot.currency_code}</span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("vendor") ? (
                      <AppTableCell>
                        <span className="text-muted-foreground">—</span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("employee") ? (
                      <AppTableCell>
                        <span className="text-muted-foreground">—</span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("plan") ? (
                      <AppTableCell className="text-center">
                        <span className="whitespace-nowrap tabular-nums">
                          {amountCell(tot.plan_minor, tot.currency_code)}
                        </span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("invoicePipeline") ? (
                      <AppTableCell className="text-center">
                        <span className="whitespace-nowrap tabular-nums">
                          {amountCell(tot.invoice_pipeline_minor, tot.currency_code)}
                        </span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("invoiceIssued") ? (
                      <AppTableCell className="text-center">
                        <span className="whitespace-nowrap tabular-nums">
                          {amountCell(tot.invoice_issued_actual_minor, tot.currency_code)}
                        </span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("cashPayment") ? (
                      <AppTableCell className="text-center">
                        <span className="whitespace-nowrap tabular-nums">
                          {amountCell(tot.cash_payment_actual_minor, tot.currency_code)}
                        </span>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("vendorAp") ? (
                      <AppTableCell className="text-center">
                        {expenseAmountCell(tot.vendor_ap_cost_actual_minor, tot.currency_code)}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("fepr") ? (
                      <AppTableCell className="text-center">
                        {expenseAmountCell(
                          tot.employee_payment_run_actual_minor,
                          tot.currency_code,
                        )}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("netTotal") ? (
                      <AppTableCell
                        className={cn("text-center", AFC_NET_TOTAL_SURFACE_CLASS)}
                      >
                        {signedNetAmountCell(tot.net_total_minor, tot.currency_code)}
                      </AppTableCell>
                    ) : null}
                  </TableRow>
                ))
              : null}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {periodStart && periodEndExclusive ? (
          <>
            {t("finance.actualFamiliesComparison.periodMeta", {
              start: periodStart,
              end: periodEndExclusive,
            })}
            <span className="block mt-1 text-muted-foreground">
              {t("finance.actualFamiliesComparison.planNetColumnHint")}
            </span>
            <span className="block mt-1 text-muted-foreground">
              {t("finance.actualFamiliesComparison.nonAdditiveWarning")}
            </span>
            {browseQuery.projectId ? (
              <span className="block mt-1 text-muted-foreground">
                {t("finance.actualFamiliesComparison.fpav1SideBySideProjectScopeHint")}
              </span>
            ) : null}
          </>
        ) : null}
      </p>
    </ListBrowsePageFrame>
  );
}

"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { Pencil, Trash2, Sparkles } from "lucide-react";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { PlanBudgetLineCreateDialog } from "@/components/finance/PlanBudgetLineCreateDialog";
import { PlanBudgetScenarioCreateDialog } from "@/components/finance/PlanBudgetScenarioCreateDialog";
import { PlanBudgetScopePopover } from "@/components/finance/PlanBudgetScopePopover";
import { FinanceListCsvExportActions } from "@/components/finance/FinanceListCsvExportActions";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS, LIST_BROWSE_SHELL_HEADER_PRIMARY_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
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
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import type { PlanBudgetLineWithLabels } from "@/lib/finance/plan-budget-lines-service";
import type { PlanBudgetScenarioRow } from "@/lib/finance/plan-budget-scenarios-service";
import {
  PLAN_BUDGET_BVA_MODE_VALUES,
} from "@/lib/finance/plan-budget-ui-patterns";
import {
  usePlanBudgetBrowseLayout,
  type PlanBudgetBrowseColumnId,
} from "@/lib/finance/use-plan-budget-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { deletePlanBudgetLineAction } from "./actions";
import { useAiChatBridge } from "@/lib/ai/ai-chat-bridge-context";
import { buildPlanBudgetRowAiContext } from "@/lib/finance/finance-row-ai-context";
import { periodStartToYearMonth } from "@/lib/finance/month-picker-options";
import {
  filterPlanBudgetRows,
  planBudgetFiltersActive,
  sortPlanBudgetRows,
  type PlanBudgetBrowseQuery,
} from "./_lib/plan-budget-client-query";

type ProjectOption = { id: string; code: string | null; name: string | null };
type LegalEntityOption = { id: string; name: string | null };
type CostCenterOption = { id: string; code: string | null; name: string | null };

type Props = {
  lines: PlanBudgetLineWithLabels[];
  scenarios: PlanBudgetScenarioRow[];
  projects: ProjectOption[];
  legalEntities: LegalEntityOption[];
  costCenters: CostCenterOption[];
  browseQuery: PlanBudgetBrowseQuery;
  defaultScenarioId: string;
  defaultYearMonth: string;
  availableMonths: string[];
  canWrite: boolean;
  hasScenarios: boolean;
  csvExportHref: string;
  aiExplainEnabled?: boolean;
};

function projectLabel(p: ProjectOption) {
  return [p.code, p.name].filter(Boolean).join(" · ");
}

export function FinancePlanBudgetClient({
  lines,
  scenarios,
  projects,
  legalEntities,
  costCenters,
  browseQuery,
  defaultScenarioId,
  defaultYearMonth,
  availableMonths,
  canWrite,
  hasScenarios,
  csvExportHref,
  aiExplainEnabled = false,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const { explainFinanceRow } = useAiChatBridge();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [lineCreateOpen, setLineCreateOpen] = useState(false);
  const [editingLine, setEditingLine] = useState<PlanBudgetLineWithLabels | null>(null);
  const [scenarioCreateOpen, setScenarioCreateOpen] = useState(false);

  const lineFormOpen = lineCreateOpen || editingLine !== null;
  const closeLineForm = () => {
    setLineCreateOpen(false);
    setEditingLine(null);
  };

  const layout = usePlanBudgetBrowseLayout(t);
  const resize = (id: PlanBudgetBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const showActions = canWrite && layout.isColumnVisible("actions");
  const showActionsColumn =
    (canWrite || aiExplainEnabled) && layout.isColumnVisible("actions");

  const visibleColumnIds = useMemo(() => {
    const ids = layout.visibleColumnIds.filter(
      (id) => id !== "actions" || canWrite || aiExplainEnabled,
    );
    return ids as PlanBudgetBrowseColumnId[];
  }, [layout.visibleColumnIds, canWrite, aiExplainEnabled]);

  const tableMinWidth = useMemo(
    () => visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [visibleColumnIds, layout],
  );

  const bvaModeLabels = useMemo(
    () =>
      Object.fromEntries(
        PLAN_BUDGET_BVA_MODE_VALUES.map((mode) => [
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
    const searched = filterPlanBudgetRows(lines, query);
    return sortPlanBudgetRows(searched, browseQuery.sort, browseQuery.order);
  }, [lines, query, browseQuery.sort, browseQuery.order]);

  const tableFiltersActive = planBudgetFiltersActive(browseQuery, defaultScenarioId);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function navigate(next: Partial<PlanBudgetBrowseQuery>) {
    const params = new URLSearchParams();
    const merged = { ...browseQuery, ...next };
    if (merged.scenarioId && merged.scenarioId !== defaultScenarioId) {
      params.set("scenarioId", merged.scenarioId);
    }
    if (merged.projectId) params.set("projectId", merged.projectId);
    if (merged.monthFrom) params.set("monthFrom", merged.monthFrom);
    if (merged.monthTo && merged.monthTo !== merged.monthFrom) {
      params.set("monthTo", merged.monthTo);
    }
    if (merged.bvaMode && merged.bvaMode !== "invoice") params.set("bvaMode", merged.bvaMode);
    if (merged.sort && merged.sort !== "period") params.set("sort", merged.sort);
    if (merged.order && merged.order !== "desc") params.set("order", merged.order);
    const qs = params.toString();
    router.push(qs ? `${Routes.finance.planBudget}?${qs}` : Routes.finance.planBudget);
  }

  function resetBrowseFilters() {
    clearListSearchQuery();
    router.push(Routes.finance.planBudget);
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
      { value: "", label: t("finance.planBudget.filterAllProjects") },
      ...projects.map((p) => ({ value: p.id, label: projectLabel(p) })),
    ],
    [projects, t],
  );

  const bvaModeFilterActive = browseQuery.bvaMode !== "invoice" && browseQuery.bvaMode !== "";
  const scopeFiltersActive = Boolean(browseQuery.monthFrom) || bvaModeFilterActive;

  const csvExcelHref = `${csvExportHref}${csvExportHref.includes("?") ? "&" : "?"}format=excel-de`;

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.planBudget.pageTitle")}
        searchId="finance-plan-budget-search"
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        trailing={
          canWrite ? (
            <div className="flex shrink-0 items-center gap-2">
              {hasScenarios ? (
                <BrowseHeaderPrimaryButton
                  type="button"
                  variant="outline"
                  size="sm"
                  className={LIST_BROWSE_SHELL_HEADER_PRIMARY_BUTTON_CLASS}
                  onClick={() => setLineCreateOpen(true)}
                  label={t("finance.planBudget.formSectionTitle")}
                  shortLabel={t("common.newShort")}
                />
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={LIST_BROWSE_SHELL_HEADER_BUTTON_CLASS}
                onClick={() => setScenarioCreateOpen(true)}
              >
                {t("finance.planBudget.scenarioSectionTitle")}
              </Button>
            </div>
          ) : null
        }
        toolbarEnd={
          <>
            <PlanBudgetScopePopover
              monthFrom={browseQuery.monthFrom}
              monthTo={browseQuery.monthTo || browseQuery.monthFrom}
              bvaMode={browseQuery.bvaMode}
              bvaModeLabels={bvaModeLabels}
              filtersActive={scopeFiltersActive}
              availableMonths={availableMonths}
              onMonthFromChange={(month) =>
                navigate({
                  monthFrom: month,
                  monthTo:
                    !browseQuery.monthTo || month > browseQuery.monthTo ? month : browseQuery.monthTo,
                })
              }
              onMonthToChange={(monthTo) =>
                navigate({
                  monthTo,
                  monthFrom:
                    !browseQuery.monthFrom || monthTo < browseQuery.monthFrom
                      ? monthTo
                      : browseQuery.monthFrom,
                })
              }
              onBvaModeChange={(mode) =>
                navigate({ bvaMode: (mode as PlanBudgetBrowseQuery["bvaMode"]) || "invoice" })
              }
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as PlanBudgetBrowseColumnId, visible)
              }
            />
            {hasScenarios ? (
              <FinanceListCsvExportActions
                csvHref={csvExportHref}
                excelHref={csvExcelHref}
                csvLabel={t("finance.planBudget.exportCsv")}
                excelLabel={t("dashboard.personnel.hrCore.employees.import.csvExportExcelDe")}
                intro={t("finance.planBudget.exportCsvHint")}
              />
            ) : null}
          </>
        }
      />

      {!canWrite ? (
        <p className="shrink-0 text-sm text-[var(--status-warn-fg)]">
          {t("finance.planBudget.readOnlyHint")}
        </p>
      ) : null}

      <p className="shrink-0 text-xs text-muted-foreground">
        {t("finance.planBudget.footerDeferred")}
      </p>

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(visibleColumnIds, (id) =>
              layout.getWidth(id as PlanBudgetBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("scenario") ? (
                <AppTableHead onResizeStart={resize("scenario")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colScenario")}
                    sortable={false}
                    filterOptions={scenarioFilterOptions}
                    filterValue={browseQuery.scenarioId}
                    onFilterChange={(value) => navigate({ scenarioId: value })}
                    filterActive={
                      Boolean(browseQuery.scenarioId && browseQuery.scenarioId !== defaultScenarioId)
                    }
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("period") ? (
                <AppTableHead onResizeStart={resize("period")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colPeriod")}
                    sortActive={browseQuery.sort === "period"}
                    sortOrder={browseQuery.order}
                    onSortAsc={() => navigate({ sort: "period", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "period", order: "desc" })}
                    onClearSort={() => navigate({ sort: "period", order: "desc" })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("legalEntity") ? (
                <AppTableHead onResizeStart={resize("legalEntity")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colLegalEntity")}
                    sortActive={browseQuery.sort === "legalEntity"}
                    sortOrder={browseQuery.order}
                    onSortAsc={() => navigate({ sort: "legalEntity", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "legalEntity", order: "desc" })}
                    onClearSort={() => navigate({ sort: "period", order: "desc" })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("project") ? (
                <AppTableHead onResizeStart={resize("project")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colProject")}
                    sortable={false}
                    filterOptions={projectFilterOptions}
                    filterValue={browseQuery.projectId}
                    onFilterChange={(value) => navigate({ projectId: value })}
                    filterActive={Boolean(browseQuery.projectId)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("costCenter") ? (
                <AppTableHead onResizeStart={resize("costCenter")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colCostCenter")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("amount") ? (
                <AppTableHead onResizeStart={resize("amount")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colAmount")}
                    sortActive={browseQuery.sort === "amount"}
                    sortOrder={browseQuery.order}
                    onSortAsc={() => navigate({ sort: "amount", order: "asc" })}
                    onSortDesc={() => navigate({ sort: "amount", order: "desc" })}
                    onClearSort={() => navigate({ sort: "period", order: "desc" })}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("remark") ? (
                <AppTableHead onResizeStart={resize("remark")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colRemark")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {showActionsColumn ? (
                <AppTableHead onResizeStart={resize("actions")}>
                  <AppTableColumnHeader
                    title={t("finance.planBudget.colActions")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={visibleColumnIds.length}>
                {!hasScenarios
                  ? t("finance.planBudget.noScenarios")
                  : t("finance.planBudget.empty")}
              </AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const rowActions: ListTableRowAction[] = [
                  ...(aiExplainEnabled
                    ? [
                        {
                          id: "ai-explain",
                          label: t("finance.aiExplain.button"),
                          icon: <Sparkles className="size-4" aria-hidden />,
                          onSelect: () => {
                            const periodLabel =
                              periodStartToYearMonth(row.period_start) ?? row.period_start.slice(0, 7);
                            const ctx = buildPlanBudgetRowAiContext({
                              row,
                              formattedAmount: fmt.currency(row.plan_amount_minor, row.currency_code),
                              periodLabel,
                              bvaModeLabel: bvaModeLabels[browseQuery.bvaMode || "invoice"],
                            });
                            explainFinanceRow(
                              ctx,
                              t("finance.aiExplain.userPrompt", { label: ctx.rowLabel }),
                            );
                          },
                        },
                      ]
                    : []),
                  ...(showActions
                    ? [
                        {
                          id: "edit",
                          label: t("common.edit"),
                          icon: <Pencil className="size-4" aria-hidden />,
                          onSelect: () => setEditingLine(row),
                        },
                        {
                          id: "delete",
                          label: t("finance.planBudget.actionDelete"),
                          icon: <Trash2 className="size-4" aria-hidden />,
                          onSelect: () => {
                            const fd = new FormData();
                            fd.set("id", row.id);
                            fd.set("scenario_id", browseQuery.scenarioId);
                            void deletePlanBudgetLineAction(fd);
                          },
                          variant: "destructive" as const,
                          separatorBefore: true,
                        },
                      ]
                    : []),
                ];

                return (
                <AppTableContextRow key={row.id} contextMenuActions={rowActions}>
                  {layout.isColumnVisible("scenario") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm"
                        title={row.scenario_name ?? row.scenario_id}
                      >
                        {row.scenario_name ?? row.scenario_id}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("period") ? (
                    <AppTableCell>
                      <span className="text-sm whitespace-nowrap">{row.period_start}</span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("legalEntity") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm"
                        title={row.legal_entity_name ?? row.legal_entity_id}
                      >
                        {row.legal_entity_name ?? row.legal_entity_id}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("project") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm text-muted-foreground data-[scoped=true]:text-foreground"
                        data-scoped={Boolean(row.project_label?.trim())}
                        title={row.project_label?.trim() ? row.project_label : undefined}
                      >
                        {row.project_label?.trim() ? row.project_label : "—"}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("costCenter") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm text-muted-foreground data-[scoped=true]:text-foreground"
                        data-scoped={Boolean(row.cost_center_label?.trim())}
                        title={row.cost_center_label?.trim() ? row.cost_center_label : undefined}
                      >
                        {row.cost_center_label?.trim() ? row.cost_center_label : "—"}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("amount") ? (
                    <AppTableCell>
                      <span className="text-sm font-medium whitespace-nowrap">
                        {fmt.currency(row.plan_amount_minor, row.currency_code)}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("remark") ? (
                    <AppTableCell className={listTableNameCellCol()}>
                      <span
                        className="block truncate text-sm text-muted-foreground data-[scoped=true]:text-foreground"
                        data-scoped={Boolean(row.notes?.trim())}
                        title={row.notes?.trim() ? row.notes : undefined}
                      >
                        {row.notes?.trim() ? row.notes : "—"}
                      </span>
                    </AppTableCell>
                  ) : null}
                  {showActionsColumn ? (
                    <AppTableCell>
                      <div className="flex items-center gap-1">
                        {aiExplainEnabled ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={t("finance.aiExplain.button")}
                            onClick={() => {
                              const periodLabel =
                                periodStartToYearMonth(row.period_start) ?? row.period_start.slice(0, 7);
                              const ctx = buildPlanBudgetRowAiContext({
                                row,
                                formattedAmount: fmt.currency(
                                  row.plan_amount_minor,
                                  row.currency_code,
                                ),
                                periodLabel,
                                bvaModeLabel:
                                  bvaModeLabels[browseQuery.bvaMode || "invoice"],
                              });
                              explainFinanceRow(
                                ctx,
                                t("finance.aiExplain.userPrompt", { label: ctx.rowLabel }),
                              );
                            }}
                          >
                            <Sparkles className="size-4" aria-hidden />
                          </Button>
                        ) : null}
                        {showActions ? (
                          <>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("common.edit")}
                          onClick={() => setEditingLine(row)}
                        >
                          <Pencil className="size-4" aria-hidden />
                        </Button>
                        <form action={deletePlanBudgetLineAction}>
                          <input type="hidden" name="id" value={row.id} />
                          <input type="hidden" name="scenario_id" value={browseQuery.scenarioId} />
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon-sm"
                            className="text-destructive"
                            aria-label={t("finance.planBudget.actionDelete")}
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </Button>
                        </form>
                          </>
                        ) : null}
                      </div>
                    </AppTableCell>
                  ) : null}
                </AppTableContextRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {t("finance.planBudget.countFormat", { count: filtered.length })}
      </p>

      {canWrite && hasScenarios ? (
        <PlanBudgetLineCreateDialog
          open={lineFormOpen}
          onOpenChange={(next) => {
            if (!next) closeLineForm();
          }}
          line={editingLine}
          scenarioId={browseQuery.scenarioId}
          defaultYearMonth={defaultYearMonth}
          legalEntities={legalEntities}
          projects={projects}
          costCenters={costCenters}
        />
      ) : null}

      {canWrite ? (
        <PlanBudgetScenarioCreateDialog
          open={scenarioCreateOpen}
          onOpenChange={setScenarioCreateOpen}
        />
      ) : null}
    </ListBrowsePageFrame>
  );
}

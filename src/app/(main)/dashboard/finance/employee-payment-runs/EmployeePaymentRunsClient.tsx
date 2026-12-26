"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CircleHelp, CheckCircle2, CircleOff, ExternalLink, FileText, Users } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { EmployeePaymentRunsScopePopover } from "@/components/finance/EmployeePaymentRunsScopePopover";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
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
import { FinanceDocumentDateRangeTableHeader } from "@/components/finance/FinanceDocumentTableHeaders";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { buttonClasses } from "@/components/ui/button-classes";
import { useT } from "@/i18n/useT";
import type {
  EmployeePaymentRunListFilters,
  EmployeePaymentRunStatus,
  EmployeePaymentRunWithItems,
} from "@/lib/finance/employee-payment-run-read-model";
import {
  buildEmployeePaymentRunListHref,
  hasActiveEmployeePaymentRunListFilters,
} from "@/lib/finance/employee-payment-run-list-filters";
import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import type { EmployeePaymentRunListSummary } from "@/lib/finance/employee-payment-run-reporting";
import { buildEmployeePaymentRunListSummary } from "@/lib/finance/employee-payment-run-reporting";
import { feprListProjectTransparencyI18n } from "@/lib/finance/employee-payment-run-list-project-transparency";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";
import { OVERVIEW_KPI_STRIP_CLASS } from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

const ALL_STATUSES: readonly EmployeePaymentRunStatus[] = [
  "draft",
  "prepared",
  "posted_exported",
  "completed",
  "voided",
];

const COLUMN_IDS = ["runNumber", "legalEntity", "status", "period", "itemCount", "projectLines", "action"] as const;
const COL_WIDTHS: Record<(typeof COLUMN_IDS)[number], number> = {
  runNumber: 120,
  legalEntity: 160,
  status: 140,
  period: 200,
  itemCount: 88,
  projectLines: 200,
  action: 96,
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4";

type SelectOption = { value: string; label: string };

type Props = {
  runs: readonly EmployeePaymentRunWithItems[];
  filters: EmployeePaymentRunListFilters;
  loadError: string | null;
  listErr: string | null;
  filterErrKey: "invalid_covered_period" | "invalid_payment_period" | null;
  hasActiveFilters: boolean;
  summary: EmployeePaymentRunListSummary | null;
  legalEntityOptions: SelectOption[];
  employeeOptions: SelectOption[];
  canWrite: boolean;
};

function runStatusLabelKey(s: EmployeePaymentRunStatus): string {
  return `finance.fepr2.status_${s}`;
}

function scopeFiltersActive(f: EmployeePaymentRunListFilters): boolean {
  return Boolean(
    f.covered_from || f.covered_to || f.payment_from || f.payment_to || f.employee_id,
  );
}

function formatRunProjectLineTransparency(
  t: (key: string, values?: Record<string, string | number>) => string,
  run: EmployeePaymentRunWithItems,
): string {
  const tip = feprListProjectTransparencyI18n(run.items);
  if (tip.key === "finance.fepr4.listProjectLinesEmpty") {
    return t(tip.key);
  }
  return t(tip.key, tip.params as Record<string, string | number>);
}

export function EmployeePaymentRunsClient({
  runs,
  filters,
  loadError,
  listErr,
  filterErrKey,
  hasActiveFilters,
  summary,
  legalEntityOptions,
  employeeOptions,
  canWrite,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchDraft = useListSearchQuery();
  const [itemCountFilter, setItemCountFilter] = useState("");

  const browseFiltersActive =
    hasActiveEmployeePaymentRunListFilters(filters) || itemCountFilter.trim() !== "";

  function navigate(next: Partial<EmployeePaymentRunListFilters>) {
    router.push(buildEmployeePaymentRunListHref({ ...filters, ...next }));
  }

  function resetFilters() {
    setItemCountFilter("");
    router.push(Routes.finance.employeePaymentRuns);
  }

  const displayRuns = useMemo(() => {
    const q = itemCountFilter.trim();
    if (!q) return runs;
    return runs.filter((run) => String(run.items.length).includes(q));
  }, [runs, itemCountFilter]);

  const statusFilterOptions = useMemo(
    () => [
      { value: "", label: t("finance.fepr4.filterStatusAll") },
      ...ALL_STATUSES.map((s) => ({ value: s, label: t(runStatusLabelKey(s)) })),
    ],
    [t],
  );

  const legalEntityFilterOptions = useMemo(
    () => [{ value: "", label: t("finance.fepr4.filterLegalEntityAll") }, ...legalEntityOptions],
    [legalEntityOptions, t],
  );

  const employeeFilterOptions = useMemo(
    () => [{ value: "", label: t("finance.fepr4.filterEmployeeAll") }, ...employeeOptions],
    [employeeOptions, t],
  );

  const pageHintBody = [t("finance.fepr3.scopeNote"), t("finance.fepr5.listNote")].join(" ");

  const effectiveSummary = useMemo(
    () => summary ?? buildEmployeePaymentRunListSummary(runs),
    [summary, runs],
  );

  const kpis = useMemo(
    () => [
      {
        key: "runs",
        label: t("finance.fepr4.summaryRunsLabel"),
        value: String(effectiveSummary.runCount),
        icon: FileText,
      },
      {
        key: "items",
        label: t("finance.fepr4.summaryItemLinesTotal"),
        value: String(effectiveSummary.totalItemLines),
        icon: Users,
      },
      {
        key: "included",
        label: t("finance.fepr4.summaryLineIncluded"),
        value: String(effectiveSummary.itemLinesIncluded),
        icon: CheckCircle2,
      },
      {
        key: "voided",
        label: t("finance.fepr4.summaryLineVoided"),
        value: String(effectiveSummary.itemLinesVoided),
        icon: CircleOff,
      },
    ],
    [effectiveSummary, t],
  );

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.fepr3.pageTitle")}
        description={t("finance.fepr3.pageSubtitle")}
        searchId="employee-payment-runs-search"
        searchValue={searchDraft}
        onSearchChange={() => {}}
        searchPlaceholder={t("finance.fepr4.filterRunQ")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetFilters}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">
            {canWrite ? (
              <BrowseHeaderPrimaryButton
                type="button"
                variant="default"
                size="sm"
                nativeButton={false}
                render={<Link href={Routes.finance.employeePaymentRunsNew} />}
                label={t("finance.fepr3.createRun")}
                shortLabel={t("common.newShort")}
              />
            ) : null}
            <BrowseHoverHint
              title={t("finance.fepr3.pageTitle")}
              body={pageHintBody}
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                  aria-label={t("finance.fepr3.pageTitle")}
                />
              }
            >
              <CircleHelp className="size-3.5" aria-hidden />
            </BrowseHoverHint>
          </div>
        }
        toolbarEnd={
          <EmployeePaymentRunsScopePopover
            filters={filters}
            filtersActive={scopeFiltersActive(filters)}
            employeeOptions={employeeFilterOptions}
            onNavigate={navigate}
          />
        }
      />

      {listErr ? (
        <p className="shrink-0 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-3 py-2 text-sm text-[var(--status-bad-fg)]">
          {listErr}
        </p>
      ) : null}

      {filterErrKey === "invalid_covered_period" ? (
        <p className="shrink-0 rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t("finance.fepr4.filterInvalidCovered")}
        </p>
      ) : null}
      {filterErrKey === "invalid_payment_period" ? (
        <p className="shrink-0 rounded-[5px] border border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] px-3 py-2 text-sm text-[var(--status-warn-fg)]">
          {t("finance.fepr4.filterInvalidPayment")}
        </p>
      ) : null}

      <section className={cn(OVERVIEW_KPI_STRIP_CLASS, "shrink-0")} aria-labelledby="fepr-runs-kpi-strip">
        <div>
          <h2 id="fepr-runs-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
            {t("finance.fepr4.summaryTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t("finance.fepr4.summaryScope")}</p>
        </div>
        <div className={KPI_GRID_CLASS}>
          {kpis.map(({ key, label, value, icon: Icon }) => (
            <div key={key} className={KPI_CARD_CLASS}>
              <div className="flex items-start justify-between gap-2">
                <span className="ui-stat-card-label line-clamp-2">{label}</span>
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
              </div>
              <p className="ui-stat-card-value mt-2 text-xl leading-none tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup columns={listBrowseTableColGroup(COLUMN_IDS, (id) => COL_WIDTHS[id])} />
          <AppTableHeader>
            <TableRow>
              <AppTableHead>
                <AppTableColumnHeader title={t("finance.fepr2.colRunNumber")} sortable={false} />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("finance.fepr2.colLegalEntity")}
                  sortable={false}
                  filterValue={filters.legal_entity_id ?? ""}
                  filterActive={Boolean(filters.legal_entity_id)}
                  filterOptions={legalEntityFilterOptions}
                  onFilterChange={(value) => navigate({ legal_entity_id: value || undefined })}
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("finance.fepr2.colStatus")}
                  sortable={false}
                  filterValue={filters.status ?? ""}
                  filterActive={Boolean(filters.status)}
                  filterOptions={statusFilterOptions}
                  onFilterChange={(value) =>
                    navigate({ status: (value || undefined) as EmployeePaymentRunStatus | undefined })
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <FinanceDocumentDateRangeTableHeader
                  title={t("finance.fepr2.colPeriod")}
                  fromValue={filters.covered_from ?? ""}
                  toValue={filters.covered_to ?? ""}
                  onFromChange={(v) => navigate({ covered_from: v || undefined })}
                  onToChange={(v) => navigate({ covered_to: v || undefined })}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("finance.fepr2.colItemCount")}
                  sortable={false}
                  filterActive={Boolean(itemCountFilter.trim())}
                  filterPanel={
                    <TableColumnTextFilter
                      value={itemCountFilter}
                      onChange={setItemCountFilter}
                      placeholder={`${t("common.search")}…`}
                    />
                  }
                  menuContentClassName="min-w-48"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("finance.fepr4.listColProjectLines")}
                  sortable={false}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader title={t("common.actions")} sortable={false} />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {loadError ? (
              <AppTableEmptyRow colSpan={COLUMN_IDS.length}>
                {t("finance.fepr2.loadError", { message: loadError })}
              </AppTableEmptyRow>
            ) : displayRuns.length === 0 ? (
              <AppTableEmptyRow colSpan={COLUMN_IDS.length}>
                {hasActiveFilters || itemCountFilter.trim() ? t("finance.fepr4.emptyFiltered") : t("finance.fepr3.emptyList")}
              </AppTableEmptyRow>
            ) : (
              displayRuns.map((run) => {
                const rowActions: ListTableRowAction[] = [
                  {
                    id: "open-detail",
                    label: t("finance.fepr3.openDetail"),
                    icon: <ExternalLink className="size-4" aria-hidden />,
                    onSelect: () => {
                      window.location.href = Routes.finance.employeePaymentRun(run.id);
                    },
                  },
                ];

                return (
                <AppTableContextRow key={run.id} contextMenuActions={rowActions}>
                  <AppTableCell className="font-medium">{run.run_number}</AppTableCell>
                  <AppTableCell>{run.legal_entity_name ?? run.legal_entity_id}</AppTableCell>
                  <AppTableCell>{t(runStatusLabelKey(run.status))}</AppTableCell>
                  <AppTableCell>
                    {fmt.date(run.covered_period_start)} – {fmt.date(run.covered_period_end)}
                  </AppTableCell>
                  <AppTableCell className="tabular-nums">{run.items.length}</AppTableCell>
                  <AppTableCell className="max-w-[14rem] text-xs leading-snug text-muted-foreground">
                    {formatRunProjectLineTransparency(t, run)}
                  </AppTableCell>
                  <AppTableCell>
                    <Link
                      href={Routes.finance.employeePaymentRun(run.id)}
                      className={buttonClasses({ variant: "ghost", size: "icon-sm" })}
                      aria-label={t("finance.fepr3.openDetail")}
                      title={t("finance.fepr3.openDetail")}
                    >
                      <ExternalLink className="size-4" aria-hidden />
                    </Link>
                  </AppTableCell>
                </AppTableContextRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>
    </ListBrowsePageFrame>
  );
}

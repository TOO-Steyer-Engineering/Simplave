"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BookOpen, CheckCircle2, CircleHelp, FileText, Users } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { EmployeePaymentRunsScopePopover } from "@/components/finance/EmployeePaymentRunsScopePopover";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { useT } from "@/i18n/useT";
import type {
  EmployeePaymentRunListFilters,
  EmployeePaymentRunStatus,
  EmployeePaymentRunWithItems,
} from "@/lib/finance/employee-payment-run-read-model";
import type {
  EmployeePaymentRunVisibilityFoundation,
  Fepr1CandidateSourceId,
  Fepr1ReadinessLevel,
  Fepr1SourceVerdict,
} from "@/lib/finance/employee-payment-run-visibility-foundation";
import {
  buildEmployeePaymentRunVisibilityHref,
  hasActiveEmployeePaymentRunListFilters,
} from "@/lib/finance/employee-payment-run-list-filters";
import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CLASS,
  LIST_TABLE_HEAD_CLASS,
  LIST_TABLE_HEADER_STICKY_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
  OVERVIEW_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";
import {
  OVERVIEW_KPI_STRIP_CLASS,
  OVERVIEW_PANEL_CLASS,
  OVERVIEW_TABLE_PANEL_CLASS,
} from "@/lib/ui/overview-dashboard-patterns";
import { cn } from "@/lib/utils";

const ALL_STATUSES: readonly EmployeePaymentRunStatus[] = [
  "draft",
  "prepared",
  "posted_exported",
  "completed",
  "voided",
];

const SOURCE_COLUMN_IDS = ["source", "verdict", "detail"] as const;
const SOURCE_COL_WIDTHS: Record<(typeof SOURCE_COLUMN_IDS)[number], number> = {
  source: 240,
  verdict: 160,
  detail: 360,
};

const RUN_COLUMN_IDS = ["runNumber", "legalEntity", "status", "period", "itemCount", "paymentDate", "action"] as const;
const RUN_COL_WIDTHS: Record<(typeof RUN_COLUMN_IDS)[number], number> = {
  runNumber: 120,
  legalEntity: 160,
  status: 140,
  period: 200,
  itemCount: 88,
  paymentDate: 120,
  action: 96,
};

const KPI_CARD_CLASS = "ui-stat-card ui-card-hover flex h-full min-h-[5.5rem] flex-col justify-between";
const KPI_GRID_CLASS = "mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4";

type SelectOption = { value: string; label: string };

type Props = {
  foundation: EmployeePaymentRunVisibilityFoundation;
  runs: readonly EmployeePaymentRunWithItems[];
  filters: EmployeePaymentRunListFilters;
  loadError: string | null;
  legalEntityOptions: SelectOption[];
  employeeOptions: SelectOption[];
};

function readinessMessageKey(level: Fepr1ReadinessLevel): string {
  if (level === "canonical_foundation_fepr2_active") {
    return "finance.fepr1.readiness_canonical_foundation_fepr2_active";
  }
  return "finance.fepr1.readiness_foundation_documented_blockers_only";
}

function verdictLabelKey(v: Fepr1SourceVerdict): string {
  return `finance.fepr1.verdict_${v}`;
}

function sourceNameKey(id: Fepr1CandidateSourceId): string {
  return `finance.fepr1.sourceName_${id}`;
}

function sourceDetailKey(id: Fepr1CandidateSourceId): string {
  return `finance.fepr1.sourceDetail_${id}`;
}

function runStatusLabelKey(s: EmployeePaymentRunStatus): string {
  return `finance.fepr2.status_${s}`;
}

function verdictBadgeVariant(
  v: Fepr1SourceVerdict,
): "default" | "secondary" | "destructive" | "outline" {
  if (v === "canonical") return "default";
  if (v === "excluded_wrong_domain") return "destructive";
  if (v === "legacy_leftover") return "secondary";
  return "outline";
}

function scopeFiltersActive(f: EmployeePaymentRunListFilters): boolean {
  return Boolean(
    f.covered_from || f.covered_to || f.payment_from || f.payment_to || f.employee_id,
  );
}

export function EmployeePaymentRunVisibilityClient({
  foundation,
  runs,
  filters,
  loadError,
  legalEntityOptions,
  employeeOptions,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchDraft = useListSearchQuery();
  const [verdictFilter, setVerdictFilter] = useState("");

  const browseFiltersActive = hasActiveEmployeePaymentRunListFilters(filters);

  const totalItems = useMemo(
    () => runs.reduce((sum, run) => sum + run.items.length, 0),
    [runs],
  );

  const canonicalSourceCount = foundation.candidate_sources.filter((s) => s.verdict === "canonical").length;
  const excludedSourceCount = foundation.candidate_sources.filter(
    (s) => s.verdict === "excluded_wrong_domain",
  ).length;

  const filteredSources = useMemo(() => {
    if (!verdictFilter) return foundation.candidate_sources;
    return foundation.candidate_sources.filter((s) => s.verdict === verdictFilter);
  }, [foundation.candidate_sources, verdictFilter]);

  function navigate(next: Partial<EmployeePaymentRunListFilters>) {
    router.push(buildEmployeePaymentRunVisibilityHref({ ...filters, ...next }));
  }

  function resetFilters() {
    setVerdictFilter("");
    router.push(Routes.finance.employeePaymentRunVisibility);
  }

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

  const verdictFilterOptions = useMemo(() => {
    const verdicts = [...new Set(foundation.candidate_sources.map((s) => s.verdict))];
    return [
      { value: "", label: t("projects.list.statusAll") },
      ...verdicts.map((v) => ({ value: v, label: t(verdictLabelKey(v)) })),
    ];
  }, [foundation.candidate_sources, t]);

  const kpis = [
    {
      key: "runs",
      label: t("finance.fepr4.summaryRunsLabel"),
      value: String(runs.length),
      icon: FileText,
    },
    {
      key: "items",
      label: t("finance.fepr4.summaryItemLinesTotal"),
      value: String(totalItems),
      icon: Users,
    },
    {
      key: "canonical",
      label: t("finance.fepr1.verdict_canonical"),
      value: String(canonicalSourceCount),
      icon: CheckCircle2,
    },
    {
      key: "excluded",
      label: t("finance.fepr1.verdict_excluded_wrong_domain"),
      value: String(excludedSourceCount),
      icon: BookOpen,
    },
  ];

  const pageHintBody = [
    t("finance.fepr2.sectionIntro"),
    t("finance.fepr2.notPayrollTruth"),
    t("finance.fepr1.blocker1"),
    t("finance.fepr1.separation1"),
    t("finance.fepr1.separation2"),
    t("finance.fepr1.separation3"),
    t("finance.fepr1.deferredBody"),
  ].join(" ");

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.fepr1.pageTitle")}
        description={t("finance.fepr1.pageSubtitle")}
        searchId="employee-payment-visibility-search"
        searchValue={searchDraft}
        onSearchChange={() => {}}
        searchPlaceholder={t("finance.fepr4.filterRunQ")}
        filtersActive={browseFiltersActive || Boolean(verdictFilter)}
        onResetFilters={resetFilters}
        trailing={
          <BrowseHoverHint
            title={t("finance.fepr1.pageTitle")}
            body={pageHintBody}
            render={
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                aria-label={t("finance.fepr1.pageTitle")}
              />
            }
          >
            <CircleHelp className="size-3.5" aria-hidden />
          </BrowseHoverHint>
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

      <section className={cn(OVERVIEW_KPI_STRIP_CLASS, "shrink-0")} aria-labelledby="fepr-visibility-kpi-strip">
        <div>
          <h2 id="fepr-visibility-kpi-strip" className="text-sm font-semibold text-[var(--shell-text-primary)]">
            {t("finance.fepr1.readinessTitle")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{t(readinessMessageKey(foundation.readiness))}</p>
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
        <ul className="list-inside list-disc space-y-1 text-xs text-muted-foreground">
          <li>{t("finance.fepr1.canonicalTableRow_employee_payment_runs")}</li>
          <li>{t("finance.fepr1.canonicalTableRow_employee_payment_run_items")}</li>
        </ul>
      </section>

      <section className={cn(OVERVIEW_TABLE_PANEL_CLASS, "shrink-0")}>
        <h2 className="text-sm font-semibold text-[var(--shell-text-primary)]">{t("finance.fepr1.detailTitle")}</h2>
        <AppTable scrollable={false} className={OVERVIEW_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(SOURCE_COLUMN_IDS, (id) => SOURCE_COL_WIDTHS[id])}
          />
          <AppTableHeader className={LIST_TABLE_HEADER_STICKY_CLASS}>
            <TableRow>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader title={t("finance.fepr1.colSource")} sortable={false} />
              </AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader
                  title={t("finance.fepr1.colVerdict")}
                  sortable={false}
                  filterValue={verdictFilter}
                  filterActive={Boolean(verdictFilter)}
                  filterOptions={verdictFilterOptions}
                  onFilterChange={setVerdictFilter}
                />
              </AppTableHead>
              <AppTableHead className={LIST_TABLE_HEAD_CLASS}>
                <AppTableColumnHeader title="" sortable={false} />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filteredSources.length === 0 ? (
              <AppTableEmptyRow colSpan={SOURCE_COLUMN_IDS.length}>{t("common.noResults")}</AppTableEmptyRow>
            ) : (
              filteredSources.map((row) => (
                <TableRow key={row.id}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>{t(sourceNameKey(row.id))}</AppTableCell>
                  <AppTableCell>
                    <Badge variant={verdictBadgeVariant(row.verdict)} className="text-xs">
                      {t(verdictLabelKey(row.verdict))}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className="text-xs text-muted-foreground">{t(sourceDetailKey(row.id))}</AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </section>

      <section className={cn(OVERVIEW_TABLE_PANEL_CLASS, "shrink-0 space-y-3")} aria-labelledby="fepr-visibility-runs">
        <h2 id="fepr-visibility-runs" className="text-sm font-semibold text-[var(--shell-text-primary)]">
          {t("finance.fepr2.sectionTitle")}
        </h2>
        <ListBrowseTableSlot>
          <AppTable className={LIST_TABLE_CLASS}>
            <ListBrowseTableColGroup columns={listBrowseTableColGroup(RUN_COLUMN_IDS, (id) => RUN_COL_WIDTHS[id])} />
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
                  <AppTableColumnHeader title={t("finance.fepr2.colPeriod")} sortable={false} />
                </AppTableHead>
                <AppTableHead>
                  <AppTableColumnHeader title={t("finance.fepr2.colItemCount")} sortable={false} />
                </AppTableHead>
                <AppTableHead>
                  <AppTableColumnHeader title={t("finance.fepr2.colPaymentDate")} sortable={false} />
                </AppTableHead>
                <AppTableHead>
                  <AppTableColumnHeader title="" sortable={false} />
                </AppTableHead>
              </TableRow>
            </AppTableHeader>
            <TableBody>
              {loadError ? (
                <AppTableEmptyRow colSpan={RUN_COLUMN_IDS.length}>
                  {t("finance.fepr2.loadError", { message: loadError })}
                </AppTableEmptyRow>
              ) : runs.length === 0 ? (
                <AppTableEmptyRow colSpan={RUN_COLUMN_IDS.length}>
                  {browseFiltersActive ? t("finance.fepr4.emptyFiltered") : t("finance.fepr2.emptyRuns")}
                </AppTableEmptyRow>
              ) : (
                runs.map((run) => (
                  <TableRow key={run.id}>
                    <AppTableCell className="font-medium">{run.run_number}</AppTableCell>
                    <AppTableCell>{run.legal_entity_name ?? run.legal_entity_id}</AppTableCell>
                    <AppTableCell>{t(runStatusLabelKey(run.status))}</AppTableCell>
                    <AppTableCell>
                      {fmt.date(run.covered_period_start)} – {fmt.date(run.covered_period_end)}
                    </AppTableCell>
                    <AppTableCell className="tabular-nums">{run.items.length}</AppTableCell>
                    <AppTableCell>{run.payment_date ? fmt.date(run.payment_date) : "—"}</AppTableCell>
                    <AppTableCell>
                      <Link href={Routes.finance.employeePaymentRun(run.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {t("finance.fepr3.openDetail")}
                      </Link>
                    </AppTableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </AppTable>
        </ListBrowseTableSlot>
      </section>
    </ListBrowsePageFrame>
  );
}

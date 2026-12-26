"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { VendorPaymentRolloutStatusCard } from "@/components/company/VendorPaymentRolloutStatusCard";
import { FinanceDocumentDateRangeTableHeader } from "@/components/finance/FinanceDocumentTableHeaders";
import { VendorPaymentAttentionStrip } from "@/components/finance/VendorPaymentAttentionStrip";
import { VendorPaymentDistributionCharts } from "@/components/finance/VendorPaymentDistributionCharts";
import { VendorPaymentReportingScopePopover } from "@/components/finance/VendorPaymentReportingScopePopover";
import type { DonutSegment } from "@/components/charts/DonutChart";
import type { BarItem } from "@/components/charts/BarList";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button-classes";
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
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { VendorPaymentGovernanceAggregates } from "@/lib/company/vendor-payment-governance-service";
import type { ReconciliationClosureStatus } from "@/lib/company/vendor-payment-run-reconciliation-closure";
import type { VendorPaymentRunFinalizationStatus } from "@/lib/company/vendor-payment-run-finalization";
import {
  AGING_BUCKETS,
  type AgingBucket,
  REPORTING_LIFECYCLE_BUCKETS,
  type FinalizationReadiness,
  type ReportingLifecycleBucket,
  type VendorPaymentRunGovernanceFilter,
  type VendorPaymentRunReportingAggregates,
  type VendorPaymentRunReportingRow,
} from "@/lib/company/vendor-payment-run-reporting-shared";
import {
  buildVendorPaymentReportingHref,
  vendorPaymentReportingFiltersActive,
  vendorPaymentReportingGapFiltersActive,
  type VendorPaymentReportingQuery,
} from "@/lib/finance/vendor-payment-reporting-query";
import {
  buildAgingBarCounts,
  buildAttentionHeroes,
  buildClosureDonutSegments,
  buildHeroQueryPatch,
  buildLifecycleDonutGroups,
  type AttentionHeroKey,
  type LifecycleGroupKey,
} from "@/lib/finance/vendor-payment-reporting-visual";
import { Routes } from "@/lib/routes";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_CELL_CLASS,
  LIST_TABLE_CELL_MONO_CLASS,
  LIST_TABLE_CLASS,
  LIST_TABLE_PRIMARY_LINK_CLASS,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

const CLOSURE_I18N: Record<ReconciliationClosureStatus, string> = {
  open: "financeVendorPaymentReporting.closure.open",
  partially_reconciled: "financeVendorPaymentReporting.closure.partiallyReconciled",
  reconciled: "financeVendorPaymentReporting.closure.reconciled",
  exception: "financeVendorPaymentReporting.closure.exception",
  closed_manual: "financeVendorPaymentReporting.closure.closedManual",
};

const FINALIZATION_I18N: Record<VendorPaymentRunFinalizationStatus, string> = {
  not_ready: "financeVendorPaymentReporting.finalization.notReady",
  ready_to_finalize: "financeVendorPaymentReporting.finalization.readyToFinalize",
  finalized: "financeVendorPaymentReporting.finalization.finalized",
  blocked: "financeVendorPaymentReporting.finalization.blocked",
};

const AGING_I18N: Record<AgingBucket, string> = {
  "0-2d": "financeVendorPaymentReporting.aging.0-2d",
  "3-7d": "financeVendorPaymentReporting.aging.3-7d",
  "8-30d": "financeVendorPaymentReporting.aging.8-30d",
  ">30d": "financeVendorPaymentReporting.aging.>30d",
};

const LIFECYCLE_I18N: Record<ReportingLifecycleBucket, string> = {
  draft: "financeVendorPaymentReporting.lifecycle.draft",
  validated: "financeVendorPaymentReporting.lifecycle.validated",
  exported: "financeVendorPaymentReporting.lifecycle.exported",
  submitted: "financeVendorPaymentReporting.lifecycle.submitted",
  executed: "financeVendorPaymentReporting.lifecycle.executed",
  finalized: "financeVendorPaymentReporting.lifecycle.finalized",
  cancelled: "financeVendorPaymentReporting.lifecycle.cancelled",
  reversed: "financeVendorPaymentReporting.lifecycle.reversed",
};

const READINESS_I18N: Record<FinalizationReadiness, string> = {
  ready: "financeVendorPaymentReporting.readiness.ready",
  blocked: "financeVendorPaymentReporting.readiness.blocked",
  not_ready: "financeVendorPaymentReporting.readiness.notReady",
};

const GOVERNANCE_FILTER_I18N: Record<VendorPaymentRunGovernanceFilter, string> = {
  waiting_first_approval: "financeVendorPaymentReporting.governanceFilter.waiting_first_approval",
  waiting_second_approval: "financeVendorPaymentReporting.governanceFilter.waiting_second_approval",
  approved_not_released: "financeVendorPaymentReporting.governanceFilter.approved_not_released",
  released_not_submitted: "financeVendorPaymentReporting.governanceFilter.released_not_submitted",
  governance_blocked: "financeVendorPaymentReporting.governanceFilter.governance_blocked",
  approval_gap: "financeVendorPaymentReporting.governanceFilter.approval_gap",
  requires_dual_approval: "financeVendorPaymentReporting.governanceFilter.requires_dual_approval",
};

const GOVERNANCE_CELL_I18N: Record<string, string> = {
  waiting_first_approval: "financeVendorPaymentReporting.governance.firstApproval",
  waiting_second_approval: "financeVendorPaymentReporting.governance.secondApproval",
  approved_not_released: "financeVendorPaymentReporting.governance.approved",
  released_not_submitted: "financeVendorPaymentReporting.governance.released",
  approved_released: "financeVendorPaymentReporting.governance.ok",
};

const COLUMN_IDS = [
  "run",
  "lifecycle",
  "status",
  "closure",
  "finalization",
  "readiness",
  "aging",
  "bankAccount",
  "exportProfile",
  "governance",
  "currency",
  "lastUpdate",
  "exceptions",
  "execution",
] as const;

const COL_WIDTHS: Record<(typeof COLUMN_IDS)[number], number> = {
  run: 108,
  lifecycle: 112,
  status: 112,
  closure: 124,
  finalization: 132,
  readiness: 112,
  aging: 80,
  bankAccount: 140,
  exportProfile: 120,
  governance: 180,
  currency: 72,
  lastUpdate: 160,
  exceptions: 80,
  execution: 140,
};

type SelectOption = { value: string; label: string };

const ATTENTION_LABEL_I18N: Record<AttentionHeroKey, string> = {
  exceptions: "financeVendorPaymentReporting.attention.exceptions",
  gaps: "financeVendorPaymentReporting.attention.gaps",
  blocked: "financeVendorPaymentReporting.attention.blocked",
  approvals: "financeVendorPaymentReporting.attention.approvals",
};

const LIFECYCLE_GROUP_I18N: Record<LifecycleGroupKey, string> = {
  prep: "financeVendorPaymentReporting.charts.lifecyclePrep",
  inFlight: "financeVendorPaymentReporting.charts.lifecycleInFlight",
  done: "financeVendorPaymentReporting.charts.lifecycleDone",
  ended: "financeVendorPaymentReporting.charts.lifecycleEnded",
};

const CLOSURE_DONUT_I18N: Record<"reconciled" | "open" | "exception" | "closed_manual", string> = {
  reconciled: "financeVendorPaymentReporting.closure.reconciled",
  open: "financeVendorPaymentReporting.closure.open",
  exception: "financeVendorPaymentReporting.closure.exception",
  closed_manual: "financeVendorPaymentReporting.closure.closedManual",
};

type RolloutProps = {
  hasCompanyPrimary: boolean;
  vendorPaymentAccountCount: number;
  exportProfileCount: number;
  openProblematicRuns: number;
  finalizationGaps: number;
  preparedOnlyExport: boolean;
};

type Props = {
  aggregates: VendorPaymentRunReportingAggregates;
  govAggregates: VendorPaymentGovernanceAggregates;
  rows: VendorPaymentRunReportingRow[];
  query: VendorPaymentReportingQuery;
  bankAccountOptions: SelectOption[];
  exportProfileOptions: SelectOption[];
  rollout: RolloutProps;
};

function closureBadgeVariant(
  status: ReconciliationClosureStatus,
): "success" | "destructive" | "secondary" | "neutral" | "outline" {
  if (status === "reconciled") return "success";
  if (status === "exception") return "destructive";
  if (status === "closed_manual") return "neutral";
  if (status === "partially_reconciled") return "secondary";
  return "outline";
}

function finalizationBadgeVariant(
  status: VendorPaymentRunFinalizationStatus,
): "success" | "destructive" | "secondary" | "outline" {
  if (status === "finalized") return "success";
  if (status === "ready_to_finalize") return "success";
  if (status === "blocked") return "secondary";
  return "outline";
}

function readinessBadgeVariant(
  readiness: FinalizationReadiness,
): "success" | "secondary" | "outline" {
  if (readiness === "ready") return "success";
  if (readiness === "blocked") return "secondary";
  return "outline";
}

function readinessBadgeClass(readiness: FinalizationReadiness): string | undefined {
  if (readiness === "blocked") {
    return "ui-status ui-status--warn";
  }
  return undefined;
}

function finalizationBadgeClass(status: VendorPaymentRunFinalizationStatus): string | undefined {
  if (status === "blocked") {
    return "ui-status ui-status--warn";
  }
  if (status === "ready_to_finalize") {
    return "ui-status ui-status--ok";
  }
  return undefined;
}

export function VendorPaymentReportingClient({
  aggregates,
  govAggregates,
  rows,
  query,
  bankAccountOptions,
  exportProfileOptions,
  rollout,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();

  const filtersActive = vendorPaymentReportingFiltersActive(query);
  const gapFiltersActive = vendorPaymentReportingGapFiltersActive(query);

  function navigate(next: Partial<VendorPaymentReportingQuery>) {
    router.push(buildVendorPaymentReportingHref({ ...query, ...next }));
  }

  function resetFilters() {
    router.push(Routes.finance.vendorPaymentReporting);
  }

  const allOption = { value: "", label: t("financeVendorPaymentReporting.filters.all") };

  const lifecycleBucketFilterOptions = useMemo(
    () => [
      allOption,
      ...REPORTING_LIFECYCLE_BUCKETS.map((bucket) => ({
        value: bucket,
        label: t(LIFECYCLE_I18N[bucket]),
      })),
    ],
    [t],
  );

  const lifecycleStatusFilterOptions = useMemo(
    () => [
      allOption,
      { value: "not_submitted", label: t("financeVendorPaymentReporting.filters.notSubmitted") },
      { value: "submitted", label: t("financeVendorPaymentReporting.filters.submitted") },
      { value: "executed", label: t("financeVendorPaymentReporting.filters.executed") },
    ],
    [t],
  );

  const closureFilterOptions = useMemo(
    () => [
      allOption,
      ...(Object.keys(CLOSURE_I18N) as ReconciliationClosureStatus[]).map((value) => ({
        value,
        label: t(CLOSURE_I18N[value]),
      })),
    ],
    [t],
  );

  const finalizationFilterOptions = useMemo(
    () => [
      allOption,
      ...(Object.keys(FINALIZATION_I18N) as VendorPaymentRunFinalizationStatus[]).map((value) => ({
        value,
        label: t(FINALIZATION_I18N[value]),
      })),
    ],
    [t],
  );

  const agingFilterOptions = useMemo(
    () => [
      allOption,
      ...AGING_BUCKETS.map((bucket) => ({
        value: bucket,
        label: t(AGING_I18N[bucket]),
      })),
    ],
    [t],
  );

  const bankFilterOptions = useMemo(
    () => [allOption, ...bankAccountOptions],
    [bankAccountOptions, t],
  );

  const exportProfileFilterOptions = useMemo(
    () => [allOption, ...exportProfileOptions],
    [exportProfileOptions, t],
  );

  const governanceFilterOptions = useMemo(
    () => [
      allOption,
      ...(Object.keys(GOVERNANCE_FILTER_I18N) as VendorPaymentRunGovernanceFilter[]).map((value) => ({
        value,
        label: t(GOVERNANCE_FILTER_I18N[value]),
      })),
    ],
    [t],
  );

  const attentionHeroes = useMemo(() => {
    return buildAttentionHeroes(aggregates, govAggregates).map((hero) => ({
      key: hero.key,
      label: t(ATTENTION_LABEL_I18N[hero.key]),
      value: hero.value,
      variant: hero.variant,
      href: buildVendorPaymentReportingHref({
        ...query,
        ...buildHeroQueryPatch(hero.key, aggregates, govAggregates),
      }),
    }));
  }, [aggregates, govAggregates, query, t]);

  const closureSegments: DonutSegment[] = useMemo(() => {
    return buildClosureDonutSegments(aggregates).map((seg) => ({
      label: t(CLOSURE_DONUT_I18N[seg.key]),
      value: seg.value,
      href: buildVendorPaymentReportingHref({ ...query, closureStatus: seg.key }),
    }));
  }, [aggregates, query, t]);

  const lifecycleSegments: DonutSegment[] = useMemo(() => {
    return buildLifecycleDonutGroups(rows).map((group) => ({
      label: t(LIFECYCLE_GROUP_I18N[group.groupKey]),
      value: group.value,
      href: buildVendorPaymentReportingHref({
        ...query,
        lifecycleBucket: group.filterBucket,
      }),
    }));
  }, [query, rows, t]);

  const agingItems: BarItem[] = useMemo(() => {
    return buildAgingBarCounts(rows).map((row) => ({
      label: t(AGING_I18N[row.bucket]),
      value: row.value,
      tone: row.bucket === ">30d" ? "critical" : row.bucket === "8-30d" ? "warning" : "neutral",
      href: buildVendorPaymentReportingHref({ ...query, agingBucket: row.bucket }),
    }));
  }, [query, rows, t]);

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financeVendorPaymentReporting.title")}
        description={t("financeVendorPaymentReporting.subtitle")}
        searchValue=""
        onSearchChange={() => {}}
        filtersActive={filtersActive}
        onResetFilters={resetFilters}
        grow={false}
        trailing={
          <Link
            href={Routes.finance.vendorPaymentRuns}
            className={buttonClasses({ variant: "outline", size: "sm" })}
          >
            {t("financeVendorPaymentReporting.backToRuns")}
          </Link>
        }
        toolbarEnd={
          <VendorPaymentReportingScopePopover
            query={query}
            filtersActive={gapFiltersActive}
            onNavigate={navigate}
          />
        }
      />

      <p className="shrink-0 text-xs text-muted-foreground">
        {t("financeVendorPaymentReporting.reportingOperationsBoundary")}
      </p>

      <div className="flex shrink-0 flex-col gap-4">
        <VendorPaymentAttentionStrip
          title={t("financeVendorPaymentReporting.attention.title")}
          heroes={attentionHeroes}
        />
        <VendorPaymentDistributionCharts
          closureTitle={t("financeVendorPaymentReporting.charts.closure")}
          lifecycleTitle={t("financeVendorPaymentReporting.charts.lifecycle")}
          agingTitle={t("financeVendorPaymentReporting.charts.aging")}
          emptyLabel={t("financeVendorPaymentReporting.charts.empty")}
          closureSegments={closureSegments}
          lifecycleSegments={lifecycleSegments}
          agingItems={agingItems}
          closureCenter={aggregates.totalRuns}
          lifecycleCenter={rows.length}
        />
        <VendorPaymentRolloutStatusCard {...rollout} />
      </div>

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(
              [...COLUMN_IDS],
              (id) => COL_WIDTHS[id as (typeof COLUMN_IDS)[number]],
            )}
          />
          <AppTableHeader>
            <TableRow>
              <AppTableHead>
                <AppTableColumnHeader title={t("financeVendorPaymentReporting.table.run")} sortable={false} />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.lifecycle")}
                  sortable={false}
                  filterValue={query.lifecycleBucket ?? ""}
                  filterActive={Boolean(query.lifecycleBucket)}
                  filterOptions={lifecycleBucketFilterOptions}
                  onFilterChange={(value) =>
                    navigate({
                      lifecycleBucket: (value || undefined) as ReportingLifecycleBucket | undefined,
                    })
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.status")}
                  sortable={false}
                  filterValue={query.lifecycleStatus ?? ""}
                  filterActive={Boolean(query.lifecycleStatus)}
                  filterOptions={lifecycleStatusFilterOptions}
                  onFilterChange={(value) => navigate({ lifecycleStatus: value || undefined })}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.closure")}
                  sortable={false}
                  filterValue={query.closureStatus ?? ""}
                  filterActive={Boolean(query.closureStatus)}
                  filterOptions={closureFilterOptions}
                  onFilterChange={(value) =>
                    navigate({
                      closureStatus: (value || undefined) as ReconciliationClosureStatus | undefined,
                    })
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.finalization")}
                  sortable={false}
                  filterValue={query.finalizationStatus ?? ""}
                  filterActive={Boolean(query.finalizationStatus)}
                  filterOptions={finalizationFilterOptions}
                  onFilterChange={(value) =>
                    navigate({
                      finalizationStatus: (value || undefined) as
                        | VendorPaymentRunFinalizationStatus
                        | undefined,
                    })
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.readiness")}
                  sortable={false}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.aging")}
                  sortable={false}
                  filterValue={query.agingBucket ?? ""}
                  filterActive={Boolean(query.agingBucket)}
                  filterOptions={agingFilterOptions}
                  onFilterChange={(value) =>
                    navigate({ agingBucket: (value || undefined) as AgingBucket | undefined })
                  }
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.bankAccount")}
                  sortable={false}
                  filterValue={query.bankAccountId ?? ""}
                  filterActive={Boolean(query.bankAccountId)}
                  filterOptions={bankFilterOptions}
                  onFilterChange={(value) => navigate({ bankAccountId: value || undefined })}
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.exportProfile")}
                  sortable={false}
                  filterValue={query.exportProfileCode ?? ""}
                  filterActive={Boolean(query.exportProfileCode)}
                  filterOptions={exportProfileFilterOptions}
                  onFilterChange={(value) => navigate({ exportProfileCode: value || undefined })}
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.governance")}
                  sortable={false}
                  filterValue={query.governanceStatus ?? ""}
                  filterActive={Boolean(query.governanceStatus)}
                  filterOptions={governanceFilterOptions}
                  onFilterChange={(value) =>
                    navigate({
                      governanceStatus: (value || undefined) as
                        | VendorPaymentRunGovernanceFilter
                        | undefined,
                    })
                  }
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.currency")}
                  sortable={false}
                />
              </AppTableHead>
              <AppTableHead>
                <FinanceDocumentDateRangeTableHeader
                  title={t("financeVendorPaymentReporting.table.lastUpdate")}
                  fromValue={query.dateFrom ?? ""}
                  toValue={query.dateTo ?? ""}
                  onFromChange={(value) => navigate({ dateFrom: value || undefined })}
                  onToChange={(value) => navigate({ dateTo: value || undefined })}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.exceptions")}
                  sortable={false}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentReporting.table.execution")}
                  sortable={false}
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <AppTableEmptyRow colSpan={COLUMN_IDS.length}>
                <p>{t("financeVendorPaymentReporting.noRows")}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("financeVendorPaymentReporting.noRowsHint")}
                </p>
              </AppTableEmptyRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.run.id}>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <Link
                      href={Routes.finance.vendorPaymentRun(row.run.id)}
                      className={LIST_TABLE_PRIMARY_LINK_CLASS}
                    >
                      {row.run.runNumber}
                    </Link>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-xs")}>
                    {t(LIFECYCLE_I18N[row.lifecycleBucket])}
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <Badge variant="neutral">
                      {row.run.status && LIFECYCLE_I18N[row.run.status as keyof typeof LIFECYCLE_I18N]
                        ? t(LIFECYCLE_I18N[row.run.status as keyof typeof LIFECYCLE_I18N])
                        : row.run.status}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <Badge variant={closureBadgeVariant(row.closureStatus)}>
                      {t(CLOSURE_I18N[row.closureStatus])}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <Badge
                      variant={finalizationBadgeVariant(row.finalizationStatus)}
                      className={finalizationBadgeClass(row.finalizationStatus)}
                    >
                      {t(FINALIZATION_I18N[row.finalizationStatus])}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "overflow-visible")}>
                    <Badge
                      variant={readinessBadgeVariant(row.finalizationReadiness)}
                      className={readinessBadgeClass(row.finalizationReadiness)}
                    >
                      {t(READINESS_I18N[row.finalizationReadiness])}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-xs")}>
                    {t(AGING_I18N[row.agingBucket])}
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    <span className="block truncate">{row.bankAccountLabel}</span>
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>
                    {row.run.exportProfileCode ?? "—"}
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_CLASS}>
                    {row.governanceInfo ? (
                      <span className="flex flex-col gap-0.5">
                        <Badge
                          variant={
                            row.governanceInfo.governanceStatus === "approved_released"
                              ? "success"
                              : row.governanceInfo.governanceStatus === "waiting_first_approval" ||
                                  row.governanceInfo.governanceStatus === "waiting_second_approval"
                                ? "secondary"
                                : "neutral"
                          }
                          className={
                            row.governanceInfo.governanceStatus === "waiting_first_approval" ||
                            row.governanceInfo.governanceStatus === "waiting_second_approval"
                              ? "w-fit border-[var(--status-warn-border)] bg-[var(--status-warn-bg)] text-[var(--status-warn-fg)]"
                              : "w-fit"
                          }
                        >
                          {row.governanceInfo.governanceStatus !== "none" &&
                          GOVERNANCE_CELL_I18N[row.governanceInfo.governanceStatus]
                            ? t(GOVERNANCE_CELL_I18N[row.governanceInfo.governanceStatus])
                            : "—"}
                        </Badge>
                        {row.governanceInfo.requiresDualApproval ? (
                          <span className="text-xs text-muted-foreground">
                            {t("financeVendorPaymentReporting.governance.dual")}
                          </span>
                        ) : null}
                        {row.governanceInfo.blockerHint ? (
                          <span className="text-xs text-[var(--status-warn-fg)]">
                            {row.governanceInfo.blockerHint}
                          </span>
                        ) : null}
                        <span className="text-xs text-muted-foreground">
                          {row.governanceInfo.approvalCount}{" "}
                          {t("financeVendorPaymentReporting.governance.approvals")}
                        </span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>{row.run.currencyCode}</AppTableCell>
                  <AppTableCell className={LIST_TABLE_CELL_MONO_CLASS}>
                    {fmt.dateTime(row.run.updatedAt)}
                  </AppTableCell>
                  <AppTableCell
                    className={cn(
                      LIST_TABLE_CELL_CLASS,
                      "text-right tabular-nums",
                      row.exceptionCount > 0 && "font-medium text-[var(--status-warn-fg)]",
                    )}
                  >
                    {row.exceptionCount}
                  </AppTableCell>
                  <AppTableCell className={cn(LIST_TABLE_CELL_CLASS, "text-xs text-muted-foreground")}>
                    {t("financeVendorPaymentReporting.executionSummaryShort", {
                      pending: String(row.executionSummary.pending),
                      executed: String(row.executionSummary.executed),
                      failed: String(row.executionSummary.failed),
                    })}
                  </AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>
    </ListBrowsePageFrame>
  );
}


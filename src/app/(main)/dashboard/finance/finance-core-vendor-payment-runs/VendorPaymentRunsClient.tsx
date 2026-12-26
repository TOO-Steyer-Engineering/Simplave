"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CircleHelp } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { BrowseHeaderPrimaryButton } from "@/components/ui/browse-header-primary-button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import {
  AppTable,
  AppTableCell,
  AppTableEmptyRow,
  AppTableHead,
  AppTableHeader,
  TableBody,
  TableRow,
} from "@/components/ui/app-table";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { buildDistinctFilterOptions } from "@/lib/ui/build-distinct-filter-options";
import { Badge } from "@/components/ui/badge";
import { useT } from "@/i18n/useT";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import type { VendorPaymentRunGovernanceRowInfo } from "@/lib/company/vendor-payment-governance-service";
import type { VendorPaymentRun } from "@/lib/company/vendor-payment-run-types";
import {
  buildVendorPaymentRunListHref,
  filterVendorPaymentRunRows,
  vendorPaymentRunListFiltersActive,
  type VendorPaymentRunListQuery,
} from "@/lib/finance/vendor-payment-run-list-query";
import { Routes } from "@/lib/routes";
import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { LIST_TABLE_CLASS, LIST_TABLE_PRIMARY_LINK_CLASS } from "@/lib/ui/list-table-patterns";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const GOVERNANCE_LIST_I18N: Record<VendorPaymentRunGovernanceRowInfo["governanceStatus"], string> = {
  waiting_first_approval: "financeVendorPaymentRun.governanceBadgeWaitingFirst",
  waiting_second_approval: "financeVendorPaymentRun.governanceBadgeWaitingSecond",
  approved_not_released: "financeVendorPaymentRun.governanceBadgeApprovedNotReleased",
  released_not_submitted: "financeVendorPaymentRun.governanceBadgeReleasedNotSubmitted",
  approved_released: "financeVendorPaymentRun.governanceBadgeApprovedReleased",
  none: "financeVendorPaymentRun.governanceBadgeNone",
};

const COLUMN_IDS = ["runNumber", "status", "bankAccount", "exportProfile", "currency", "governance", "lastUpdate"] as const;
const COL_WIDTHS: Record<(typeof COLUMN_IDS)[number], number> = {
  runNumber: 120,
  status: 120,
  bankAccount: 120,
  exportProfile: 120,
  currency: 72,
  governance: 200,
  lastUpdate: 160,
};

export type VendorPaymentRunListRow = VendorPaymentRun;

type Props = {
  runs: VendorPaymentRunListRow[];
  govMap: Record<string, VendorPaymentRunGovernanceRowInfo>;
  query: VendorPaymentRunListQuery;
  statusLabels: Record<string, string>;
  flashOk?: string;
  flashError?: string;
};

function statusBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "validated") return "secondary";
  if (status === "exported") return "default";
  if (status === "cancelled") return "destructive";
  return "outline";
}

export function VendorPaymentRunsClient({
  runs,
  govMap: govMapRecord,
  query,
  statusLabels,
  flashOk,
  flashError,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const govMap = useMemo(() => new Map(Object.entries(govMapRecord)), [govMapRecord]);
  const searchDraft = useListSearchQuery();
  const [bankFilter, setBankFilter] = useState("");
  const [exportProfileFilter, setExportProfileFilter] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState("");
  const [updatedFilter, setUpdatedFilter] = useState("");

  const filtered = useMemo(() => {
    let rows = filterVendorPaymentRunRows(runs, query, govMap);
    if (bankFilter) {
      rows = rows.filter((r) => r.bankAccountId.slice(-8) === bankFilter);
    }
    if (exportProfileFilter) {
      rows = rows.filter((r) => (r.exportProfileCode ?? "") === exportProfileFilter);
    }
    if (currencyFilter) {
      rows = rows.filter((r) => r.currencyCode === currencyFilter);
    }
    if (updatedFilter) {
      rows = rows.filter((r) => r.updatedAt.slice(0, 10) === updatedFilter);
    }
    return rows;
  }, [runs, query, govMap, bankFilter, exportProfileFilter, currencyFilter, updatedFilter]);

  const filtersActive =
    vendorPaymentRunListFiltersActive(query) ||
    bankFilter !== "" ||
    exportProfileFilter !== "" ||
    currencyFilter !== "" ||
    updatedFilter !== "";

  function navigate(next: Partial<VendorPaymentRunListQuery>) {
    router.push(buildVendorPaymentRunListHref({ ...query, ...next }));
  }

  function resetFilters() {
    setBankFilter("");
    setExportProfileFilter("");
    setCurrencyFilter("");
    setUpdatedFilter("");
    router.push(Routes.finance.vendorPaymentRuns);
  }

  const allLabel = t("common.all");
  const bankFilterOptions = useMemo(
    () =>
      buildDistinctFilterOptions(
        runs.map((r) => r.bankAccountId.slice(-8)),
        allLabel,
      ),
    [runs, allLabel],
  );
  const exportProfileFilterOptions = useMemo(
    () => buildDistinctFilterOptions(runs.map((r) => r.exportProfileCode), allLabel),
    [runs, allLabel],
  );
  const currencyFilterOptions = useMemo(
    () => buildDistinctFilterOptions(runs.map((r) => r.currencyCode), allLabel),
    [runs, allLabel],
  );
  const updatedFilterOptions = useMemo(
    () =>
      buildDistinctFilterOptions(
        runs.map((r) => r.updatedAt.slice(0, 10)),
        allLabel,
      ).map((opt) =>
        opt.value
          ? { ...opt, label: fmt.date(opt.value) }
          : opt,
      ),
    [runs, allLabel, fmt],
  );

  const statusFilterOptions = [
    { value: "", label: t("common.all") },
    ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
  ];

  const governanceFilterOptions = [
    { value: "", label: t("common.all") },
    ...(Object.keys(GOVERNANCE_LIST_I18N) as VendorPaymentRunGovernanceRowInfo["governanceStatus"][])
      .filter((k) => k !== "none")
      .map((value) => ({
        value,
        label: t(GOVERNANCE_LIST_I18N[value]),
      })),
  ];

  const pageHintBody = [
    t("financeVendorPaymentRun.boundaryHandoverBody"),
    t("financeVendorPaymentRun.boundarySteeringNote"),
  ].join(" ");

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("financeVendorPaymentRun.title")}
        description={t("financeVendorPaymentRun.subtitle")}
        searchId="vendor-payment-runs-search"
        searchValue={searchDraft}
        onSearchChange={() => {}}
        searchPlaceholder={t("financeVendorPaymentRun.runNumber")}
        filtersActive={filtersActive}
        onResetFilters={resetFilters}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">
            <BrowseHeaderPrimaryButton
              type="button"
              variant="default"
              size="sm"
              nativeButton={false}
              render={<Link href={`${Routes.finance.vendorPaymentRuns}/new`} />}
              label={t("financeVendorPaymentRun.newRun")}
              shortLabel={t("common.newShort")}
            />
            <BrowseHoverHint
              title={t("financeVendorPaymentRun.title")}
              body={pageHintBody}
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="icon-sm"
                  className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
                  aria-label={t("financeVendorPaymentRun.title")}
                />
              }
            >
              <CircleHelp className="size-3.5" aria-hidden />
            </BrowseHoverHint>
          </div>
        }
      />

      {flashOk ? (
        <div className="shrink-0 rounded-[5px] border border-[var(--status-ok-border)] bg-[var(--status-ok-bg)] px-4 py-3 text-sm text-[var(--status-ok-fg)]">
          {flashOk === "validated" && t("financeVendorPaymentRun.validateAction")}
          {flashOk === "exported" && t("financeVendorPaymentRun.exportMarkAction")}
          {flashOk === "cancelled" && t("financeVendorPaymentRun.cancelAction")}
          {!["validated", "exported", "cancelled"].includes(flashOk) && flashOk}
        </div>
      ) : null}
      {flashError ? (
        <div className="shrink-0 rounded-[5px] border border-[var(--status-bad-border)] bg-[var(--status-bad-bg)] px-4 py-3 text-sm text-[var(--status-bad-fg)]">
          {flashError}
        </div>
      ) : null}

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(COLUMN_IDS, (id) => COL_WIDTHS[id])}
          />
          <AppTableHeader>
            <TableRow>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.runNumber")}
                  sortable={false}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.status")}
                  sortable={false}
                  filterValue={query.status ?? ""}
                  filterActive={Boolean(query.status)}
                  filterOptions={statusFilterOptions}
                  onFilterChange={(value: string) => navigate({ status: (value || undefined) as VendorPaymentRunListQuery["status"] })}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.bankAccount")}
                  sortable={false}
                  filterValue={bankFilter}
                  filterOptions={bankFilterOptions}
                  onFilterChange={setBankFilter}
                  filterActive={Boolean(bankFilter)}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.exportProfile")}
                  sortable={false}
                  filterValue={exportProfileFilter}
                  filterOptions={exportProfileFilterOptions}
                  onFilterChange={setExportProfileFilter}
                  filterActive={Boolean(exportProfileFilter)}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.currency")}
                  sortable={false}
                  filterValue={currencyFilter}
                  filterOptions={currencyFilterOptions}
                  onFilterChange={setCurrencyFilter}
                  filterActive={Boolean(currencyFilter)}
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.governanceColumn")}
                  sortable={false}
                  filterValue={query.governance ?? ""}
                  filterActive={Boolean(query.governance)}
                  filterOptions={governanceFilterOptions}
                  onFilterChange={(value: string) =>
                    navigate({
                      governance: (value || undefined) as VendorPaymentRunListQuery["governance"],
                    })
                  }
                  menuContentClassName="max-h-64 overflow-y-auto"
                />
              </AppTableHead>
              <AppTableHead>
                <AppTableColumnHeader
                  title={t("financeVendorPaymentRun.lastUpdate")}
                  sortable={false}
                  filterValue={updatedFilter}
                  filterOptions={updatedFilterOptions}
                  onFilterChange={setUpdatedFilter}
                  filterActive={Boolean(updatedFilter)}
                  menuContentClassName="min-w-48 max-h-64 overflow-y-auto"
                />
              </AppTableHead>
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={COLUMN_IDS.length}>
                <p>{t("financeVendorPaymentRun.noRuns")}</p>
                <p className="mt-1 text-xs text-muted-foreground">{t("financeVendorPaymentRun.noRunsHint")}</p>
              </AppTableEmptyRow>
            ) : (
              filtered.map((r) => (
                <TableRow key={r.id}>
                  <AppTableCell>
                    <Link href={Routes.finance.vendorPaymentRun(r.id)} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                      {r.runNumber}
                    </Link>
                  </AppTableCell>
                  <AppTableCell>
                    <Badge variant={statusBadgeVariant(r.status)} className="text-xs">
                      {statusLabels[r.status] ?? r.status}
                    </Badge>
                  </AppTableCell>
                  <AppTableCell className="text-muted-foreground">…{r.bankAccountId.slice(-8)}</AppTableCell>
                  <AppTableCell>{r.exportProfileCode ?? "—"}</AppTableCell>
                  <AppTableCell>{r.currencyCode}</AppTableCell>
                  <AppTableCell className="text-xs text-muted-foreground">
                    {t(GOVERNANCE_LIST_I18N[(govMap.get(r.id)?.governanceStatus ?? "none") as VendorPaymentRunGovernanceRowInfo["governanceStatus"]])}
                  </AppTableCell>
                  <AppTableCell>{fmt.dateTime(r.updatedAt)}</AppTableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>
    </ListBrowsePageFrame>
  );
}

"use client";

import { useListSearchQuery } from "@/lib/search/use-list-search-query";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { FinanceDocumentBrowseListShell } from "@/components/finance/FinanceDocumentBrowseListShell";
import { FinanceDocumentScopePopover } from "@/components/finance/FinanceDocumentScopePopover";
import { FinanceHubDocumentViewDialog } from "@/components/finance/FinanceHubDocumentViewDialog";
import { FinanceHubDocumentsBrowseTable } from "@/components/finance/FinanceHubDocumentsBrowseTable";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import { useFinanceDocumentBrowseFilters } from "@/lib/finance/use-finance-document-browse-filters";
import {
  buildFinanceHubDocumentFilterOptions,
  buildFinanceHubExtraSelectOptions,
} from "@/lib/finance/build-finance-hub-document-filter-options";
import { useFinanceHubDocumentListLayout } from "@/lib/finance/use-finance-hub-document-list-layout";
import type {
  FinanceHubDocumentBrowseRow,
  FinanceHubDocumentExtraColumn,
  FinanceHubDocumentViewData,
} from "@/lib/finance/finance-hub-document-list-types";

type Props<T extends FinanceHubDocumentBrowseRow> = {
  titleKey: string;
  searchId: string;
  storageKey: string;
  /** @deprecated Link zu /new — stattdessen createTrailing + createDialog */
  newHref?: string;
  newLabelKey?: string;
  /** Primär-CTA (Button onClick) im Shell-Header */
  createTrailing?: ReactNode;
  /** Create-Dialog als Geschwister der Shell */
  createDialog?: ReactNode;
  canWrite?: boolean;
  countLabelKey: string;
  emptyMessageKey: string;
  statusLabelPrefix: string;
  rows: T[];
  viewById: Record<string, FinanceHubDocumentViewData>;
  extraColumns: FinanceHubDocumentExtraColumn<T>[];
  searchFields?: (row: T) => Array<string | null | undefined>;
};

export function FinanceHubDocumentListShell<T extends FinanceHubDocumentBrowseRow>({
  titleKey,
  searchId,
  storageKey,
  newHref,
  newLabelKey,
  createTrailing,
  createDialog,
  canWrite = false,
  countLabelKey,
  emptyMessageKey,
  statusLabelPrefix,
  rows,
  viewById,
  extraColumns,
  searchFields,
}: Props<T>) {
  const t = useT();
  const listSearchQuery = useListSearchQuery();
  const [documentView, setDocumentView] = useState<FinanceHubDocumentViewData | null>(null);

  const tableLayout = useFinanceHubDocumentListLayout(storageKey, t, extraColumns.length);

  const statusLabels = useMemo(() => {
    const labels: Record<string, string> = {};
    for (const row of rows) {
      if (labels[row.status]) continue;
      const key = `${statusLabelPrefix}${row.status}`;
      const label = t(key);
      labels[row.status] = label === key ? row.status : label;
    }
    return labels;
  }, [rows, statusLabelPrefix, t]);

  const hubFilterOptions = useMemo(
    () => buildFinanceHubDocumentFilterOptions(extraColumns),
    [extraColumns],
  );

  const extraSelectOptions = useMemo(
    () => buildFinanceHubExtraSelectOptions(rows, extraColumns),
    [rows, extraColumns],
  );

  const browseFilters = useFinanceDocumentBrowseFilters(
    rows,
    (row) =>
      searchFields
        ? searchFields(row)
        : [row.documentNumber, row.displayName, row.id, row.status],
    hubFilterOptions,
    listSearchQuery,
  );

  const {
    query,
    filtered,
    filtersActive,
    resetFilters,
  } = browseFilters;

  const scopeFiltersActive =
    browseFilters.statusFilter !== "" ||
    browseFilters.customerFilter.trim() !== "" ||
    browseFilters.idFilter.trim() !== "" ||
    Object.values(browseFilters.extraTextFilters).some((v) => v.trim()) ||
    Object.values(browseFilters.extraSelectFilters).some(Boolean) ||
    Object.values(browseFilters.extraAmountMins).some((v) => v.trim()) ||
    Object.values(browseFilters.extraAmountMaxs).some((v) => v.trim()) ||
    extraColumns.some((_, i) => browseFilters.isDateFilterActive(`extra-${i}`));

  const createButton: ReactNode =
    createTrailing ??
    (newHref && newLabelKey ? (
      <Button variant="default" size="sm" nativeButton={false} render={<Link href={newHref} />}>
        <Plus aria-hidden />
        {t(newLabelKey)}
      </Button>
    ) : null);

  const trailing: ReactNode = createButton;

  return (
    <>
      {createDialog}
      <FinanceHubDocumentViewDialog
        open={documentView !== null}
        onOpenChange={(open) => {
          if (!open) setDocumentView(null);
        }}
        view={documentView}
        canWrite={canWrite}
      />

      <FinanceDocumentBrowseListShell
        title={t(titleKey)}
        searchId={searchId}
        searchValue={query}
        onSearchChange={() => {}}
        filtersActive={filtersActive}
        onResetFilters={resetFilters}
        trailing={trailing}
        toolbarEnd={
          <>
            <FinanceDocumentScopePopover
              filtersActive={scopeFiltersActive}
              statusFilter={browseFilters.statusFilter}
              statusLabels={statusLabels}
              onStatusFilterChange={browseFilters.setStatusFilter}
              customerFilter={browseFilters.customerFilter}
              onCustomerFilterChange={browseFilters.setCustomerFilter}
              idFilter={browseFilters.idFilter}
              onIdFilterChange={browseFilters.setIdFilter}
            />
            <ListTableColumnVisibility
              columns={tableLayout.toggleableColumns}
              visibility={tableLayout.visibility}
              onVisibilityChange={tableLayout.setColumnVisible}
            />
          </>
        }
        count={filtered.length}
        countLabel={t(countLabelKey)}
      >
        <FinanceHubDocumentsBrowseTable
          rows={filtered}
          viewById={viewById}
          statusLabelPrefix={statusLabelPrefix}
          statusLabels={statusLabels}
          emptyMessage={t(emptyMessageKey)}
          extraColumns={extraColumns}
          extraSelectOptions={extraSelectOptions}
          onOpenView={setDocumentView}
          layout={tableLayout}
          browseFilters={browseFilters}
        />
      </FinanceDocumentBrowseListShell>
    </>
  );
}

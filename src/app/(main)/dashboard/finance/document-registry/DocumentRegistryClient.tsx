"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { DocumentComplianceBadge } from "@/components/company/DocumentComplianceBadge";
import { DocumentStatusBadge } from "@/components/company/DocumentStatusBadge";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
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
import { ListTablePrimaryLink } from "@/components/ui/list-table-cells";
import { useT } from "@/i18n/useT";
import {
  DOCUMENT_REGISTRY_DEFAULT_QUERY,
  documentRegistryQueryActive,
  filterDocumentRegistryRows,
  sortDocumentRegistryRows,
} from "@/lib/finance/document-registry-client-query";
import { DOCUMENT_REGISTRY_TYPE_VALUES, type DocumentRegistryRow } from "@/lib/finance/document-registry-types";
import {
  useDocumentRegistryBrowseLayout,
  type DocumentRegistryColumnId,
} from "@/lib/finance/use-document-registry-browse-layout";
import type { ComplianceClassification } from "@/lib/permissions/document-action-permissions";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  listTableNameCellCol,
  listTableTruncateCellCol,
  LIST_TABLE_CELL_MUTED_CLASS,
  LIST_TABLE_CLASS,
} from "@/lib/ui/list-table-patterns";

type Props = {
  entries: DocumentRegistryRow[];
};

function documentStatusLabel(t: (key: string) => string, status: string): string {
  const key = `finance.documentChain.status.${status}`;
  const translated = t(key);
  return translated === key ? status : translated;
}

export function DocumentRegistryClient({ entries }: Props) {
  const t = useT();
  const router = useRouter();
  const fmt = useRegionalFormatters();
  const query = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseQuery, setBrowseQuery] = useState(DOCUMENT_REGISTRY_DEFAULT_QUERY);

  const layout = useDocumentRegistryBrowseLayout(t);
  const resize = (id: DocumentRegistryColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const typeLabels = useMemo(
    () =>
      Object.fromEntries(
        DOCUMENT_REGISTRY_TYPE_VALUES.map((type) => [
          type,
          t(`documentRegistry.types.${typeToI18nKey(type)}`),
        ]),
      ),
    [t],
  );

  const statusLabels = useMemo(() => {
    const statuses = [...new Set(entries.map((e) => e.status))].sort();
    return Object.fromEntries(statuses.map((status) => [status, documentStatusLabel(t, status)]));
  }, [entries, t]);

  const filtered = useMemo(() => {
    const filteredRows = filterDocumentRegistryRows(entries, {
      query,
      type: browseQuery.type,
      status: browseQuery.status,
      statusLabels,
    });
    return sortDocumentRegistryRows(filteredRows, browseQuery.sort, browseQuery.order);
  }, [entries, query, browseQuery, statusLabels]);

  const tableFiltersActive = documentRegistryQueryActive(browseQuery);
  const browseFiltersActive = tableFiltersActive || query.trim() !== "";

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseQuery(DOCUMENT_REGISTRY_DEFAULT_QUERY);
  }

  const sort = browseQuery.sort;
  const order = browseQuery.order;

  function setSort(column: string, sortOrder: "asc" | "desc") {
    setBrowseQuery((prev) => ({ ...prev, sort: column, order: sortOrder }));
  }

  function clearSort() {
    setBrowseQuery((prev) => ({
      ...prev,
      sort: DOCUMENT_REGISTRY_DEFAULT_QUERY.sort,
      order: DOCUMENT_REGISTRY_DEFAULT_QUERY.order,
    }));
  }

  const typeFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...DOCUMENT_REGISTRY_TYPE_VALUES.map((type) => ({
      value: type,
      label: typeLabels[type],
    })),
  ];

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
  ];

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("documentRegistry.title")}
        searchId="document-registry-search"
        searchValue={query}
        onSearchChange={() => {}}
        searchPlaceholder={t("documentRegistry.searchPlaceholder")}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("common.filter")}
              filtersActive={Boolean(browseQuery.type || browseQuery.status)}
              fields={[
                {
                  id: "type",
                  label: t("documentRegistry.typeFilter"),
                  value: browseQuery.type,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, type: value })),
                  options: typeFilterOptions,
                },
                {
                  id: "status",
                  label: t("common.status"),
                  value: browseQuery.status,
                  onChange: (value) => setBrowseQuery((prev) => ({ ...prev, status: value })),
                  options: statusFilterOptions,
                },
              ]}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as DocumentRegistryColumnId, visible)
              }
            />
          </>
        }
      />

      <ListBrowseTableSlot>
        <AppTable className={LIST_TABLE_CLASS}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as DocumentRegistryColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              <AppTableHead onResizeStart={resize("number")}>
                <AppTableColumnHeader
                  title={t("documentRegistry.number")}
                  sortActive={sort === "number"}
                  sortOrder={order === "desc" ? "desc" : "asc"}
                  onSortAsc={() => setSort("number", "asc")}
                  onSortDesc={() => setSort("number", "desc")}
                  onClearSort={clearSort}
                />
              </AppTableHead>
              {layout.isColumnVisible("type") ? (
                <AppTableHead onResizeStart={resize("type")}>
                  <AppTableColumnHeader
                    title={t("documentRegistry.typeFilter")}
                    sortable={false}
                    filterValue={browseQuery.type}
                    filterActive={Boolean(browseQuery.type)}
                    filterOptions={typeFilterOptions}
                    onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, type: value }))}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("common.status")}
                    sortable={false}
                    filterValue={browseQuery.status}
                    filterActive={Boolean(browseQuery.status)}
                    filterOptions={statusFilterOptions}
                    onFilterChange={(value) => setBrowseQuery((prev) => ({ ...prev, status: value }))}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("compliance") ? (
                <AppTableHead onResizeStart={resize("compliance")}>
                  <AppTableColumnHeader title={t("documentRegistry.compliance")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("date") ? (
                <AppTableHead onResizeStart={resize("date")}>
                  <AppTableColumnHeader
                    title={t("common.createdAt")}
                    sortActive={sort === "date"}
                    sortOrder={order === "desc" ? "desc" : "asc"}
                    onSortAsc={() => setSort("date", "asc")}
                    onSortDesc={() => setSort("date", "desc")}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("documentRegistry.noResults")}</AppTableEmptyRow>
            ) : (
              filtered.map((entry) => (
                <TableRow key={`${entry.type}-${entry.id}`}>
                  <AppTableCell className={listTableNameCellCol()}>
                    <ListTablePrimaryLink
                      label={entry.number}
                      onClick={() => router.push(entry.detailHref)}
                    />
                  </AppTableCell>
                  {layout.isColumnVisible("type") ? (
                    <AppTableCell className={listTableTruncateCellCol()}>{entry.typeLabel}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("status") ? (
                    <AppTableCell className="py-2 whitespace-normal">
                      <DocumentStatusBadge
                        status={entry.status}
                        label={statusLabels[entry.status]}
                      />
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("compliance") ? (
                    <AppTableCell className="py-2 whitespace-normal">
                      <DocumentComplianceBadge
                        classification={entry.complianceClassification as ComplianceClassification}
                        retentionYears={entry.retentionYears}
                      />
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("date") ? (
                    <AppTableCell className={listTableTruncateCellCol(LIST_TABLE_CELL_MUTED_CLASS)}>
                      {fmt.date(entry.date)}
                    </AppTableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className="shrink-0 text-xs text-muted-foreground">
        {filtered.length} / {entries.length}
      </p>
    </ListBrowsePageFrame>
  );
}

function typeToI18nKey(type: (typeof DOCUMENT_REGISTRY_TYPE_VALUES)[number]): string {
  const map: Record<(typeof DOCUMENT_REGISTRY_TYPE_VALUES)[number], string> = {
    offer: "offer",
    invoice: "invoice",
    order: "order",
    credit_note: "creditNote",
    dunning: "dunning",
    delivery_note: "deliveryNote",
    proforma_invoice: "proformaInvoice",
    receipt: "receipt",
    expense_receipt: "expenseReceipt",
    payment_confirmation: "paymentConfirmation",
  };
  return map[type];
}

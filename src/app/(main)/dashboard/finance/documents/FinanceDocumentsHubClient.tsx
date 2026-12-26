"use client";

import { useClearListSearchQuery, useListSearchQuery } from "@/lib/search/use-list-search-query";
import Link from "next/link";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { CircleHelp } from "lucide-react";
import { BrowseHoverHint } from "@/components/finance/BrowseHoverHint";
import { DocumentsHubScopePopover } from "@/components/finance/DocumentsHubScopePopover";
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
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS } from "@/components/ui/list-browse-toolbar";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { Button } from "@/components/ui/button";
import { useT } from "@/i18n/useT";
import {
  annotateDocumentsHubSectionSpans,
  buildDocumentsHubTableRows,
  defaultDocumentsHubSectionOrder,
  type DocumentsHubBrowseRow,
  type DocumentsHubSectionKey,
} from "@/lib/finance/documents-hub-table-rows";
import {
  DH_BROWSE_SECTION_CELL_CLASS,
  DH_BROWSE_SECTION_VALUE_CLASS,
  DH_BROWSE_TABLE_CLASS,
  DH_BROWSE_TABLE_ROW_CLASS,
  type DocumentsHubBrowseColumnId,
} from "@/lib/finance/documents-hub-ui-patterns";
import {
  useDocumentsHubBrowseLayout,
} from "@/lib/finance/use-documents-hub-browse-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import {
  LIST_TABLE_PRIMARY_LINK_CLASS,
  listTableTruncateCellCol,
  listTableWrapNameCellCol,
} from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";

type SortColumn = "section" | "title" | "description" | "link";

export function FinanceDocumentsHubClient() {
  const t = useT();
  const layout = useDocumentsHubBrowseLayout(t);
  const resize = (id: DocumentsHubBrowseColumnId) =>
    (e: ReactPointerEvent<HTMLDivElement>) => layout.startResize(id, e);

  const searchQuery = useListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [sectionFilter, setSectionFilter] = useState<DocumentsHubSectionKey | "">("");
  const [sortCol, setSortCol] = useState<SortColumn>("section");
  const [sortOrder, setSortOrder] = useState<TableSortOrder>("asc");

  const tableLabels = useMemo(
    () => ({
      sectionWorkflow: t("finance.documentsHub.sectionWorkflow"),
      sectionDocumentTypes: t("finance.documentsHub.sectionDocumentTypes"),
      sectionRegistry: t("finance.documentsHub.sectionRegistry"),
      sectionPlatform: t("finance.documentsHub.sectionPlatform"),
      linkInbox: t("finance.documentsHub.linkInbox"),
      linkInboxDesc: t("finance.documentsHub.linkInboxDesc"),
      linkOperations: t("finance.documentsHub.linkOperations"),
      linkOperationsDesc: t("finance.documentsHub.linkOperationsDesc"),
      linkRegistry: t("finance.documentsHub.linkRegistry"),
      linkRegistryDesc: t("finance.documentsHub.linkRegistryDesc"),
      linkDeliveryNotes: t("finance.documentsHub.linkDeliveryNotes"),
      linkDeliveryNotesDesc: t("finance.documentsHub.linkDeliveryNotesDesc"),
      linkProforma: t("finance.documentsHub.linkProforma"),
      linkProformaDesc: t("finance.documentsHub.linkProformaDesc"),
      linkReceipts: t("finance.documentsHub.linkReceipts"),
      linkReceiptsDesc: t("finance.documentsHub.linkReceiptsDesc"),
      linkExpenseReceipts: t("finance.documentsHub.linkExpenseReceipts"),
      linkExpenseReceiptsDesc: t("finance.documentsHub.linkExpenseReceiptsDesc"),
      linkPaymentConfirmations: t("finance.documentsHub.linkPaymentConfirmations"),
      linkPaymentConfirmationsDesc: t("finance.documentsHub.linkPaymentConfirmationsDesc"),
      linkPlatform: t("finance.documentsHub.linkPlatform"),
      linkPlatformDesc: t("finance.documentsHub.linkPlatformDesc"),
      openLink: t("projects.list.open"),
    }),
    [t],
  );

  const allRows = useMemo(() => buildDocumentsHubTableRows(tableLabels), [tableLabels]);

  const sectionFilterOptions = useMemo(
    () => [
      { value: "", label: t("financeCentralSteering.filterAll") },
      { value: "workflow", label: t("finance.documentsHub.sectionWorkflow") },
      { value: "document_type", label: t("finance.documentsHub.sectionDocumentTypes") },
      { value: "registry", label: t("finance.documentsHub.sectionRegistry") },
      { value: "platform", label: t("finance.documentsHub.sectionPlatform") },
    ],
    [t],
  );

  const displayRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let rows = allRows.filter((row) => {
      if (sectionFilter && row.sectionKey !== sectionFilter) return false;
      if (!q) return true;
      return row.searchText.toLowerCase().includes(q);
    });

    const mul = sortOrder === "asc" ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      switch (sortCol) {
        case "section":
          return mul * defaultDocumentsHubSectionOrder(a, b);
        case "title":
          return mul * a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
        case "description":
          return mul * a.description.localeCompare(b.description, undefined, { sensitivity: "base" });
        case "link":
          return mul * a.href.localeCompare(b.href, undefined, { sensitivity: "base" });
        default:
          return 0;
      }
    });

    if (sortCol === "section" && sortOrder === "asc" && !sectionFilter) {
      return annotateDocumentsHubSectionSpans(rows);
    }

    return rows.map(
      (row): DocumentsHubBrowseRow => ({
        ...row,
        showSectionCell: true,
        sectionRowSpan: 1,
      }),
    );
  }, [allRows, searchQuery, sectionFilter, sortCol, sortOrder]);

  const tableFiltersActive = Boolean(sectionFilter);
  const sortFiltersActive = sortCol !== "section" || sortOrder !== "asc";
  const browseFiltersActive =
    tableFiltersActive || searchQuery.trim() !== "" || sortFiltersActive;

  function resetBrowseFilters() {
    clearListSearchQuery();
    setSectionFilter("");
    setSortCol("section");
    setSortOrder("asc");
  }

  function setSort(column: SortColumn, order: TableSortOrder) {
    setSortCol(column);
    setSortOrder(order);
  }

  function clearSort() {
    setSortCol("section");
    setSortOrder("asc");
  }

  const pageHintBody = [
    t("finance.documentsHub.subtitle"),
    t("finance.documentsHub.readOnlyCalloutBody"),
    t("finance.documentsHub.viewerNoteBody"),
  ].join(" ");

  const statusHintActions = (
    <>
      <BrowseHoverHint
        title={t("finance.documentsHub.readOnlyCalloutTitle")}
        body={t("finance.documentsHub.readOnlyCalloutBody")}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={t("finance.documentsHub.readOnlyCalloutTitle")}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </BrowseHoverHint>
      <BrowseHoverHint
        title={t("finance.documentsHub.title")}
        body={pageHintBody}
        render={
          <Button
            type="button"
            variant="outline"
            size="icon-sm"
            className={LIST_BROWSE_SHELL_HEADER_ICON_BUTTON_CLASS}
            aria-label={t("finance.documentsHub.title")}
          />
        }
      >
        <CircleHelp className="size-3.5" aria-hidden />
      </BrowseHoverHint>
    </>
  );

  const emptyMessage =
    (searchQuery.trim() || sectionFilter) && displayRows.length === 0
      ? t("common.noResults")
      : null;

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("finance.navigation.documents")}
        searchId="finance-documents-hub-search"
        searchValue={searchQuery}
        onSearchChange={() => {}}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        trailing={
          <div className="flex shrink-0 items-center gap-2 overflow-visible">{statusHintActions}</div>
        }
        toolbarEnd={
          <>
            <DocumentsHubScopePopover
              filtersActive={tableFiltersActive}
              sectionFilter={sectionFilter}
              sectionFilterOptions={sectionFilterOptions}
              onSectionFilterChange={setSectionFilter}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as DocumentsHubBrowseColumnId, visible)
              }
            />
          </>
        }
      />

      <ListBrowseTableSlot>
        <AppTable className={DH_BROWSE_TABLE_CLASS} style={{ minWidth: layout.tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(
              layout.visibleColumnIds as DocumentsHubBrowseColumnId[],
              (id) => layout.getWidth(id as DocumentsHubBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("section") ? (
                <AppTableHead onResizeStart={resize("section")}>
                  <AppTableColumnHeader
                    title={t("finance.documentsHub.colSection")}
                    sortActive={sortCol === "section"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("section", "asc")}
                    onSortDesc={() => setSort("section", "desc")}
                    onClearSort={clearSort}
                    filterActive={Boolean(sectionFilter)}
                    filterOptions={sectionFilterOptions}
                    filterValue={sectionFilter}
                    onFilterChange={(value) =>
                      setSectionFilter((value || "") as DocumentsHubSectionKey | "")
                    }
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("title") ? (
                <AppTableHead onResizeStart={resize("title")}>
                  <AppTableColumnHeader
                    title={t("finance.documentsHub.colTitle")}
                    sortActive={sortCol === "title"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("title", "asc")}
                    onSortDesc={() => setSort("title", "desc")}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("description") ? (
                <AppTableHead onResizeStart={resize("description")}>
                  <AppTableColumnHeader
                    title={t("finance.documentsHub.colDescription")}
                    sortActive={sortCol === "description"}
                    sortOrder={sortOrder}
                    onSortAsc={() => setSort("description", "asc")}
                    onSortDesc={() => setSort("description", "desc")}
                    onClearSort={clearSort}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("link") ? (
                <AppTableHead onResizeStart={resize("link")}>
                  <AppTableColumnHeader title={t("finance.documentsHub.colLink")} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {displayRows.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.visibleColumnIds.length}>
                {emptyMessage ?? t("common.noResults")}
              </AppTableEmptyRow>
            ) : (
              displayRows.map((row) => (
                <TableRow key={row.id} className={DH_BROWSE_TABLE_ROW_CLASS}>
                  {layout.isColumnVisible("section") && row.showSectionCell ? (
                    <AppTableCell
                      rowSpan={row.sectionRowSpan}
                      className={DH_BROWSE_SECTION_CELL_CLASS}
                    >
                      <span className={DH_BROWSE_SECTION_VALUE_CLASS}>{row.sectionLabel}</span>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("title") ? (
                    <AppTableCell className={listTableWrapNameCellCol()}>
                      <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {row.title}
                      </Link>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("description") ? (
                    <AppTableCell className={cn(listTableTruncateCellCol(), "text-sm text-muted-foreground")}>
                      {row.description}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("link") ? (
                    <AppTableCell>
                      <Link href={row.href} className={LIST_TABLE_PRIMARY_LINK_CLASS}>
                        {tableLabels.openLink}
                      </Link>
                    </AppTableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <div className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {t("finance.documentsHub.tableCountLabel", { count: String(displayRows.length) })}
      </div>
    </ListBrowsePageFrame>
  );
}

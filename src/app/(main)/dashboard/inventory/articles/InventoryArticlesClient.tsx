"use client";

import { useClearListSearchQuery, useListSearchQuery, useSetListSearchQuery } from "@/lib/search/use-list-search-query";
import { Eye, Pencil } from "lucide-react";
import { useMemo, useState, useEffect, type PointerEvent as ReactPointerEvent } from "react";
import { useSearchParams } from "next/navigation";
import { appToast } from "@/lib/ui/app-toast";
import { useAtlasCreateQuery } from "@/lib/ai/use-atlas-create-query";
import { InventoryArticleCreateDialog } from "@/components/inventory/InventoryArticleCreateDialog";
import { InventoryArticleViewDialog } from "@/components/inventory/InventoryArticleViewDialog";
import { InventoryWarehouseCreateDialog } from "@/components/inventory/InventoryWarehouseCreateDialog";
import { LIST_TABLE_COUNT_FOOTER_CLASS } from "@/components/list/list-table-filters-classes";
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
import { InventoryBarcodeColumnHeader } from "@/components/inventory/InventoryBarcodeColumnHeader";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListBrowseFiltersPopover } from "@/components/ui/list-browse-filters-popover";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import {
  INVENTORY_ARTICLES_DEFAULT_FILTERS,
  articleMatchesSearch,
  inventoryArticlesFiltersActive,
  type InventoryArticlesBrowseFilters,
} from "@/lib/inventory/inventory-browse-filters";
import type {
  InventoryArticleCategoryRow,
  InventoryArticleRow,
} from "@/lib/inventory/inventory-types";
import type { WarehouseLocationAddress } from "@/lib/inventory/warehouse-location-options";
import { inventoryCategoryLabel } from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLE_STATUS_VALUES } from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLES_TABLE_CLASS } from "@/lib/inventory/inventory-ui-patterns";
import {
  useInventoryArticlesBrowseLayout,
  type InventoryArticlesBrowseColumnId,
} from "@/lib/inventory/use-inventory-articles-browse-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { buildDistinctFilterOptions } from "@/lib/ui/build-distinct-filter-options";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

type Props = {
  articles: InventoryArticleRow[];
  categories: InventoryArticleCategoryRow[];
  locations: WarehouseLocationAddress[];
  canWrite: boolean;
  suggestedArticleNumber?: string | null;
};

export function InventoryArticlesClient({
  articles,
  categories,
  locations,
  canWrite,
  suggestedArticleNumber = null,
}: Props) {
  const t = useT();
  const searchParams = useSearchParams();
  const query = useListSearchQuery();
  const setQuery = useSetListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseFilters, setBrowseFilters] = useState<InventoryArticlesBrowseFilters>(
    INVENTORY_ARTICLES_DEFAULT_FILTERS,
  );
  const [minStockFilter, setMinStockFilter] = useState("");
  const [localCategories, setLocalCategories] = useState(categories);
  const [createOpen, setCreateOpen] = useState(false);
  useAtlasCreateQuery(canWrite, () => setCreateOpen(true));
  const [warehouseOpen, setWarehouseOpen] = useState(false);
  const [editArticle, setEditArticle] = useState<InventoryArticleRow | null>(null);
  const [viewArticle, setViewArticle] = useState<InventoryArticleRow | null>(null);

  useEffect(() => {
    const ok = searchParams.get("ok");
    const error = searchParams.get("error");
    if (ok === "warehouse_created") appToast.success(t("inventory.warehouseCreated"));
    if (error === "duplicate_article_number") appToast.error(t("inventory.duplicateArticleNumber"));
  }, [searchParams, t]);

  useEffect(() => {
    const id = searchParams.get("id");
    if (!id) return;
    const found = articles.find((article) => article.id === id);
    if (found) setViewArticle(found);
  }, [searchParams, articles]);

  const layout = useInventoryArticlesBrowseLayout(t);
  const resize = (id: InventoryArticlesBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const filtered = useMemo(() => {
    return articles.filter((a) => {
      if (browseFilters.status && a.status !== browseFilters.status) return false;
      if (browseFilters.categoryId && a.category_id !== browseFilters.categoryId) return false;
      if (minStockFilter && String(a.min_stock_level ?? 0) !== minStockFilter) return false;
      return articleMatchesSearch(a, query);
    });
  }, [articles, query, browseFilters, minStockFilter]);

  const browseFiltersActive =
    inventoryArticlesFiltersActive(browseFilters, query) || Boolean(minStockFilter);

  function resetBrowseFilters() {
    clearListSearchQuery();
    setMinStockFilter("");
    setBrowseFilters(INVENTORY_ARTICLES_DEFAULT_FILTERS);
  }

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...INVENTORY_ARTICLE_STATUS_VALUES.map((s) => ({
      value: s,
      label: t(`inventory.status.${s}`),
    })),
  ];

  const categoryFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...localCategories.map((c) => ({ value: c.id, label: c.name })),
  ];

  const allLabel = t("projects.list.statusAll");
  const minStockFilterOptions = useMemo(
    () => buildDistinctFilterOptions(articles.map((a) => a.min_stock_level), allLabel),
    [articles, allLabel],
  );

  const tableMinWidth = useMemo(
    () => layout.visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [layout],
  );

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("inventory.articlesTitle")}
        searchId="inventory-articles-search"
        searchValue={query}
        onSearchChange={setQuery}
        barcodeMode
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <>
            <ListBrowseFiltersPopover
              title={t("inventory.filtersTitle")}
              filtersActive={Boolean(
                browseFilters.status || browseFilters.categoryId || minStockFilter,
              )}
              fields={[
                {
                  id: "status",
                  label: t("inventory.colStatus"),
                  value: browseFilters.status,
                  onChange: (value) => setBrowseFilters((f) => ({ ...f, status: value })),
                  options: statusFilterOptions,
                },
                {
                  id: "category",
                  label: t("inventory.colCategory"),
                  value: browseFilters.categoryId,
                  onChange: (value) => setBrowseFilters((f) => ({ ...f, categoryId: value })),
                  options: categoryFilterOptions,
                },
                {
                  id: "minStock",
                  label: t("inventory.colMinStock"),
                  value: minStockFilter,
                  onChange: setMinStockFilter,
                  options: minStockFilterOptions,
                },
              ]}
            />
            <ListTableColumnVisibility
              columns={layout.toggleableColumns}
              visibility={layout.visibility}
              onVisibilityChange={(id, visible) =>
                layout.setColumnVisible(id as InventoryArticlesBrowseColumnId, visible)
              }
            />
          </>
        }
      />

      <InventoryArticleCreateDialog
        key={createOpen ? `create-${suggestedArticleNumber ?? ""}` : "create-closed"}
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        categories={localCategories}
        onCategoriesChange={setLocalCategories}
        suggestedArticleNumber={suggestedArticleNumber}
      />
      <InventoryArticleCreateDialog
        open={!!editArticle}
        onOpenChange={(open) => !open && setEditArticle(null)}
        mode="edit"
        article={editArticle}
        categories={localCategories}
        onCategoriesChange={setLocalCategories}
      />
      <InventoryWarehouseCreateDialog
        open={warehouseOpen}
        onOpenChange={setWarehouseOpen}
        locations={locations}
      />
      <InventoryArticleViewDialog
        open={!!viewArticle}
        onOpenChange={(open) => !open && setViewArticle(null)}
        article={viewArticle}
      />

      <ListBrowseTableSlot>
        <AppTable className={INVENTORY_ARTICLES_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as InventoryArticlesBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("articleNumber") ? (
                <AppTableHead onResizeStart={resize("articleNumber")}>
                  <InventoryBarcodeColumnHeader
                    title={t("inventory.colArticleNumber")}
                    value={query}
                    onChange={setQuery}
                    placeholder={t("inventory.barcodeSearchPlaceholder")}
                    filterActive={Boolean(query.trim())}
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("barcode") ? (
                <AppTableHead onResizeStart={resize("barcode")}>
                  <InventoryBarcodeColumnHeader
                    title={t("inventory.colBarcode")}
                    value={query}
                    onChange={setQuery}
                    placeholder={t("inventory.barcodeSearchPlaceholder")}
                    filterActive={Boolean(query.trim())}
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("name") ? (
                <AppTableHead onResizeStart={resize("name")}>
                  <AppTableColumnHeader
                    title={t("inventory.colName")}
                    sortable={false}
                    filterActive={Boolean(query.trim())}
                    filterPanel={
                      <TableColumnTextFilter
                        value={query}
                        onChange={setQuery}
                        placeholder={`${t("common.search")}…`}
                      />
                    }
                    menuContentClassName="min-w-48"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("category") ? (
                <AppTableHead onResizeStart={resize("category")}>
                  <AppTableColumnHeader
                    title={t("inventory.colCategory")}
                    sortable={false}
                    filterValue={browseFilters.categoryId}
                    filterOptions={categoryFilterOptions}
                    onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, categoryId: v }))}
                    filterActive={Boolean(browseFilters.categoryId)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("unit") ? (
                <AppTableHead onResizeStart={resize("unit")}>
                  <AppTableColumnHeader title={t("inventory.colUnit")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("status") ? (
                <AppTableHead onResizeStart={resize("status")}>
                  <AppTableColumnHeader
                    title={t("inventory.colStatus")}
                    sortable={false}
                    filterValue={browseFilters.status}
                    filterOptions={statusFilterOptions}
                    onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, status: v }))}
                    filterActive={Boolean(browseFilters.status)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("minStock") ? (
                <AppTableHead onResizeStart={resize("minStock")}>
                  <AppTableColumnHeader
                    title={t("inventory.colMinStock")}
                    sortable={false}
                    filterValue={minStockFilter}
                    filterOptions={minStockFilterOptions}
                    onFilterChange={setMinStockFilter}
                    filterActive={Boolean(minStockFilter)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("actions") ? (
                <AppTableHead onResizeStart={resize("actions")}>
                  <AppTableColumnHeader title={t("finance.planBudget.colActions")} sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("inventory.noArticles")}</AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const rowActions: ListTableRowAction[] = [
                  {
                    id: "view",
                    label: t("common.details"),
                    icon: <Eye className="size-4" aria-hidden />,
                    onSelect: () => setViewArticle(row),
                  },
                  ...(canWrite
                    ? [
                        {
                          id: "edit",
                          label: t("common.edit"),
                          icon: <Pencil className="size-4" aria-hidden />,
                          onSelect: () => setEditArticle(row),
                          separatorBefore: true,
                        },
                      ]
                    : []),
                ];

                return (
                <AppTableContextRow key={row.id} contextMenuActions={rowActions}>
                  {layout.isColumnVisible("articleNumber") ? (
                    <AppTableCell className="font-mono text-sm">{row.article_number}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("barcode") ? (
                    <AppTableCell className="font-mono text-xs">{row.barcode || "—"}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("name") ? (
                    <AppTableCell className={listTableNameCellCol()}>{row.name}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("category") ? (
                    <AppTableCell>{inventoryCategoryLabel(row)}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("unit") ? (
                    <AppTableCell>{row.unit}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("status") ? (
                    <AppTableCell>
                      <Badge variant={entityStatusBadgeVariant(row.status)}>
                        {t(`inventory.status.${row.status}`)}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("minStock") ? (
                    <AppTableCell className="tabular-nums">{row.min_stock_level}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("actions") ? (
                    <AppTableCell>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon-sm" onClick={() => setViewArticle(row)}>
                          <Eye className="size-4" />
                        </Button>
                        {canWrite ? (
                          <Button type="button" variant="ghost" size="icon-sm" onClick={() => setEditArticle(row)}>
                            <Pencil className="size-4" />
                          </Button>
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
        {filtered.length} / {articles.length}
      </p>
    </ListBrowsePageFrame>
  );
}

"use client";

import { useClearListSearchQuery, useListSearchQuery, useSetListSearchQuery } from "@/lib/search/use-list-search-query";
import { useEffect, useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useSearchParams } from "next/navigation";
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
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { InventoryBarcodeColumnHeader } from "@/components/inventory/InventoryBarcodeColumnHeader";
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { Badge } from "@/components/ui/badge";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import {
  INVENTORY_STOCK_DEFAULT_FILTERS,
  formatInventoryStockMobileLocationLine,
  inventoryStockFiltersActiveWithQuery,
  articlesBelowMinAcrossWarehouses,
  normalizeInventoryScanInput,
  stockLevelMatchesSearch,
  type InventoryStockBrowseFilters,
} from "@/lib/inventory/inventory-browse-filters";
import type { InventoryStockLevelRow, InventoryWarehouseRow } from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLES_TABLE_CLASS } from "@/lib/inventory/inventory-ui-patterns";
import {
  useInventoryStockBrowseLayout,
  type InventoryStockBrowseColumnId,
} from "@/lib/inventory/use-inventory-stock-browse-layout";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { buildDistinctFilterOptions } from "@/lib/ui/build-distinct-filter-options";
import { listTableNameCellCol } from "@/lib/ui/list-table-patterns";
import { cn } from "@/lib/utils";
import { appToast } from "@/lib/ui/app-toast";

type Props = {
  stockLevels: InventoryStockLevelRow[];
  warehouses: InventoryWarehouseRow[];
  ok?: string;
};

export function InventoryStockClient({ stockLevels, warehouses, ok }: Props) {
  const t = useT();
  const searchParams = useSearchParams();
  useEffect(() => {
    if (ok === "warehouse_created") appToast.success(t("inventory.warehouseCreated"));
  }, [ok, t]);
  const query = useListSearchQuery();
  const setQuery = useSetListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseFilters, setBrowseFilters] = useState<InventoryStockBrowseFilters>(() => ({
    ...INVENTORY_STOCK_DEFAULT_FILTERS,
    warehouseId: searchParams.get("warehouse") ?? "",
  }));
  const [onHandFilter, setOnHandFilter] = useState("");
  const [reservedFilter, setReservedFilter] = useState("");
  const layout = useInventoryStockBrowseLayout(t);
  const resize = (id: InventoryStockBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const belowMinArticleNumbers = useMemo(
    () => new Set(articlesBelowMinAcrossWarehouses(stockLevels).map((item) => item.articleNumber)),
    [stockLevels],
  );

  const filtered = useMemo(() => {
    return stockLevels.filter((row) => {
      if (browseFilters.warehouseId && row.warehouse_id !== browseFilters.warehouseId) return false;
      if (
        browseFilters.belowMinOnly &&
        !belowMinArticleNumbers.has(row.articles?.article_number ?? "")
      ) {
        return false;
      }
      if (onHandFilter && String(row.quantity_on_hand) !== onHandFilter) return false;
      if (reservedFilter && String(row.quantity_reserved) !== reservedFilter) return false;
      return stockLevelMatchesSearch(row, query);
    });
  }, [stockLevels, query, browseFilters, onHandFilter, reservedFilter, belowMinArticleNumbers]);

  const browseFiltersActive =
    inventoryStockFiltersActiveWithQuery(browseFilters, query) ||
    Boolean(onHandFilter || reservedFilter);

  function resetBrowseFilters() {
    clearListSearchQuery();
    setOnHandFilter("");
    setReservedFilter("");
    setBrowseFilters(INVENTORY_STOCK_DEFAULT_FILTERS);
  }

  const warehouseFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
  ];

  const availabilityFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    { value: "below_min", label: t("inventory.filterBelowMinStock") },
  ];

  const allLabel = t("projects.list.statusAll");
  const onHandFilterOptions = useMemo(
    () => buildDistinctFilterOptions(stockLevels.map((r) => r.quantity_on_hand), allLabel),
    [stockLevels, allLabel],
  );
  const reservedFilterOptions = useMemo(
    () => buildDistinctFilterOptions(stockLevels.map((r) => r.quantity_reserved), allLabel),
    [stockLevels, allLabel],
  );

  const tableMinWidth = useMemo(
    () => layout.visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [layout],
  );

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("inventory.stockTitle")}
        searchId="inventory-stock-search"
        searchValue={query}
        onSearchChange={setQuery}
        barcodeMode
        onBarcodeDetected={(code) => {
          const next = normalizeInventoryScanInput(code);
          setQuery(next);
          const hit = stockLevels.some((row) => stockLevelMatchesSearch(row, next));
          if (!hit) appToast.warning(t("inventory.scanNoMatch"));
        }}
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as InventoryStockBrowseColumnId, visible)
            }
          />
        }
      />
      <ListBrowseTableSlot>
        <AppTable className={INVENTORY_ARTICLES_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as InventoryStockBrowseColumnId),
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
              {layout.isColumnVisible("articleName") ? (
                <AppTableHead onResizeStart={resize("articleName")}>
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
              {layout.isColumnVisible("warehouse") ? (
                <AppTableHead onResizeStart={resize("warehouse")}>
                  <AppTableColumnHeader
                    title={t("inventory.colWarehouse")}
                    sortable={false}
                    filterValue={browseFilters.warehouseId}
                    filterOptions={warehouseFilterOptions}
                    onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, warehouseId: v }))}
                    filterActive={Boolean(browseFilters.warehouseId)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("onHand") ? (
                <AppTableHead onResizeStart={resize("onHand")}>
                  <AppTableColumnHeader
                    title={t("inventory.colOnHand")}
                    sortable={false}
                    filterValue={onHandFilter}
                    filterOptions={onHandFilterOptions}
                    onFilterChange={setOnHandFilter}
                    filterActive={Boolean(onHandFilter)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("reserved") ? (
                <AppTableHead onResizeStart={resize("reserved")}>
                  <AppTableColumnHeader
                    title={t("inventory.colReserved")}
                    sortable={false}
                    filterValue={reservedFilter}
                    filterOptions={reservedFilterOptions}
                    onFilterChange={setReservedFilter}
                    filterActive={Boolean(reservedFilter)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("available") ? (
                <AppTableHead onResizeStart={resize("available")}>
                  <AppTableColumnHeader
                    title={t("inventory.colAvailable")}
                    sortable={false}
                    filterValue={browseFilters.belowMinOnly ? "below_min" : ""}
                    filterOptions={availabilityFilterOptions}
                    onFilterChange={(v) =>
                      setBrowseFilters((f) => ({ ...f, belowMinOnly: v === "below_min" }))
                    }
                    filterActive={browseFilters.belowMinOnly}
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>
                <span className="block">{t("inventory.noStock")}</span>
                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                  {t("inventory.stockZeroHint")}
                </span>
              </AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const available = row.quantity_on_hand - row.quantity_reserved;
                const belowMin = belowMinArticleNumbers.has(row.articles?.article_number ?? "");
                return (
                  <TableRow key={row.id} className={cn(belowMin && "bg-destructive/5")}>
                    {layout.isColumnVisible("articleNumber") ? (
                      <AppTableCell className="font-mono text-sm">
                        {row.articles?.article_number ?? "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("articleName") ? (
                      <AppTableCell className={listTableNameCellCol()}>
                        <div className="flex items-center gap-2">
                          <span>{row.articles?.name ?? "—"}</span>
                          {belowMin ? (
                            <Badge variant="danger">
                              Min.
                            </Badge>
                          ) : null}
                        </div>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("warehouse") ? (
                      <AppTableCell
                        data-mobile-browse-value={formatInventoryStockMobileLocationLine({
                          warehouseName: row.warehouses?.name,
                          quantityOnHand: row.quantity_on_hand,
                          quantityReserved: row.quantity_reserved,
                          unit: row.articles?.unit,
                          availableLabel: t("inventory.colAvailable"),
                        })}
                      >
                        {row.warehouses?.name ?? "—"}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("onHand") ? (
                      <AppTableCell className="tabular-nums">{row.quantity_on_hand}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("reserved") ? (
                      <AppTableCell className="tabular-nums">{row.quantity_reserved}</AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("available") ? (
                      <AppTableCell className="tabular-nums">{available}</AppTableCell>
                    ) : null}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>
      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} / {stockLevels.length}
      </p>
    </ListBrowsePageFrame>
  );
}

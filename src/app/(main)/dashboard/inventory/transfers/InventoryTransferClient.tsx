"use client";

import { useClearListSearchQuery, useListSearchQuery, useSetListSearchQuery } from "@/lib/search/use-list-search-query";
import { useMemo, useState, type PointerEvent as ReactPointerEvent } from "react";
import { InventoryTransferDialog } from "@/components/inventory/InventoryTransferDialog";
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
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import {
  INVENTORY_TRANSFERS_DEFAULT_FILTERS,
  inventoryTransfersFiltersActive,
  transferMatchesSearch,
  type InventoryTransfersBrowseFilters,
} from "@/lib/inventory/inventory-browse-filters";
import type { InventoryArticleRow, InventoryMovementRow, InventoryWarehouseRow } from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLES_TABLE_CLASS } from "@/lib/inventory/inventory-ui-patterns";
import {
  useInventoryTransfersBrowseLayout,
  type InventoryTransfersBrowseColumnId,
} from "@/lib/inventory/use-inventory-transfers-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";

type Props = {
  transfers: InventoryMovementRow[];
  articles: InventoryArticleRow[];
  warehouses: InventoryWarehouseRow[];
  stockLevels?: { article_id: string; warehouse_id: string; quantity_on_hand: number }[];
  canWrite: boolean;
};

export function InventoryTransferClient({ transfers, articles, warehouses, stockLevels = [], canWrite }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const query = useListSearchQuery();
  const setQuery = useSetListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [open, setOpen] = useState(false);
  const [browseFilters, setBrowseFilters] = useState<InventoryTransfersBrowseFilters>(
    INVENTORY_TRANSFERS_DEFAULT_FILTERS,
  );
  const layout = useInventoryTransfersBrowseLayout(t);
  const resize = (id: InventoryTransfersBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const warehouseFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ];

  const directionFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    { value: "transfer_out", label: t("inventory.movementType.transfer_out") },
    { value: "transfer_in", label: t("inventory.movementType.transfer_in") },
  ];

  const filtered = useMemo(() => {
    return transfers.filter((row) => {
      if (browseFilters.warehouseId && row.warehouse_id !== browseFilters.warehouseId) return false;
      if (browseFilters.direction && row.movement_type !== browseFilters.direction) return false;
      return transferMatchesSearch(row, query);
    });
  }, [transfers, query, browseFilters]);

  const browseFiltersActive = inventoryTransfersFiltersActive(browseFilters, query);

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseFilters(INVENTORY_TRANSFERS_DEFAULT_FILTERS);
  }

  const tableMinWidth = useMemo(
    () => layout.visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [layout],
  );

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("inventory.transfersTitle")}
        searchId="inventory-transfers-search"
        searchValue={query}
        onSearchChange={setQuery}
        barcodeMode
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as InventoryTransfersBrowseColumnId, visible)
            }
          />
        }
      />

      <ListBrowseTableSlot>
        <AppTable className={INVENTORY_ARTICLES_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as InventoryTransfersBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("createdAt") ? (
                <AppTableHead onResizeStart={resize("createdAt")}>
                  <AppTableColumnHeader title={t("inventory.colCreatedAt")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("article") ? (
                <AppTableHead onResizeStart={resize("article")}>
                  <AppTableColumnHeader
                    title={t("inventory.colArticle")}
                    sortable={false}
                    filterActive={Boolean(query.trim())}
                    filterPanel={
                      <TableColumnTextFilter
                        value={query}
                        onChange={setQuery}
                        placeholder={t("inventory.barcodeSearchPlaceholder")}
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
              {layout.isColumnVisible("direction") ? (
                <AppTableHead onResizeStart={resize("direction")}>
                  <AppTableColumnHeader
                    title={t("inventory.colMovementType")}
                    sortable={false}
                    filterValue={browseFilters.direction}
                    filterOptions={directionFilterOptions}
                    onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, direction: v }))}
                    filterActive={Boolean(browseFilters.direction)}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("quantity") ? (
                <AppTableHead onResizeStart={resize("quantity")}>
                  <AppTableColumnHeader title={t("inventory.colQuantity")} sortable={false} />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("notes") ? (
                <AppTableHead onResizeStart={resize("notes")}>
                  <AppTableColumnHeader title={t("inventory.colNotes")} sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>
                {t("inventory.noTransfers")}
              </AppTableEmptyRow>
            ) : (
              filtered.map((row) => (
                <TableRow key={row.id}>
                  {layout.isColumnVisible("createdAt") ? (
                    <AppTableCell>{fmt.dateTime(row.created_at)}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("article") ? (
                    <AppTableCell>
                      {row.articles
                        ? `${row.articles.article_number} — ${row.articles.name}`
                        : "—"}
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("warehouse") ? (
                    <AppTableCell>{row.warehouses?.name ?? "—"}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("direction") ? (
                    <AppTableCell>{t(`inventory.movementType.${row.movement_type}`)}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("quantity") ? (
                    <AppTableCell className="tabular-nums">{row.quantity_delta}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("notes") ? (
                    <AppTableCell className="max-w-[200px] truncate">{row.notes ?? "—"}</AppTableCell>
                  ) : null}
                </TableRow>
              ))
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>

      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filtered.length} / {transfers.length}
      </p>

      <InventoryTransferDialog
        open={open}
        onOpenChange={setOpen}
        articles={articles}
        warehouses={warehouses}
        stockLevels={stockLevels}
      />
    </ListBrowsePageFrame>
  );
}

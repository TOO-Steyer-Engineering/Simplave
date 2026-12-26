"use client";

import { useClearListSearchQuery, useListSearchQuery, useSetListSearchQuery } from "@/lib/search/use-list-search-query";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { InventoryReservationCreateDialog } from "@/components/inventory/InventoryReservationCreateDialog";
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
import { TableColumnTextFilter } from "@/components/ui/table-column-text-filter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import { cancelReservationAction } from "@/app/(main)/dashboard/inventory/articles/actions";
import {
  INVENTORY_RESERVATIONS_DEFAULT_FILTERS,
  inventoryReservationsFiltersActive,
  reservationMatchesSearch,
  type InventoryReservationsBrowseFilters,
} from "@/lib/inventory/inventory-browse-filters";
import type {
  InventoryArticleRow,
  InventoryReservationRow,
  InventoryWarehouseRow,
} from "@/lib/inventory/inventory-types";
import { INVENTORY_RESERVATION_STATUS_VALUES } from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLES_TABLE_CLASS } from "@/lib/inventory/inventory-ui-patterns";
import {
  useInventoryReservationsBrowseLayout,
  type InventoryReservationsBrowseColumnId,
} from "@/lib/inventory/use-inventory-reservations-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

type Props = {
  reservations: InventoryReservationRow[];
  articles: InventoryArticleRow[];
  warehouses: InventoryWarehouseRow[];
  canWrite: boolean;
};

export function InventoryReservationsClient({
  reservations,
  articles,
  warehouses,
  canWrite,
}: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const query = useListSearchQuery();
  const setQuery = useSetListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseFilters, setBrowseFilters] = useState<InventoryReservationsBrowseFilters>(
    INVENTORY_RESERVATIONS_DEFAULT_FILTERS,
  );
  const [createOpen, setCreateOpen] = useState(false);
  const layout = useInventoryReservationsBrowseLayout(t);
  const resize = (id: InventoryReservationsBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  const statusOptions = INVENTORY_RESERVATION_STATUS_VALUES.map((s) => ({
    value: s,
    label: t(`inventory.reservationStatus.${s}`),
  }));

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...statusOptions,
  ];

  const warehouseFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...warehouses.map((w) => ({ value: w.id, label: w.name })),
  ];

  const filtered = useMemo(() => {
    return reservations.filter((row) => {
      if (browseFilters.status && row.status !== browseFilters.status) return false;
      if (browseFilters.warehouseId && row.warehouse_id !== browseFilters.warehouseId) return false;
      return reservationMatchesSearch(row, query);
    });
  }, [reservations, query, browseFilters]);

  const browseFiltersActive = inventoryReservationsFiltersActive(browseFilters, query);

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseFilters(INVENTORY_RESERVATIONS_DEFAULT_FILTERS);
  }

  function handleCancel(id: string) {
    startTransition(async () => {
      await cancelReservationAction(id);
      router.refresh();
    });
  }

  const tableMinWidth = useMemo(
    () => layout.visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [layout],
  );

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("inventory.reservationsTitle")}
        searchId="inventory-reservations-search"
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
              layout.setColumnVisible(id as InventoryReservationsBrowseColumnId, visible)
            }
          />
        }
      />

      <InventoryReservationCreateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        articles={articles}
        warehouses={warehouses}
      />

      <ListBrowseTableSlot>
        <AppTable className={INVENTORY_ARTICLES_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as InventoryReservationsBrowseColumnId),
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
              {layout.isColumnVisible("quantity") ? (
                <AppTableHead onResizeStart={resize("quantity")}>
                  <AppTableColumnHeader title={t("inventory.colQuantity")} sortable={false} />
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
              {layout.isColumnVisible("actions") ? (
                <AppTableHead onResizeStart={resize("actions")}>
                  <AppTableColumnHeader title={t("finance.planBudget.colActions")} sortable={false} />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("inventory.noReservations")}</AppTableEmptyRow>
            ) : (
              filtered.map((row) => {
                const rowActions: ListTableRowAction[] =
                  canWrite && row.status === "active"
                    ? [
                        {
                          id: "cancel",
                          label: t("inventory.cancelReservation"),
                          onSelect: () => handleCancel(row.id),
                          disabled: pending,
                        },
                      ]
                    : [];

                return (
                <AppTableContextRow key={row.id} contextMenuActions={rowActions}>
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
                  {layout.isColumnVisible("quantity") ? (
                    <AppTableCell className="tabular-nums">{row.quantity}</AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("status") ? (
                    <AppTableCell>
                      <Badge variant={entityStatusBadgeVariant(row.status)}>
                        {t(`inventory.reservationStatus.${row.status}`)}
                      </Badge>
                    </AppTableCell>
                  ) : null}
                  {layout.isColumnVisible("actions") ? (
                    <AppTableCell>
                      {canWrite && row.status === "active" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={pending}
                          onClick={() => handleCancel(row.id)}
                        >
                          {t("inventory.cancelReservation")}
                        </Button>
                      ) : null}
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
        {filtered.length} / {reservations.length}
      </p>
    </ListBrowsePageFrame>
  );
}

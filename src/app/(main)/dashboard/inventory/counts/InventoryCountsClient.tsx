"use client";

import {
  useClearListSearchQuery,
  useListSearchQuery,
  useSetListSearchQuery,
} from "@/lib/search/use-list-search-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Download } from "lucide-react";
import { useEffect, useMemo, useState, useTransition, type PointerEvent as ReactPointerEvent } from "react";
import { InventoryBarcodeColumnHeader } from "@/components/inventory/InventoryBarcodeColumnHeader";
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AppTableColumnHeader } from "@/components/ui/app-table-column-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ListBrowsePageFrame } from "@/components/ui/list-browse-page-frame";
import { ListBrowsePageHeader } from "@/components/ui/list-browse-page-header";
import { ListBrowseTableColGroup } from "@/components/ui/list-browse-table-colgroup";
import { ListBrowseTableSlot } from "@/components/ui/list-browse-table-layout";
import { ListTableColumnVisibility } from "@/components/ui/list-table-column-visibility";
import { useT } from "@/i18n/useT";
import {
  completeStockCountAction,
  updateStockCountLineAction,
} from "@/app/(main)/dashboard/inventory/articles/actions";
import {
  INVENTORY_COUNTS_DEFAULT_FILTERS,
  countLineMatchesSearch,
  inventoryCountLineMatchesProgress,
  inventoryCountLineMatchesVarianceMode,
  inventoryCountLineVariance,
  inventoryCountsFiltersActive,
  type InventoryCountsBrowseFilters,
} from "@/lib/inventory/inventory-browse-filters";
import {
  buildInventoryCountCsv,
  downloadInventoryCountCsv,
} from "@/lib/inventory/export-inventory-count-csv";
import type {
  InventoryStockCountLineRow,
  InventoryStockCountRow,
  InventoryWarehouseRow,
} from "@/lib/inventory/inventory-types";
import { INVENTORY_COUNT_STATUS_VALUES } from "@/lib/inventory/inventory-types";
import { INVENTORY_ARTICLES_TABLE_CLASS } from "@/lib/inventory/inventory-ui-patterns";
import {
  useInventoryCountLinesBrowseLayout,
  type InventoryCountLinesBrowseColumnId,
} from "@/lib/inventory/use-inventory-count-lines-browse-layout";
import { useRegionalFormatters } from "@/lib/regional/RegionalFormattersContext";
import { listBrowseTableColGroup } from "@/lib/ui/list-browse-table";
import { buildDistinctFilterOptions } from "@/lib/ui/build-distinct-filter-options";
import { appToast } from "@/lib/ui/app-toast";
import { entityStatusBadgeVariant } from "@/lib/ui/status-badge-variants";

type Props = {
  counts: InventoryStockCountRow[];
  lines: InventoryStockCountLineRow[];
  warehouses: InventoryWarehouseRow[];
  canWrite: boolean;
};

function varianceCellClass(variance: number | null): string {
  if (variance == null) return "tabular-nums text-muted-foreground";
  if (variance === 0) return "tabular-nums text-[var(--status-ok-fg)]";
  if (variance > 0) return "tabular-nums font-medium text-[var(--status-warn-fg)]";
  return "tabular-nums font-medium text-destructive";
}

export function InventoryCountsClient({ counts, lines, warehouses, canWrite }: Props) {
  const t = useT();
  const fmt = useRegionalFormatters();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const query = useListSearchQuery();
  const setQuery = useSetListSearchQuery();
  const clearListSearchQuery = useClearListSearchQuery();
  const [browseFilters, setBrowseFilters] = useState<InventoryCountsBrowseFilters>(
    INVENTORY_COUNTS_DEFAULT_FILTERS,
  );
  const [completeOpen, setCompleteOpen] = useState(false);
  const [selectedCountId, setSelectedCountId] = useState<string | null>(() => {
    const fromUrl = searchParams.get("id");
    if (fromUrl && counts.some((count) => count.id === fromUrl)) return fromUrl;
    return counts.find((c) => c.status !== "completed")?.id ?? counts[0]?.id ?? null;
  });
  const layout = useInventoryCountLinesBrowseLayout(t);
  const resize = (id: InventoryCountLinesBrowseColumnId) => (e: ReactPointerEvent<HTMLDivElement>) =>
    layout.startResize(id, e);

  useEffect(() => {
    const ok = searchParams.get("ok");
    if (ok === "count_created") appToast.success(t("inventory.countCreated"));
    if (ok === "count_completed") appToast.success(t("inventory.countCompleted"));
  }, [searchParams, t]);

  const selectedCount = counts.find((c) => c.id === selectedCountId);

  const warehouseFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
  ];

  const statusFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    ...INVENTORY_COUNT_STATUS_VALUES.map((s) => ({
      value: s,
      label: t(`inventory.countStatus.${s}`),
    })),
  ];

  const allLabel = t("projects.list.statusAll");
  const countDateFilterOptions = useMemo(
    () => buildDistinctFilterOptions(counts.map((c) => c.count_date), allLabel),
    [counts, allLabel],
  );

  const varianceFilterOptions = [
    { value: "", label: t("projects.list.statusAll") },
    { value: "any", label: t("inventory.filterVarianceOnly") },
    { value: "over", label: t("inventory.filterVarianceOver") },
    { value: "under", label: t("inventory.filterVarianceUnder") },
    { value: "match", label: t("inventory.filterVarianceMatch") },
  ];

  const filteredCounts = useMemo(() => {
    return counts.filter((c) => {
      if (browseFilters.warehouseId && c.warehouse_id !== browseFilters.warehouseId) return false;
      if (browseFilters.status && c.status !== browseFilters.status) return false;
      if (browseFilters.countDate && c.count_date !== browseFilters.countDate) return false;
      return true;
    });
  }, [counts, browseFilters]);

  const selectedLines = useMemo(
    () => lines.filter((l) => l.stock_count_id === selectedCountId),
    [lines, selectedCountId],
  );

  const lineStats = useMemo(() => {
    const total = selectedLines.length;
    const counted = selectedLines.filter((l) => l.counted_quantity != null).length;
    const uncounted = total - counted;
    const withVariance = selectedLines.filter((l) => {
      const v = inventoryCountLineVariance(l);
      return v != null && v !== 0;
    }).length;
    return { total, counted, uncounted, withVariance };
  }, [selectedLines]);

  const filteredLines = useMemo(() => {
    return selectedLines.filter((line) => {
      if (!inventoryCountLineMatchesVarianceMode(line, browseFilters.varianceMode)) return false;
      if (!inventoryCountLineMatchesProgress(line, browseFilters.lineProgress)) return false;
      return countLineMatchesSearch(line, query);
    });
  }, [selectedLines, query, browseFilters]);

  const browseFiltersActive = inventoryCountsFiltersActive(browseFilters, query);

  function resetBrowseFilters() {
    clearListSearchQuery();
    setBrowseFilters(INVENTORY_COUNTS_DEFAULT_FILTERS);
  }

  function handleLineUpdate(lineId: string, value: string) {
    const qty = parseFloat(value);
    if (Number.isNaN(qty)) return;
    startTransition(async () => {
      await updateStockCountLineAction(lineId, qty);
      router.refresh();
    });
  }

  function handleComplete() {
    if (!selectedCountId) return;
    startTransition(async () => {
      await completeStockCountAction(selectedCountId);
      setCompleteOpen(false);
      router.refresh();
    });
  }

  function exportCsv() {
    if (!selectedCount) return;
    const content = buildInventoryCountCsv(selectedCount, selectedLines, {
      warehouse: t("inventory.colWarehouse"),
      countDate: t("inventory.countDate"),
      articleNumber: t("inventory.colArticleNumber"),
      name: t("inventory.colName"),
      unit: t("inventory.colUnit"),
      expected: t("inventory.expectedQty"),
      counted: t("inventory.countedQty"),
      variance: t("inventory.variance"),
    });
    const warehouseCode = selectedCount.warehouses?.code ?? "count";
    downloadInventoryCountCsv(`inventur-${warehouseCode}-${selectedCount.count_date}.csv`, content);
  }

  const tableMinWidth = useMemo(
    () => layout.visibleColumnIds.reduce((sum, id) => sum + layout.getWidth(id), 0),
    [layout],
  );

  const isEditable = canWrite && selectedCount?.status !== "completed";

  return (
    <ListBrowsePageFrame>
      <ListBrowsePageHeader
        title={t("inventory.countsTitle")}
        searchId="inventory-counts-search"
        searchValue={query}
        onSearchChange={setQuery}
        barcodeMode
        grow={false}
        filtersActive={browseFiltersActive}
        onResetFilters={resetBrowseFilters}
        exportActions={
          selectedCount ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 shrink-0 gap-1.5"
              onClick={exportCsv}
            >
              <Download className="size-3.5" aria-hidden />
              {t("inventory.countExportCsv")}
            </Button>
          ) : null
        }
        trailing={
          isEditable ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 shrink-0 gap-1.5"
              disabled={pending}
              onClick={() => setCompleteOpen(true)}
            >
              <Check className="size-3.5" aria-hidden />
              {t("inventory.completeCount")}
            </Button>
          ) : null
        }
        toolbarEnd={
          <ListTableColumnVisibility
            columns={layout.toggleableColumns}
            visibility={layout.visibility}
            onVisibilityChange={(id, visible) =>
              layout.setColumnVisible(id as InventoryCountLinesBrowseColumnId, visible)
            }
          />
        }
      />

      {counts.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 px-4 pb-3">
          <AppTableColumnHeader
            title={t("inventory.colWarehouse")}
            sortable={false}
            filterValue={browseFilters.warehouseId}
            filterOptions={warehouseFilterOptions}
            onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, warehouseId: v }))}
            filterActive={Boolean(browseFilters.warehouseId)}
          />
          <AppTableColumnHeader
            title={t("inventory.colStatus")}
            sortable={false}
            filterValue={browseFilters.status}
            filterOptions={statusFilterOptions}
            onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, status: v }))}
            filterActive={Boolean(browseFilters.status)}
          />
          <AppTableColumnHeader
            title={t("inventory.countDate")}
            sortable={false}
            filterValue={browseFilters.countDate}
            filterOptions={countDateFilterOptions}
            onFilterChange={(v) => setBrowseFilters((f) => ({ ...f, countDate: v }))}
            filterActive={Boolean(browseFilters.countDate)}
          />
          <div className="flex flex-wrap gap-2">
            {filteredCounts.map((c) => (
              <Button
                key={c.id}
                type="button"
                size="sm"
                variant={selectedCountId === c.id ? "default" : "outline"}
                className="h-7"
                onClick={() => setSelectedCountId(c.id)}
              >
                <span>{c.warehouses?.name ?? c.id}</span>
                <span className="mx-1 text-muted-foreground">·</span>
                <span>{fmt.date(c.count_date)}</span>
                <Badge variant={entityStatusBadgeVariant(c.status)} className="ml-2 text-[10px]">
                  {t(`inventory.countStatus.${c.status}`)}
                </Badge>
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      {selectedCount ? (
        <div className="mx-4 mb-3 rounded-[5px] border border-[var(--shell-border-subtle)] bg-[var(--shell-card-bg)] p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <h2 className="text-sm font-semibold">{t("inventory.countWorksheet")}</h2>
              <p className="text-sm text-muted-foreground">
                {selectedCount.warehouses
                  ? `${selectedCount.warehouses.code} — ${selectedCount.warehouses.name}`
                  : "—"}
                <span className="mx-1.5">·</span>
                {t("inventory.countDate")}: {fmt.date(selectedCount.count_date)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("inventory.countProgress", {
                  counted: String(lineStats.counted),
                  total: String(lineStats.total),
                })}
              </p>
            </div>
            <Badge variant={entityStatusBadgeVariant(selectedCount.status)}>
              {t(`inventory.countStatus.${selectedCount.status}`)}
            </Badge>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={browseFilters.lineProgress === "" ? "secondary" : "outline"}
              className="h-7"
              onClick={() => setBrowseFilters((f) => ({ ...f, lineProgress: "" }))}
            >
              {t("inventory.filterAllLines")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={browseFilters.lineProgress === "uncounted" ? "secondary" : "outline"}
              className="h-7"
              onClick={() => setBrowseFilters((f) => ({ ...f, lineProgress: "uncounted" }))}
            >
              {t("inventory.filterUncounted")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={browseFilters.lineProgress === "counted" ? "secondary" : "outline"}
              className="h-7"
              onClick={() => setBrowseFilters((f) => ({ ...f, lineProgress: "counted" }))}
            >
              {t("inventory.filterCounted")}
            </Button>
            <Button
              type="button"
              size="sm"
              variant={browseFilters.varianceMode === "any" ? "secondary" : "outline"}
              className="h-7"
              onClick={() =>
                setBrowseFilters((f) => ({
                  ...f,
                  varianceMode: f.varianceMode === "any" ? "" : "any",
                }))
              }
            >
              {t("inventory.filterVarianceOnly")}
            </Button>
          </div>
        </div>
      ) : null}

      <ListBrowseTableSlot>
        <AppTable className={INVENTORY_ARTICLES_TABLE_CLASS} style={{ minWidth: tableMinWidth }}>
          <ListBrowseTableColGroup
            columns={listBrowseTableColGroup(layout.visibleColumnIds, (id) =>
              layout.getWidth(id as InventoryCountLinesBrowseColumnId),
            )}
          />
          <AppTableHeader>
            <TableRow>
              {layout.isColumnVisible("article") ? (
                <AppTableHead onResizeStart={resize("article")}>
                  <InventoryBarcodeColumnHeader
                    title={t("inventory.colArticle")}
                    value={query}
                    onChange={setQuery}
                    placeholder={t("inventory.barcodeSearchPlaceholder")}
                    filterActive={Boolean(query.trim())}
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("expected") ? (
                <AppTableHead onResizeStart={resize("expected")}>
                  <AppTableColumnHeader
                    title={t("inventory.expectedQty")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("counted") ? (
                <AppTableHead onResizeStart={resize("counted")}>
                  <AppTableColumnHeader
                    title={t("inventory.countedQty")}
                    sortable={false}
                  />
                </AppTableHead>
              ) : null}
              {layout.isColumnVisible("variance") ? (
                <AppTableHead onResizeStart={resize("variance")}>
                  <AppTableColumnHeader
                    title={t("inventory.variance")}
                    sortable={false}
                    filterValue={browseFilters.varianceMode}
                    filterOptions={varianceFilterOptions}
                    onFilterChange={(v) =>
                      setBrowseFilters((f) => ({
                        ...f,
                        varianceMode: v as InventoryCountsBrowseFilters["varianceMode"],
                      }))
                    }
                    filterActive={Boolean(browseFilters.varianceMode)}
                    menuContentClassName="min-w-52"
                  />
                </AppTableHead>
              ) : null}
            </TableRow>
          </AppTableHeader>
          <TableBody>
            {!selectedCountId ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("inventory.noCountLines")}</AppTableEmptyRow>
            ) : filteredLines.length === 0 ? (
              <AppTableEmptyRow colSpan={layout.colSpan}>{t("inventory.noCountLines")}</AppTableEmptyRow>
            ) : (
              filteredLines.map((line) => {
                const variance = inventoryCountLineVariance(line);
                const unit = line.articles?.unit;
                return (
                  <TableRow key={line.id}>
                    {layout.isColumnVisible("article") ? (
                      <AppTableCell className="min-w-0">
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-mono text-xs tabular-nums text-muted-foreground">
                            {line.articles?.article_number ?? "—"}
                          </div>
                          <div className="truncate text-sm">{line.articles?.name ?? "—"}</div>
                        </div>
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("expected") ? (
                      <AppTableCell className="tabular-nums text-muted-foreground">
                        {fmt.number(line.expected_quantity)}
                        {unit ? (
                          <span className="ml-1 text-xs text-muted-foreground">{unit}</span>
                        ) : null}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("counted") ? (
                      <AppTableCell>
                        {isEditable ? (
                          <Input
                            type="number"
                            step="0.01"
                            className="h-8 w-28 tabular-nums"
                            defaultValue={line.counted_quantity ?? ""}
                            onBlur={(e) => handleLineUpdate(line.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.currentTarget.blur();
                              }
                            }}
                          />
                        ) : (
                          <span className="tabular-nums">
                            {line.counted_quantity != null ? fmt.number(line.counted_quantity) : "—"}
                          </span>
                        )}
                      </AppTableCell>
                    ) : null}
                    {layout.isColumnVisible("variance") ? (
                      <AppTableCell className={varianceCellClass(variance)}>
                        {variance != null ? fmt.number(variance) : "—"}
                      </AppTableCell>
                    ) : null}
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </AppTable>
      </ListBrowseTableSlot>
      <p className={LIST_TABLE_COUNT_FOOTER_CLASS}>
        {filteredLines.length} / {selectedLines.length}
      </p>

      <AlertDialog open={completeOpen} onOpenChange={setCompleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("inventory.completeCountConfirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("inventory.completeCountConfirmBody")}
              <br />
              <br />
              •{" "}
              {t("inventory.countProgress", {
                counted: String(lineStats.counted),
                total: String(lineStats.total),
              })}
              {lineStats.uncounted > 0 ? (
                <>
                  <br />
                  •{" "}
                  {t("inventory.completeCountUncounted", {
                    count: String(lineStats.uncounted),
                  })}
                </>
              ) : null}
              {lineStats.withVariance > 0 ? (
                <>
                  <br />
                  •{" "}
                  {t("inventory.completeCountWithVariance", {
                    count: String(lineStats.withVariance),
                  })}
                </>
              ) : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction disabled={pending} onClick={handleComplete}>
              {t("inventory.completeCount")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </ListBrowsePageFrame>
  );
}

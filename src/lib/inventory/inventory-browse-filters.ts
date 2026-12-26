import type {
  InventoryArticleRow,
  InventoryMovementRow,
  InventoryReservationRow,
  InventoryStockCountLineRow,
  InventoryStockLevelRow,
} from "@/lib/inventory/inventory-types";
import { inventoryCategoryLabel } from "@/lib/inventory/inventory-types";

/** Normalisiert Scanner-Eingaben (Trim, oft ohne Leerzeichen am Ende). */
export function normalizeInventoryScanInput(raw: string): string {
  return raw.trim();
}

/** Handy-Karte: Menge zuerst, dann Lagerort — Desktop bleibt nur der Lagername. */
export function formatInventoryStockMobileLocationLine(input: {
  warehouseName: string | null | undefined;
  quantityOnHand: number;
  quantityReserved: number;
  unit: string | null | undefined;
  availableLabel: string;
}): string {
  const warehouse = input.warehouseName?.trim() || "—";
  const unit = input.unit?.trim() ?? "";
  const onHand = `${input.quantityOnHand}${unit ? ` ${unit}` : ""}`;
  if (input.quantityReserved > 0) {
    const available = input.quantityOnHand - input.quantityReserved;
    return `${available} ${input.availableLabel} · ${onHand} · ${warehouse}`;
  }
  return `${onHand} · ${warehouse}`;
}

export function articleMatchesSearch(article: InventoryArticleRow, rawQuery: string): boolean {
  const q = normalizeInventoryScanInput(rawQuery);
  if (!q) return true;
  const lower = q.toLowerCase();

  if (article.barcode && article.barcode.trim() === q) return true;
  if (article.article_number.toLowerCase() === lower) return true;

  return (
    article.article_number.toLowerCase().includes(lower) ||
    article.name.toLowerCase().includes(lower) ||
    (article.barcode?.toLowerCase().includes(lower) ?? false) ||
    inventoryCategoryLabel(article).toLowerCase().includes(lower)
  );
}

export function stockLevelMatchesSearch(row: InventoryStockLevelRow, rawQuery: string): boolean {
  const q = normalizeInventoryScanInput(rawQuery);
  if (!q) return true;
  const lower = q.toLowerCase();
  const art = row.articles;
  if (!art) return false;

  return (
    art.article_number.toLowerCase().includes(lower) ||
    art.name.toLowerCase().includes(lower) ||
    (art as { barcode?: string | null }).barcode?.trim() === q ||
    ((art as { barcode?: string | null }).barcode?.toLowerCase().includes(lower) ?? false) ||
    (row.warehouses?.name?.toLowerCase().includes(lower) ?? false) ||
    (row.warehouses?.code?.toLowerCase().includes(lower) ?? false)
  );
}

export function stockLevelBelowMin(row: InventoryStockLevelRow): boolean {
  const min = (row.articles as { min_stock_level?: number } | null)?.min_stock_level ?? 0;
  if (min <= 0) return false;
  const available = row.quantity_on_hand - row.quantity_reserved;
  return available < min;
}

/** Mindestbestand gilt je Artikel über alle Lager, nicht je Lagerzeile. */
export function stockLevelBelowMinUsingArticleTotal(
  row: InventoryStockLevelRow,
  allRows: InventoryStockLevelRow[],
): boolean {
  const articleNumber = row.articles?.article_number;
  if (!articleNumber) return stockLevelBelowMin(row);
  return articlesBelowMinAcrossWarehouses(allRows).some(
    (item) => item.articleNumber === articleNumber,
  );
}

export type InventoryLowStockItem = {
  articleLabel: string;
  warehouseLabel: string;
  available: number;
  minStock: number;
  gap: number;
};

export type ArticleBelowMinAcrossWarehouses = InventoryLowStockItem & {
  articleId: string;
  articleNumber: string;
};

/** Mindestbestand gilt je Artikel über alle Lager, nicht je Lagerzeile. */
export function articlesBelowMinAcrossWarehouses(
  rows: InventoryStockLevelRow[],
  allWarehousesLabel = "",
): ArticleBelowMinAcrossWarehouses[] {
  const byArticle = new Map<
    string,
    { articleId: string; articleNumber: string; name: string; minStock: number; available: number }
  >();
  for (const row of rows) {
    const art = row.articles;
    if (!art) continue;
    const articleNumber = art.article_number;
    const minStock = art.min_stock_level ?? 0;
    const available = row.quantity_on_hand - row.quantity_reserved;
    const current = byArticle.get(articleNumber);
    if (current) {
      current.available += available;
      if (minStock > current.minStock) current.minStock = minStock;
    } else {
      byArticle.set(articleNumber, {
        articleId: row.article_id,
        articleNumber,
        name: art.name,
        minStock,
        available,
      });
    }
  }
  const below: ArticleBelowMinAcrossWarehouses[] = [];
  for (const item of byArticle.values()) {
    if (item.minStock <= 0) continue;
    if (item.available >= item.minStock) continue;
    below.push({
      articleId: item.articleId,
      articleNumber: item.articleNumber,
      articleLabel: `${item.articleNumber} · ${item.name}`,
      warehouseLabel: allWarehousesLabel,
      available: item.available,
      minStock: item.minStock,
      gap: item.minStock - item.available,
    });
  }
  return below;
}

/** Bestand nach einer Umlagerung (Quelle minus, Ziel plus). */
export function quantityAfterTransfer(onHand: number, quantity: number, side: "from" | "to"): number {
  return side === "from" ? Math.max(0, onHand - quantity) : onHand + quantity;
}

export type InventoryStockBrowseFilters = {
  warehouseId: string;
  belowMinOnly: boolean;
};

export const INVENTORY_STOCK_DEFAULT_FILTERS: InventoryStockBrowseFilters = {
  warehouseId: "",
  belowMinOnly: false,
};

export function inventoryStockFiltersActive(f: InventoryStockBrowseFilters): boolean {
  return Boolean(f.warehouseId || f.belowMinOnly);
}

export type InventoryArticlesBrowseFilters = {
  status: string;
  categoryId: string;
};

export const INVENTORY_ARTICLES_DEFAULT_FILTERS: InventoryArticlesBrowseFilters = {
  status: "",
  categoryId: "",
};

export function inventoryArticlesFiltersActive(
  f: InventoryArticlesBrowseFilters,
  query: string,
): boolean {
  return Boolean(f.status || f.categoryId || query.trim());
}

export function movementMatchesSearch(row: InventoryMovementRow, rawQuery: string): boolean {
  const q = normalizeInventoryScanInput(rawQuery);
  if (!q) return true;
  const lower = q.toLowerCase();
  const art = row.articles;
  return (
    row.movement_type.toLowerCase().includes(lower) ||
    (art?.article_number?.toLowerCase().includes(lower) ?? false) ||
    (art?.name?.toLowerCase().includes(lower) ?? false) ||
    (row.notes?.toLowerCase().includes(lower) ?? false) ||
    (row.warehouses?.name?.toLowerCase().includes(lower) ?? false)
  );
}

export type InventoryMovementsBrowseFilters = {
  warehouseId: string;
  movementType: string;
};

export const INVENTORY_MOVEMENTS_DEFAULT_FILTERS: InventoryMovementsBrowseFilters = {
  warehouseId: "",
  movementType: "",
};

export function inventoryMovementsFiltersActive(
  f: InventoryMovementsBrowseFilters,
  query: string,
): boolean {
  return Boolean(f.warehouseId || f.movementType || query.trim());
}

export function reservationMatchesSearch(row: InventoryReservationRow, rawQuery: string): boolean {
  const q = normalizeInventoryScanInput(rawQuery);
  if (!q) return true;
  const lower = q.toLowerCase();
  const art = row.articles;
  return (
    (art?.article_number?.toLowerCase().includes(lower) ?? false) ||
    (art?.name?.toLowerCase().includes(lower) ?? false) ||
    (row.warehouses?.name?.toLowerCase().includes(lower) ?? false) ||
    row.status.toLowerCase().includes(lower)
  );
}

export type InventoryReservationsBrowseFilters = {
  status: string;
  warehouseId: string;
};

export const INVENTORY_RESERVATIONS_DEFAULT_FILTERS: InventoryReservationsBrowseFilters = {
  status: "",
  warehouseId: "",
};

export function inventoryReservationsFiltersActive(
  f: InventoryReservationsBrowseFilters,
  query: string,
): boolean {
  return Boolean(f.status || f.warehouseId || query.trim());
}

export function countLineMatchesSearch(line: InventoryStockCountLineRow, rawQuery: string): boolean {
  const q = normalizeInventoryScanInput(rawQuery);
  if (!q) return true;
  const lower = q.toLowerCase();
  const art = line.articles;
  if (!art) return false;
  if (art.barcode?.trim() === q) return true;
  return (
    art.article_number.toLowerCase().includes(lower) ||
    art.name.toLowerCase().includes(lower) ||
    (art.barcode?.toLowerCase().includes(lower) ?? false)
  );
}

export function inventoryStockFiltersActiveWithQuery(
  f: InventoryStockBrowseFilters,
  query: string,
): boolean {
  return inventoryStockFiltersActive(f) || Boolean(query.trim());
}

export type InventoryCountVarianceMode = "" | "any" | "over" | "under" | "match";

export type InventoryCountLineProgress = "" | "uncounted" | "counted";

export type InventoryCountsBrowseFilters = {
  warehouseId: string;
  status: string;
  countDate: string;
  varianceMode: InventoryCountVarianceMode;
  lineProgress: InventoryCountLineProgress;
  expectedQty: string;
  countedQty: string;
};

export const INVENTORY_COUNTS_DEFAULT_FILTERS: InventoryCountsBrowseFilters = {
  warehouseId: "",
  status: "",
  countDate: "",
  varianceMode: "",
  lineProgress: "",
  expectedQty: "",
  countedQty: "",
};

export function inventoryCountLineMatchesProgress(
  line: { counted_quantity: number | null },
  mode: InventoryCountLineProgress,
): boolean {
  if (!mode) return true;
  if (mode === "uncounted") return line.counted_quantity == null;
  if (mode === "counted") return line.counted_quantity != null;
  return true;
}

export function inventoryCountLineVariance(
  line: { expected_quantity: number; counted_quantity: number | null },
): number | null {
  return line.counted_quantity != null ? line.counted_quantity - line.expected_quantity : null;
}

export function inventoryCountLineMatchesVarianceMode(
  line: { expected_quantity: number; counted_quantity: number | null },
  mode: InventoryCountVarianceMode,
): boolean {
  if (!mode) return true;
  const variance = inventoryCountLineVariance(line);
  if (mode === "any") return variance != null && variance !== 0;
  if (mode === "over") return variance != null && variance > 0;
  if (mode === "under") return variance != null && variance < 0;
  if (mode === "match") return variance === 0;
  return true;
}

export function inventoryCountsFiltersActive(
  f: InventoryCountsBrowseFilters,
  query: string,
): boolean {
  return Boolean(
    f.warehouseId ||
      f.status ||
      f.countDate ||
      f.varianceMode ||
      f.lineProgress ||
      f.expectedQty ||
      f.countedQty ||
      query.trim(),
  );
}

export type InventoryTransfersBrowseFilters = {
  warehouseId: string;
  direction: string;
};

export const INVENTORY_TRANSFERS_DEFAULT_FILTERS: InventoryTransfersBrowseFilters = {
  warehouseId: "",
  direction: "",
};

export function transferMatchesSearch(row: InventoryMovementRow, rawQuery: string): boolean {
  const q = normalizeInventoryScanInput(rawQuery);
  if (!q) return true;
  const lower = q.toLowerCase();
  const art = row.articles;
  return (
    (art?.article_number?.toLowerCase().includes(lower) ?? false) ||
    (art?.name?.toLowerCase().includes(lower) ?? false) ||
    (row.warehouses?.name?.toLowerCase().includes(lower) ?? false) ||
    (row.notes?.toLowerCase().includes(lower) ?? false)
  );
}

export function inventoryTransfersFiltersActive(
  f: InventoryTransfersBrowseFilters,
  query: string,
): boolean {
  return Boolean(f.warehouseId || f.direction || query.trim());
}

import { LIST_TABLE_CLASS } from "@/lib/ui/list-table-patterns";

export const INVENTORY_ARTICLES_TABLE_CLASS = LIST_TABLE_CLASS;

export type InventoryArticlesBrowseColumnId =
  | "articleNumber"
  | "barcode"
  | "name"
  | "category"
  | "unit"
  | "status"
  | "minStock"
  | "actions";

export const INVENTORY_ARTICLES_BROWSE_COL_WIDTHS: Record<InventoryArticlesBrowseColumnId, number> = {
  articleNumber: 120,
  barcode: 130,
  name: 200,
  category: 140,
  unit: 80,
  status: 100,
  minStock: 100,
  actions: 120,
};

export const INVENTORY_ARTICLES_BROWSE_COL_MIN_WIDTHS: Record<InventoryArticlesBrowseColumnId, number> = {
  articleNumber: 90,
  barcode: 90,
  name: 140,
  category: 100,
  unit: 60,
  status: 80,
  minStock: 80,
  actions: 100,
};

export type InventoryStockBrowseColumnId =
  | "articleNumber"
  | "articleName"
  | "warehouse"
  | "onHand"
  | "reserved"
  | "available";

export const INVENTORY_STOCK_BROWSE_COL_WIDTHS: Record<InventoryStockBrowseColumnId, number> = {
  articleNumber: 120,
  articleName: 220,
  warehouse: 140,
  onHand: 100,
  reserved: 100,
  available: 100,
};

export const INVENTORY_STOCK_BROWSE_COL_MIN_WIDTHS: Record<InventoryStockBrowseColumnId, number> = {
  articleNumber: 90,
  articleName: 140,
  warehouse: 100,
  onHand: 80,
  reserved: 80,
  available: 80,
};

export type InventoryMovementsBrowseColumnId =
  | "createdAt"
  | "article"
  | "warehouse"
  | "type"
  | "quantity"
  | "notes";

export const INVENTORY_MOVEMENTS_BROWSE_COL_WIDTHS: Record<InventoryMovementsBrowseColumnId, number> = {
  createdAt: 140,
  article: 200,
  warehouse: 140,
  type: 120,
  quantity: 100,
  notes: 180,
};

export const INVENTORY_MOVEMENTS_BROWSE_COL_MIN_WIDTHS: Record<InventoryMovementsBrowseColumnId, number> = {
  createdAt: 110,
  article: 140,
  warehouse: 100,
  type: 90,
  quantity: 80,
  notes: 120,
};

export type InventoryReservationsBrowseColumnId =
  | "createdAt"
  | "article"
  | "warehouse"
  | "quantity"
  | "status"
  | "actions";

export const INVENTORY_RESERVATIONS_BROWSE_COL_WIDTHS: Record<
  InventoryReservationsBrowseColumnId,
  number
> = {
  createdAt: 140,
  article: 220,
  warehouse: 140,
  quantity: 100,
  status: 110,
  actions: 120,
};

export const INVENTORY_RESERVATIONS_BROWSE_COL_MIN_WIDTHS: Record<
  InventoryReservationsBrowseColumnId,
  number
> = {
  createdAt: 110,
  article: 140,
  warehouse: 100,
  quantity: 80,
  status: 90,
  actions: 100,
};

export type InventoryCountLinesBrowseColumnId =
  | "article"
  | "expected"
  | "counted"
  | "variance";

export const INVENTORY_COUNT_LINES_BROWSE_COL_WIDTHS: Record<
  InventoryCountLinesBrowseColumnId,
  number
> = {
  article: 260,
  expected: 100,
  counted: 120,
  variance: 100,
};

export const INVENTORY_COUNT_LINES_BROWSE_COL_MIN_WIDTHS: Record<
  InventoryCountLinesBrowseColumnId,
  number
> = {
  article: 160,
  expected: 80,
  counted: 90,
  variance: 80,
};

export type InventoryTransfersBrowseColumnId =
  | "createdAt"
  | "article"
  | "warehouse"
  | "direction"
  | "quantity"
  | "notes";

export const INVENTORY_TRANSFERS_BROWSE_COL_WIDTHS: Record<
  InventoryTransfersBrowseColumnId,
  number
> = {
  createdAt: 140,
  article: 220,
  warehouse: 140,
  direction: 120,
  quantity: 100,
  notes: 180,
};

export const INVENTORY_TRANSFERS_BROWSE_COL_MIN_WIDTHS: Record<
  InventoryTransfersBrowseColumnId,
  number
> = {
  createdAt: 110,
  article: 140,
  warehouse: 100,
  direction: 90,
  quantity: 80,
  notes: 120,
};

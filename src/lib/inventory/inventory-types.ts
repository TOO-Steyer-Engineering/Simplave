export type InventoryArticleCategoryRow = {
  id: string;
  code: string;
  name: string;
  is_active: boolean;
};

export type InventoryArticleRow = {
  id: string;
  category_id: string | null;
  article_number: string;
  name: string;
  description: string | null;
  unit: string;
  barcode: string | null;
  status: string;
  purchase_price_minor: number;
  sales_price_minor: number;
  min_stock_level: number;
  manufacturer?: string | null;
  serial_number?: string | null;
  supplier_name?: string | null;
  article_categories?: { code: string; name: string } | null;
};

export type InventoryWarehouseRow = {
  id: string;
  code: string;
  name: string;
  location: string | null;
  is_active: boolean;
  is_default: boolean;
};

export type InventoryStockLevelRow = {
  id: string;
  article_id: string;
  warehouse_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  articles?: {
    article_number: string;
    name: string;
    unit: string;
    barcode?: string | null;
    min_stock_level?: number;
  } | null;
  warehouses?: { code: string; name: string } | null;
};

export type InventoryMovementRow = {
  id: string;
  article_id: string;
  warehouse_id: string;
  quantity_delta: number;
  movement_type: string;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  created_at: string;
  articles?: { article_number: string; name: string } | null;
  warehouses?: { code: string; name: string } | null;
};

export type InventoryReservationRow = {
  id: string;
  article_id: string;
  warehouse_id: string;
  quantity: number;
  status: string;
  reference_type: string | null;
  reference_id: string | null;
  notes: string | null;
  created_at: string;
  articles?: { article_number: string; name: string } | null;
  warehouses?: { code: string; name: string } | null;
};

export type InventoryStockCountArticleRef = {
  article_number: string;
  name: string;
  barcode?: string | null;
  unit?: string | null;
};

export type InventoryStockCountRow = {
  id: string;
  warehouse_id: string;
  status: string;
  count_date: string;
  notes: string | null;
  completed_at: string | null;
  created_at: string;
  warehouses?: { code: string; name: string } | null;
};

export type InventoryStockCountLineRow = {
  id: string;
  stock_count_id: string;
  article_id: string;
  expected_quantity: number;
  counted_quantity: number | null;
  notes: string | null;
  articles?: InventoryStockCountArticleRef | null;
};

export const INVENTORY_ARTICLE_STATUS_VALUES = ["active", "inactive", "disposed"] as const;
export const INVENTORY_UNIT_VALUES = ["Stk", "m", "m²", "kg", "l", "h", "Paar"] as const;
export const INVENTORY_MOVEMENT_TYPES = [
  "in",
  "out",
  "adjustment",
  "transfer_in",
  "transfer_out",
  "count_adjustment",
  "delivery_note",
] as const;
export const INVENTORY_RESERVATION_STATUS_VALUES = ["active", "fulfilled", "cancelled"] as const;
export const INVENTORY_COUNT_STATUS_VALUES = ["draft", "in_progress", "completed", "cancelled"] as const;

export function inventoryCategoryLabel(article: InventoryArticleRow): string {
  return article.article_categories?.name ?? "—";
}

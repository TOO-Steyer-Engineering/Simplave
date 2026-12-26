import { lagerHubHref } from "@/lib/nav/module-hub-tabs";

export function inventoryArticleHref(articleId: string): string {
  return lagerHubHref("articles", { id: articleId });
}

export function inventoryStockWarehouseHref(warehouseId: string): string {
  return lagerHubHref("stock", { warehouse: warehouseId });
}

export function inventoryCountHref(countId: string): string {
  return lagerHubHref("counts", { id: countId });
}

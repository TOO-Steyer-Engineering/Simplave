"use server";

import { requireRequestAccessContext } from "@/lib/server/request-context";
import { requireInventoryRead } from "@/lib/permissions/requirePermission";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";
import { ensureDefaultNumberSequences } from "@/lib/sequences/ensure-defaults.server";
import type { HrAssetCategoryRow } from "@/lib/hr/assets-types";
import type {
  InventoryArticleCategoryRow,
  InventoryArticleRow,
  InventoryWarehouseRow,
} from "@/lib/inventory/inventory-types";
import type { WarehouseLocationAddress } from "@/lib/inventory/warehouse-location-options";

export type AreaCreateLagerBootstrap = {
  articles: InventoryArticleRow[];
  categories: InventoryArticleCategoryRow[];
  warehouses: InventoryWarehouseRow[];
  locations: WarehouseLocationAddress[];
  stockLevels: { article_id: string; warehouse_id: string; quantity_on_hand: number }[];
  suggestedArticleNumber: string | null;
  assetCategories: HrAssetCategoryRow[];
};

const EMPTY: AreaCreateLagerBootstrap = {
  articles: [],
  categories: [],
  warehouses: [],
  locations: [],
  stockLevels: [],
  suggestedArticleNumber: null,
  assetCategories: [],
};

export async function loadAreaCreateLagerBootstrapAction(): Promise<AreaCreateLagerBootstrap> {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) return EMPTY;
  await requireInventoryRead(supabase);
  await ensureDefaultNumberSequences(supabase);

  const [
    articlesRes,
    categoriesRes,
    warehousesRes,
    locationsRes,
    stockRes,
    suggestedArticleNumber,
    assetCategoriesRes,
  ] = await Promise.all([
    supabase
      .schema("inventory")
      .from("articles")
      .select("*, article_categories(code, name)")
      .order("article_number"),
    supabase
      .schema("inventory")
      .from("article_categories")
      .select("id, code, name, is_active")
      .eq("is_active", true)
      .order("name"),
    supabase.schema("inventory").from("warehouses").select("*").order("code"),
    supabase
      .from("locations")
      .select("id, name, street, house_no, postal_code, city")
      .eq("tenant_id", tenantId)
      .order("name"),
    supabase
      .schema("inventory")
      .from("stock_levels")
      .select("article_id, warehouse_id, quantity_on_hand"),
    peekCoreSequenceNumber(supabase, "article").catch(() => null),
    supabase.from("hr_core_asset_categories").select("*").eq("is_active", true).order("code"),
  ]);

  return {
    articles: (articlesRes.data ?? []) as InventoryArticleRow[],
    categories: (categoriesRes.data ?? []) as InventoryArticleCategoryRow[],
    warehouses: (warehousesRes.data ?? []) as InventoryWarehouseRow[],
    locations: (locationsRes.data ?? []) as WarehouseLocationAddress[],
    stockLevels: (stockRes.data ?? []) as AreaCreateLagerBootstrap["stockLevels"],
    suggestedArticleNumber,
    assetCategories: (assetCategoriesRes.data ?? []) as HrAssetCategoryRow[],
  };
}

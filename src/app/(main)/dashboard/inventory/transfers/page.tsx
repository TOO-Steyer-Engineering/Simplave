import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  requireInventoryRead,
} from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { lagerLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { InventoryTransferClient } from "./InventoryTransferClient";

export default async function InventoryTransfersPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(lagerLegacySearchToHubHref("transfers", params));
  }
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireInventoryRead(supabase);

  const [transfersRes, articlesRes, warehousesRes, stockRes, canWrite] = await Promise.all([
    supabase
      .schema("inventory")
      .from("stock_movements")
      .select("*, articles(article_number, name), warehouses(code, name)")
      .in("movement_type", ["transfer_in", "transfer_out"])
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .schema("inventory")
      .from("articles")
      .select("id, article_number, name, unit, status, category_id, description, barcode, purchase_price_minor, sales_price_minor, min_stock_level")
      .eq("status", "active")
      .order("article_number"),
    supabase
      .schema("inventory")
      .from("warehouses")
      .select("id, code, name, location, is_active, is_default")
      .eq("is_active", true)
      .order("name"),
    supabase
      .schema("inventory")
      .from("stock_levels")
      .select("article_id, warehouse_id, quantity_on_hand"),
    hasAnyPermission(supabase, ["inventory.write", "inventory.manage"]),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <InventoryTransferClient
        transfers={transfersRes.data ?? []}
        articles={articlesRes.data ?? []}
        warehouses={warehousesRes.data ?? []}
        stockLevels={stockRes.data ?? []}
        canWrite={canWrite}
      />
    </div>
  );
}

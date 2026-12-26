import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireInventoryRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { lagerLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { InventoryStockClient } from "./InventoryStockClient";

export default async function InventoryStockPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(lagerLegacySearchToHubHref("stock", params));
  }
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireInventoryRead(supabase);

  const [stockRes, warehousesRes] = await Promise.all([
    supabase
      .schema("inventory")
      .from("stock_levels")
      .select("*, articles(article_number, name, unit, barcode, min_stock_level), warehouses(code, name)")
      .order("updated_at", { ascending: false }),
    supabase
      .schema("inventory")
      .from("warehouses")
      .select("id, code, name, location, is_active, is_default")
      .eq("is_active", true)
      .order("name"),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <InventoryStockClient
        stockLevels={stockRes.data ?? []}
        warehouses={warehousesRes.data ?? []}
        ok={typeof params.ok === "string" ? params.ok : undefined}
      />
    </div>
  );
}

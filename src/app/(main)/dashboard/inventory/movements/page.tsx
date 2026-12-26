import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  requireInventoryRead,
} from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { lagerLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { Suspense } from "react";
import { InventoryMovementsClient } from "./InventoryMovementsClient";

export default async function InventoryMovementsPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(lagerLegacySearchToHubHref("movements", params));
  }
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireInventoryRead(supabase);

  const [movementsRes, articlesRes, warehousesRes, canWrite] = await Promise.all([
    supabase
      .schema("inventory")
      .from("stock_movements")
      .select("*, articles(article_number, name), warehouses(code, name)")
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
    hasAnyPermission(supabase, ["inventory.write", "inventory.manage"]),
  ]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Suspense fallback={null}>
        <InventoryMovementsClient
          movements={movementsRes.data ?? []}
          articles={articlesRes.data ?? []}
          warehouses={warehousesRes.data ?? []}
          canWrite={canWrite}
        />
      </Suspense>
    </div>
  );
}

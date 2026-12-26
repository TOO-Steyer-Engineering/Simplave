import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import {
  hasAnyPermission,
  requireInventoryRead,
} from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { lagerLegacySearchToHubHref } from "@/lib/nav/module-hub-tabs";
import { InventoryCountsClient } from "./InventoryCountsClient";

export default async function InventoryCountsPage({
  searchParams,
  embeddedInHub = false,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
  embeddedInHub?: boolean;
}) {
  const params = searchParams ? await searchParams : {};
  if (!embeddedInHub) {
    redirect(lagerLegacySearchToHubHref("counts", params));
  }
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireInventoryRead(supabase);

  const [countsRes, linesRes, warehousesRes, canWrite] = await Promise.all([
    supabase
      .schema("inventory")
      .from("stock_counts")
      .select("*, warehouses(code, name)")
      .order("created_at", { ascending: false }),
    supabase
      .schema("inventory")
      .from("stock_count_lines")
      .select("*, articles(article_number, name, barcode, unit)")
      .order("created_at"),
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
      <InventoryCountsClient
      counts={countsRes.data ?? []}
      lines={linesRes.data ?? []}
      warehouses={warehousesRes.data ?? []}
      canWrite={canWrite}
    />
    </div>
  );
}

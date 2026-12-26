import { redirect } from "next/navigation";
import { requireInventoryRead } from "@/lib/permissions/requirePermission";
import { requireRequestAccessContext } from "@/lib/server/request-context";
import { articlesBelowMinAcrossWarehouses } from "@/lib/inventory/inventory-browse-filters";
import type { InventoryStockLevelRow } from "@/lib/inventory/inventory-types";
import {
  InventoryOverviewClient,
  type InventoryOverviewData,
} from "./InventoryOverviewClient";

export async function InventoryOverviewPanel() {
  const ctx = await requireRequestAccessContext("/auth");
  const { supabase, tenantId } = ctx;
  if (!tenantId) redirect("/dashboard?error=no_tenant");
  await requireInventoryRead(supabase);

  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [
    articlesRes,
    warehousesRes,
    stockRes,
    reservationsRes,
    countsRes,
    openCountsCountRes,
    movementsRes,
  ] = await Promise.all([
    supabase
      .schema("inventory")
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase
      .schema("inventory")
      .from("warehouses")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true),
    supabase
      .schema("inventory")
      .from("stock_levels")
      .select("*, articles(article_number, name, min_stock_level), warehouses(code, name)"),
    supabase
      .schema("inventory")
      .from("stock_reservations")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase
      .schema("inventory")
      .from("stock_counts")
      .select("id, count_date, status, warehouses(code, name)")
      .in("status", ["draft", "in_progress"])
      .order("count_date", { ascending: false })
      .limit(8),
    supabase
      .schema("inventory")
      .from("stock_counts")
      .select("id", { count: "exact", head: true })
      .in("status", ["draft", "in_progress"]),
    supabase
      .schema("inventory")
      .from("stock_movements")
      .select("id", { count: "exact", head: true })
      .gte("created_at", weekAgo.toISOString()),
  ]);

  const stockRows = (stockRes.data ?? []) as InventoryStockLevelRow[];
  const belowMinRows = articlesBelowMinAcrossWarehouses(stockRows, "—")
    .sort((a, b) => b.gap - a.gap)
    .slice(0, 8);

  const warehouseStats = new Map<string, { warehouseId: string; label: string; positions: number; onHand: number }>();
  for (const row of stockRows) {
    const whId = row.warehouse_id;
    const label = row.warehouses?.name ?? row.warehouses?.code ?? whId.slice(0, 8);
    const cur = warehouseStats.get(whId) ?? { warehouseId: whId, label, positions: 0, onHand: 0 };
    cur.positions += 1;
    cur.onHand += Number(row.quantity_on_hand);
    warehouseStats.set(whId, cur);
  }
  const stockByWarehouse = [...warehouseStats.values()]
    .sort((a, b) => b.onHand - a.onHand)
    .slice(0, 8);

  const openCounts = (countsRes.data ?? []).map((row) => {
    const wh = row.warehouses as { code?: string; name?: string } | null;
    return {
      id: String(row.id),
      label: wh?.name ?? wh?.code ?? "—",
      countDate: String(row.count_date),
      status: String(row.status),
    };
  });

  const data: InventoryOverviewData = {
    activeArticlesCount: articlesRes.count ?? 0,
    warehouseCount: warehousesRes.count ?? 0,
    stockPositionsCount: stockRows.length,
    belowMinCount: belowMinRows.length,
    openReservationsCount: reservationsRes.count ?? 0,
    openCountsCount: openCountsCountRes.count ?? 0,
    movementsLast7Days: movementsRes.count ?? 0,
    lowStockItems: belowMinRows,
    stockByWarehouse,
    openCounts,
  };

  return <InventoryOverviewClient data={data} />;
}

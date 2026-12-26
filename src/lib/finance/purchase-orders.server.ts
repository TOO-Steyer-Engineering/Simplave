import "server-only";

import type { createClient } from "@/lib/database/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type PurchaseOrderListRow = {
  id: string;
  po_number: string;
  status: string;
  order_date: string;
  delivery_date: string | null;
  subject: string | null;
  currency_code: string;
  total_net_minor: number;
  total_gross_minor: number;
  vendor_id: string;
  vendor_name: string | null;
  project_id: string | null;
  project_name: string | null;
};

/** Bestellungen mit Lieferanten- und Projektnamen, optional für einen Lieferanten. */
export async function loadPurchaseOrderRows(
  supabase: Supabase,
  opts: { vendorId?: string } = {},
): Promise<PurchaseOrderListRow[]> {
  let query = supabase
    .schema("finance")
    .from("purchase_orders")
    .select(
      "id, po_number, status, order_date, delivery_date, subject, currency_code, total_net_minor, total_gross_minor, vendor_id, project_id",
    )
    .order("created_at", { ascending: false })
    .limit(500);
  if (opts.vendorId) query = query.eq("vendor_id", opts.vendorId);
  const { data, error } = await query;
  if (error) {
    console.error("[purchase-orders] Liste:", error.message);
    return [];
  }
  const rows = (data ?? []) as Array<Omit<PurchaseOrderListRow, "vendor_name" | "project_name">>;
  const vendorIds = [...new Set(rows.map((r) => r.vendor_id))];
  const projectIds = [...new Set(rows.map((r) => r.project_id).filter((id): id is string => Boolean(id)))];
  const [vendorNames, projectNames] = await Promise.all([
    namesById(supabase, "vendors", vendorIds),
    projectNamesById(supabase, projectIds),
  ]);
  return rows.map((r) => ({
    ...r,
    vendor_name: vendorNames.get(r.vendor_id) ?? null,
    project_name: r.project_id ? (projectNames.get(r.project_id) ?? null) : null,
  }));
}

async function namesById(supabase: Supabase, table: "vendors", ids: string[]) {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data } = await supabase.schema("finance").from(table).select("id, name").in("id", ids);
  for (const row of data ?? []) map.set(String(row.id), String(row.name ?? ""));
  return map;
}

async function projectNamesById(supabase: Supabase, ids: string[]) {
  const map = new Map<string, string>();
  if (ids.length === 0) return map;
  const { data } = await supabase.from("projects").select("id, name").in("id", ids);
  for (const row of data ?? []) map.set(String(row.id), String(row.name ?? ""));
  return map;
}

/** Aktive Lieferanten und Projekte für die Auswahl beim Anlegen. */
export async function loadPurchaseOrderCreateOptions(supabase: Supabase) {
  const [{ data: vendors }, { data: projects }] = await Promise.all([
    supabase.schema("finance").from("vendors").select("id, name").eq("status", "active").order("name").limit(1000),
    supabase.from("projects").select("id, name, code, is_system").eq("is_active", true).order("name").limit(1000),
  ]);
  return {
    vendors: (vendors ?? []).map((v) => ({ id: String(v.id), name: String(v.name ?? "") })),
    projects: (projects ?? [])
      .filter((p) => !p.is_system)
      .map((p) => ({ id: String(p.id), name: p.code ? `${p.code} · ${p.name}` : String(p.name ?? "") })),
  };
}

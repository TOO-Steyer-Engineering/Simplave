"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { loadPurchaseOrderCreateOptions, loadPurchaseOrderRows, type PurchaseOrderListRow } from "@/lib/finance/purchase-orders.server";
import { hasAnyPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

type Fail = { ok: false; error: string };

export type VendorApRow = {
  id: string;
  vendor_invoice_number: string;
  issue_date: string;
  due_date: string;
  currency_code: string;
  total_minor: number;
  remaining_minor: number;
  status: string;
  project_id: string | null;
  project_name: string | null;
};

export type VendorProjectSource = { kind: "ap" | "po"; id: string; number: string };

export type VendorProjectRow = {
  id: string;
  name: string;
  /** Von Hand zugeordnet. */
  assigned: boolean;
  /** Belege dieses Lieferanten mit diesem Projekt (erklärt „Woher“). */
  sources: VendorProjectSource[];
};

export type VendorWorkspace = {
  canWrite: boolean;
  purchaseOrders: PurchaseOrderListRow[];
  invoices: VendorApRow[];
  projects: VendorProjectRow[];
  /** Noch nicht verbundene Projekte (zum Zuordnen). */
  projectOptions: Array<{ id: string; name: string }>;
  /** Alle aktiven Projekte (für neue Belege). */
  allProjects: Array<{ id: string; name: string }>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Belege und Projekte eines Lieferanten für die Reiter „Belege“ und „Projekte“. */
export async function loadVendorWorkspace(vendorId: string): Promise<{ ok: true; data: VendorWorkspace } | Fail> {
  if (!UUID.test(vendorId)) return { ok: false, error: "common.error" };
  const supabase = await createClient();
  if (!(await hasAnyPermission(supabase, ["finance.read", "finance.write", "finance.manage"]))) {
    return { ok: false, error: "purchaseOrders.errors.forbidden" };
  }
  const canWrite = await hasAnyPermission(supabase, ["finance.write", "finance.manage"]);
  const [purchaseOrders, { data: apRows }, { data: links }, options] = await Promise.all([
    loadPurchaseOrderRows(supabase, { vendorId }),
    supabase
      .from("finance_accounts_payable")
      .select("id, vendor_invoice_number, issue_date, due_date, currency_code, total_minor, remaining_minor, status, project_id")
      .eq("vendor_id", vendorId)
      .order("issue_date", { ascending: false })
      .limit(500),
    supabase.schema("finance").from("vendor_projects").select("project_id").eq("vendor_id", vendorId),
    loadPurchaseOrderCreateOptions(supabase),
  ]);

  const projectNames = new Map(options.projects.map((p) => [p.id, p.name]));
  const assigned = new Set((links ?? []).map((l) => String(l.project_id)));
  const sourcesByProject = new Map<string, VendorProjectSource[]>();
  const addSource = (projectId: string, source: VendorProjectSource) => {
    const list = sourcesByProject.get(projectId) ?? [];
    list.push(source);
    sourcesByProject.set(projectId, list);
  };
  for (const po of purchaseOrders) {
    if (po.project_id) addSource(po.project_id, { kind: "po", id: po.id, number: po.po_number });
  }
  for (const ap of apRows ?? []) {
    if (ap.project_id) {
      addSource(String(ap.project_id), { kind: "ap", id: String(ap.id), number: String(ap.vendor_invoice_number ?? "") });
    }
  }
  const fromDocs = new Set(sourcesByProject.keys());

  // Namen auch für inaktive Projekte aus Belegen.
  const missing = [...new Set([...assigned, ...fromDocs])].filter((id) => !projectNames.has(id));
  if (missing.length > 0) {
    const { data } = await supabase.from("projects").select("id, name, code").in("id", missing);
    for (const p of data ?? []) projectNames.set(String(p.id), p.code ? `${p.code} · ${p.name}` : String(p.name ?? ""));
  }

  const projects: VendorProjectRow[] = [...new Set([...assigned, ...fromDocs])]
    .map((id) => ({
      id,
      name: projectNames.get(id) ?? "—",
      assigned: assigned.has(id),
      sources: sourcesByProject.get(id) ?? [],
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const invoices: VendorApRow[] = ((apRows ?? []) as Array<Omit<VendorApRow, "project_name">>).map((row) => ({
    ...row,
    total_minor: Number(row.total_minor),
    remaining_minor: Number(row.remaining_minor),
    project_name: row.project_id ? (projectNames.get(row.project_id) ?? null) : null,
  }));

  return {
    ok: true,
    data: {
      canWrite,
      purchaseOrders,
      invoices,
      projects,
      projectOptions: options.projects.filter((p) => !assigned.has(p.id) && !fromDocs.has(p.id)),
      allProjects: options.projects,
    },
  };
}

/** Projekt dem Lieferanten zuordnen. */
export async function assignVendorProject(vendorId: string, projectId: string): Promise<{ ok: true } | Fail> {
  if (!UUID.test(vendorId) || !UUID.test(projectId)) return { ok: false, error: "common.error" };
  const supabase = await createClient();
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "purchaseOrders.errors.forbidden" };
  }
  const { error } = await supabase
    .schema("finance")
    .from("vendor_projects")
    .upsert({ vendor_id: vendorId, project_id: projectId }, { onConflict: "vendor_id,project_id", ignoreDuplicates: true });
  if (error) {
    console.error("[vendor-projects] zuordnen:", error.message);
    return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  }
  revalidatePath(Routes.finance.vendor(vendorId));
  return { ok: true };
}

/**
 * Projekt beim Lieferanten entziehen: Zuordnung löschen und das Projekt aus seinen
 * Eingangsrechnungen und Bestellungen nehmen („hat in dem Projekt nicht gearbeitet“).
 */
export async function unassignVendorProject(vendorId: string, projectId: string): Promise<{ ok: true } | Fail> {
  if (!UUID.test(vendorId) || !UUID.test(projectId)) return { ok: false, error: "common.error" };
  const supabase = await createClient();
  if (!(await hasAnyPermission(supabase, ["finance.write", "finance.manage"]))) {
    return { ok: false, error: "purchaseOrders.errors.forbidden" };
  }
  const [link, ap, po] = await Promise.all([
    supabase.schema("finance").from("vendor_projects").delete().eq("vendor_id", vendorId).eq("project_id", projectId),
    supabase.from("finance_accounts_payable").update({ project_id: null }).eq("vendor_id", vendorId).eq("project_id", projectId),
    supabase
      .schema("finance")
      .from("purchase_orders")
      .update({ project_id: null })
      .eq("vendor_id", vendorId)
      .eq("project_id", projectId),
  ]);
  const error = link.error ?? ap.error ?? po.error;
  if (error) {
    console.error("[vendor-projects] entziehen:", error.message);
    return { ok: false, error: "purchaseOrders.errors.saveFailed" };
  }
  revalidatePath(Routes.finance.accountsPayable);
  revalidatePath(Routes.finance.purchaseOrders);
  revalidatePath(Routes.finance.vendor(vendorId));
  return { ok: true };
}

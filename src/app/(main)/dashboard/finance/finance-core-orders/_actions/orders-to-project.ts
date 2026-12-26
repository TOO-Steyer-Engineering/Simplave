"use server";

import { revalidatePath } from "next/cache";

import { createProject } from "@/app/(main)/dashboard/projects/actions";
import { createClient } from "@/lib/database/server";
import { hasPermission } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";

export type ProjectPickOption = {
  id: string;
  name: string;
  code: string | null;
  customerId: string | null;
};

type Fail = { ok: false; error: string };

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Aktive Projekte zur Auswahl; die der genannten Kunden zuerst. */
export async function loadProjectsForOrders(
  customerIds: string[],
): Promise<{ ok: true; projects: ProjectPickOption[] } | Fail> {
  const supabase = await createClient();
  if (!(await hasPermission(supabase, "projects.manage"))) return { ok: false, error: "financeOrders.toProject.forbidden" };
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, code, finance_customer_id, is_system")
    .eq("is_active", true)
    .order("name")
    .limit(500);
  if (error) return { ok: false, error: "financeOrders.toProject.failed" };
  const wanted = new Set(customerIds);
  const projects = ((data ?? []) as Array<{ id: string; name: string; code: string | null; finance_customer_id: string | null; is_system: boolean | null }>)
    .filter((p) => !p.is_system)
    .map((p) => ({ id: p.id, name: p.name, code: p.code, customerId: p.finance_customer_id }))
    .sort((a, b) => Number(wanted.has(b.customerId ?? "")) - Number(wanted.has(a.customerId ?? "")));
  return { ok: true, projects };
}

/**
 * Eine oder mehrere ABs in ein Projekt übernehmen: neues Projekt anlegen oder bestehendes
 * wählen. Die ABs (und ihre Angebote, falls noch ohne Projekt) hängen danach am Projekt.
 */
export async function assignOrdersToProject(input: {
  orderIds: string[];
  target:
    | { mode: "new"; name: string; customerId: string | null; startDate: string | null }
    | { mode: "existing"; projectId: string };
}): Promise<{ ok: true; projectId: string } | Fail> {
  const orderIds = [...new Set(input.orderIds)].filter((id) => UUID.test(id));
  if (orderIds.length === 0) return { ok: false, error: "financeOrders.toProject.noOrders" };
  const supabase = await createClient();
  if (!(await hasPermission(supabase, "projects.manage"))) return { ok: false, error: "financeOrders.toProject.forbidden" };

  let projectId: string;
  if (input.target.mode === "existing") {
    if (!UUID.test(input.target.projectId)) return { ok: false, error: "financeOrders.toProject.failed" };
    projectId = input.target.projectId;
  } else {
    const name = input.target.name.trim();
    if (!name) return { ok: false, error: "financeOrders.toProject.nameRequired" };
    let customerName: string | null = null;
    if (input.target.customerId) {
      const { data: customer } = await supabase
        .schema("finance")
        .from("customers")
        .select("name")
        .eq("id", input.target.customerId)
        .maybeSingle();
      customerName = (customer?.name as string | undefined) ?? null;
    }
    try {
      const created = await createProject({
        name,
        finance_customer_id: input.target.customerId,
        customer_name: customerName,
        start_date: input.target.startDate && DATE.test(input.target.startDate) ? input.target.startDate : null,
      });
      projectId = String(created.id);
    } catch (error) {
      console.error("[orders-to-project] Projekt anlegen:", error instanceof Error ? error.message : error);
      return { ok: false, error: "financeOrders.toProject.failed" };
    }
  }

  const { error } = await supabase.rpc("projects_add_finance_orders", {
    p_project_id: projectId,
    p_order_ids: orderIds,
  });
  if (error) {
    console.error("[orders-to-project] verknüpfen:", error.message);
    return { ok: false, error: "financeOrders.toProject.failed" };
  }
  revalidatePath(Routes.finance.orders);
  revalidatePath(Routes.projects.project(projectId));
  return { ok: true, projectId };
}

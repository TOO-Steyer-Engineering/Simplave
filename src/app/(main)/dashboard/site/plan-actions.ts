"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/database/server";
import { requireProjectCapability } from "@/lib/permissions/requirePermission";
import { clampGeometry, type PlanGeometry } from "@/lib/projects/site-log-plan-geometry";
import { Routes } from "@/lib/routes";

/**
 * Räume auf dem Baustellenplan einrichten (Recht "Pläne verwalten").
 * Ein Raum besteht aus einem Abschnitt je Gewerk mit gleicher Bezeichnung und Fläche.
 */

export type PlanRoomTradeInput = {
  trade: string;
  templateId?: string | null;
  contractor?: string | null;
};

export type PlanRoomResult = { ok: true } | { ok: false; error: string };

async function planGuard(projectId: string) {
  const supabase = await createClient();
  await requireProjectCapability(supabase, projectId, "plan.manage");
  return supabase;
}

function done(projectId: string): PlanRoomResult {
  revalidatePath(Routes.site);
  revalidatePath(Routes.projects.project(projectId));
  return { ok: true };
}

function clean(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().replace(/\s+/g, " ");
  return v || null;
}

/** Abschnitte eines Raums, nur wenn alle zu einem Plan dieses Projekts gehören. */
async function roomSections(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
  sectionIds: string[],
) {
  if (sectionIds.length === 0) return null;
  const { data } = await supabase
    .from("project_plan_sections")
    .select("id, tenant_id, plan_id, page, geometry, room, project_plans!inner(project_id)")
    .in("id", sectionIds);
  const rows = (data ?? []) as Array<{
    id: string;
    tenant_id: string;
    plan_id: string;
    page: number;
    geometry: PlanGeometry;
    room: string | null;
    project_plans: { project_id: string } | { project_id: string }[];
  }>;
  if (rows.length !== sectionIds.length) return null;
  const ok = rows.every((row) => {
    const plan = Array.isArray(row.project_plans) ? row.project_plans[0] : row.project_plans;
    return plan?.project_id === projectId;
  });
  return ok ? rows : null;
}

async function insertTradeSection(
  supabase: Awaited<ReturnType<typeof createClient>>,
  base: { tenant_id: string; plan_id: string; page: number; geometry: PlanGeometry; room: string },
  trade: PlanRoomTradeInput,
): Promise<string | null> {
  const name = clean(trade.trade);
  if (!name) return null;
  const { data: section, error } = await supabase
    .from("project_plan_sections")
    .insert({
      tenant_id: base.tenant_id,
      plan_id: base.plan_id,
      page: base.page,
      geometry: base.geometry,
      room: base.room,
      label: base.room,
      trade: name,
      contractor_name: clean(trade.contractor),
      template_id: trade.templateId ?? null,
    })
    .select("id")
    .single();
  if (error || !section) return error?.message ?? "insert_failed";

  if (trade.templateId) {
    const { data: phases } = await supabase
      .from("site_log_template_phases")
      .select("phase_name, sort_order")
      .eq("template_id", trade.templateId)
      .order("sort_order");
    if (phases?.length) {
      const { error: phaseError } = await supabase.from("project_trade_phases").insert(
        phases.map((p) => ({
          tenant_id: base.tenant_id,
          section_id: section.id,
          name: p.phase_name,
          sort_order: p.sort_order,
          status: "open",
        })),
      );
      if (phaseError) return phaseError.message;
    }
  }
  return null;
}

export async function createPlanRoom(
  projectId: string,
  input: { planId: string; page: number; geometry: PlanGeometry; name: string; trades: PlanRoomTradeInput[] },
): Promise<PlanRoomResult> {
  const supabase = await planGuard(projectId);
  const name = clean(input.name);
  if (!name) return { ok: false, error: "sitePlan.errors.nameRequired" };
  const trades = input.trades.filter((t) => clean(t.trade));
  if (trades.length === 0) return { ok: false, error: "sitePlan.errors.tradeRequired" };
  const { data: plan } = await supabase
    .from("project_plans")
    .select("tenant_id")
    .eq("id", input.planId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!plan) return { ok: false, error: "sitePlan.errors.failed" };
  const base = {
    tenant_id: plan.tenant_id as string,
    plan_id: input.planId,
    page: Math.max(1, Math.round(input.page)),
    geometry: clampGeometry(input.geometry),
    room: name,
  };
  for (const trade of trades) {
    const error = await insertTradeSection(supabase, base, trade);
    if (error) return { ok: false, error: "sitePlan.errors.failed" };
  }
  return done(projectId);
}

/** Bezeichnung, Fläche und Firmen ändern; Gewerke dazunehmen oder entfernen. */
export async function updatePlanRoom(
  projectId: string,
  input: {
    sectionIds: string[];
    name?: string;
    geometry?: PlanGeometry;
    contractors?: Record<string, string | null>;
    addTrades?: PlanRoomTradeInput[];
    removeSectionIds?: string[];
  },
): Promise<PlanRoomResult> {
  const supabase = await planGuard(projectId);
  const rows = await roomSections(supabase, projectId, input.sectionIds);
  if (!rows) return { ok: false, error: "sitePlan.errors.failed" };
  const now = new Date().toISOString();
  const name = input.name !== undefined ? clean(input.name) : undefined;
  if (input.name !== undefined && !name) return { ok: false, error: "sitePlan.errors.nameRequired" };

  const patch: Record<string, unknown> = { updated_at: now };
  if (name) {
    patch.room = name;
    patch.label = name;
  }
  if (input.geometry) patch.geometry = clampGeometry(input.geometry);
  if (Object.keys(patch).length > 1) {
    const { error } = await supabase.from("project_plan_sections").update(patch).in("id", input.sectionIds);
    if (error) return { ok: false, error: "sitePlan.errors.failed" };
  }
  for (const [sectionId, contractor] of Object.entries(input.contractors ?? {})) {
    if (!input.sectionIds.includes(sectionId)) continue;
    await supabase
      .from("project_plan_sections")
      .update({ contractor_name: clean(contractor), updated_at: now })
      .eq("id", sectionId);
  }

  const first = rows[0];
  for (const trade of input.addTrades ?? []) {
    const error = await insertTradeSection(
      supabase,
      {
        tenant_id: first.tenant_id,
        plan_id: first.plan_id,
        page: first.page,
        geometry: input.geometry ? clampGeometry(input.geometry) : first.geometry,
        room: name ?? first.room ?? "",
      },
      trade,
    );
    if (error) return { ok: false, error: "sitePlan.errors.failed" };
  }

  const remove = (input.removeSectionIds ?? []).filter((id) => input.sectionIds.includes(id));
  if (remove.length > 0) {
    const { error } = await supabase.from("project_plan_sections").delete().in("id", remove);
    if (error) return { ok: false, error: "sitePlan.errors.failed" };
  }
  return done(projectId);
}

export async function deletePlanRoom(projectId: string, sectionIds: string[]): Promise<PlanRoomResult> {
  const supabase = await planGuard(projectId);
  const rows = await roomSections(supabase, projectId, sectionIds);
  if (!rows) return { ok: false, error: "sitePlan.errors.failed" };
  const { error } = await supabase.from("project_plan_sections").delete().in("id", sectionIds);
  if (error) return { ok: false, error: "sitePlan.errors.failed" };
  return done(projectId);
}

/** Seitenzahl eines PDF-Plans, sobald der Browser sie kennt (nur mit Planrecht). */
export async function setPlanPageCount(projectId: string, planId: string, pageCount: number): Promise<void> {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: "plan.manage",
  });
  if (!allowed) return;
  const count = Math.max(1, Math.min(500, Math.round(pageCount)));
  await supabase
    .from("project_plans")
    .update({ page_count: count })
    .eq("id", planId)
    .eq("project_id", projectId);
}

/**
 * Plan mit allen Räumen entfernen (Recht "Pläne verwalten"). Einträge und Aufgaben bleiben,
 * verlieren nur den Raumbezug; die Kopie im Projektordner „Pläne“ bleibt liegen.
 */
export async function deleteSitePlan(projectId: string, planId: string): Promise<PlanRoomResult> {
  const supabase = await planGuard(projectId);
  const { data: plan } = await supabase
    .from("project_plans")
    .select("id, file_path, storage_bucket")
    .eq("id", planId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!plan) return { ok: false, error: "sitePlan.errors.failed" };
  const { data: deleted, error } = await supabase.from("project_plans").delete().eq("id", planId).select("id");
  if (error || !deleted?.length) return { ok: false, error: "sitePlan.errors.failed" };
  await supabase.storage.from(String(plan.storage_bucket ?? "project-plans")).remove([String(plan.file_path)]);
  return done(projectId);
}

import "server-only";

import type { createClient } from "@/lib/database/server";
import type { PlanFileKind } from "@/lib/projects/site-log-types";
import type { SiteLogPhaseStatus } from "@/lib/projects/site-log-phase-progress";

import type { SitePlanData, SitePlanFile, SitePlanItem, SitePlanTemplate } from "./site-plan-types";
import { parsePin, type PlanPhaseRow, type PlanSectionRow } from "./site-plan-rooms";

export type { SitePlanData, SitePlanFile, SitePlanItem, SitePlanTemplate } from "./site-plan-types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const CLOSED_TASK_STATUSES = ["done", "cancelled"];
const PHASE_STATUSES: SiteLogPhaseStatus[] = ["open", "in_progress", "done"];

async function capability(supabase: Supabase, projectId: string, cap: string): Promise<boolean> {
  const { data } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: cap,
  });
  return data === true;
}

export async function loadSitePlanData(supabase: Supabase, projectId: string): Promise<SitePlanData> {
  const [canManagePlan, canWritePhases, plansRes, templatesRes] = await Promise.all([
    capability(supabase, projectId, "plan.manage"),
    capability(supabase, projectId, "sitelog.write"),
    supabase
      .from("project_plans")
      .select("id, name, kind, mime_type, page_count, file_path, storage_bucket, updated_at")
      .eq("project_id", projectId)
      .order("created_at", { ascending: true }),
    supabase
      .from("site_log_templates")
      .select("id, name, is_system, site_log_template_phases(trade)")
      .order("is_system", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  const planRows = (plansRes.data ?? []) as Record<string, unknown>[];
  const plans: SitePlanFile[] = await Promise.all(
    planRows.map(async (row) => {
      const { data: signed } = await supabase.storage
        .from(String(row.storage_bucket ?? "project-plans"))
        .createSignedUrl(String(row.file_path), 3600);
      return {
        id: String(row.id),
        name: String(row.name ?? ""),
        kind: String(row.kind ?? "image") as PlanFileKind,
        mimeType: typeof row.mime_type === "string" ? row.mime_type : null,
        pageCount: Math.max(1, Number(row.page_count ?? 1)),
        signedUrl: signed?.signedUrl ?? null,
        updatedAt: String(row.updated_at ?? ""),
      };
    }),
  );

  const planIds = plans.map((p) => p.id);
  const { data: sectionRows } = planIds.length
    ? await supabase
        .from("project_plan_sections")
        .select("id, plan_id, page, geometry, trade, room, label, contractor_name, created_at")
        .in("plan_id", planIds)
        .order("created_at", { ascending: true })
    : { data: [] };
  const sections: PlanSectionRow[] = ((sectionRows ?? []) as Record<string, unknown>[]).map((row) => {
    const g = (row.geometry ?? {}) as Record<string, unknown>;
    return {
      id: String(row.id),
      plan_id: String(row.plan_id),
      page: Math.max(1, Number(row.page ?? 1)),
      geometry: { x: Number(g.x ?? 0), y: Number(g.y ?? 0), w: Number(g.w ?? 10), h: Number(g.h ?? 10) },
      trade: typeof row.trade === "string" ? row.trade : null,
      room: typeof row.room === "string" ? row.room : null,
      label: typeof row.label === "string" ? row.label : null,
      contractor_name: typeof row.contractor_name === "string" ? row.contractor_name : null,
    };
  });

  const sectionIds = sections.map((s) => s.id);
  const [phasesRes, entriesRes, tasksRes] = sectionIds.length
    ? await Promise.all([
        supabase
          .from("project_trade_phases")
          .select("id, section_id, name, sort_order, status, completed_at")
          .in("section_id", sectionIds),
        supabase
          .from("project_site_log_entries")
          .select("id, plan_section_id, plan_pin, events, category, occurred_at")
          .eq("project_id", projectId)
          .in("plan_section_id", sectionIds)
          .order("occurred_at", { ascending: false })
          .limit(300),
        supabase
          .from("tenant_tasks")
          .select("id, plan_section_id, plan_pin, title, status, due_date, created_at")
          .in("plan_section_id", sectionIds)
          .not("status", "in", `(${CLOSED_TASK_STATUSES.join(",")})`)
          .order("created_at", { ascending: false })
          .limit(300),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];

  const phases: PlanPhaseRow[] = ((phasesRes.data ?? []) as Record<string, unknown>[]).map((row) => {
    const status = String(row.status ?? "open") as SiteLogPhaseStatus;
    return {
      id: String(row.id),
      section_id: String(row.section_id),
      name: String(row.name ?? ""),
      sort_order: Number(row.sort_order ?? 0),
      status: PHASE_STATUSES.includes(status) ? status : "open",
      completed_at: typeof row.completed_at === "string" ? row.completed_at : null,
    };
  });

  const items: SitePlanItem[] = [
    ...((entriesRes.data ?? []) as Record<string, unknown>[]).map(
      (row): SitePlanItem => ({
        id: String(row.id),
        kind: "entry",
        sectionId: String(row.plan_section_id),
        pin: parsePin(row.plan_pin),
        text: String(row.events ?? "").trim(),
        at: String(row.occurred_at ?? ""),
        category: typeof row.category === "string" ? row.category : null,
        status: null,
        dueDate: null,
      }),
    ),
    ...((tasksRes.data ?? []) as Record<string, unknown>[]).map(
      (row): SitePlanItem => ({
        id: String(row.id),
        kind: "task",
        sectionId: String(row.plan_section_id),
        pin: parsePin(row.plan_pin),
        text: String(row.title ?? "").trim(),
        at: String(row.created_at ?? ""),
        category: null,
        status: typeof row.status === "string" ? row.status : null,
        dueDate: typeof row.due_date === "string" ? row.due_date : null,
      }),
    ),
  ].sort((a, b) => b.at.localeCompare(a.at));

  // Gewerke-Vorlagen: je Vorlage das Gewerk ihrer Phasen; eigene Vorlagen vor den Systemvorlagen.
  const templates: SitePlanTemplate[] = ((templatesRes.data ?? []) as Record<string, unknown>[])
    .map((row) => {
      const phaseRows = (row.site_log_template_phases ?? []) as { trade?: string | null }[];
      const trade = phaseRows.find((p) => p.trade?.trim())?.trade?.trim() ?? "";
      return {
        id: String(row.id),
        name: String(row.name ?? ""),
        trade,
        phaseCount: phaseRows.length,
        isSystem: row.is_system === true,
      };
    })
    .filter((tpl) => tpl.trade && tpl.phaseCount > 0);

  return { plans, sections, phases, items, templates, canManagePlan, canWritePhases };
}

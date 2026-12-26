"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireProjectCapability } from "@/lib/permissions/requirePermission";
import { Routes } from "@/lib/routes";
import { listSiteLogAttendeeOptions } from "@/lib/projects/site-log-attendee-options";
import type { SiteLogAttendeeOption } from "@/lib/projects/site-log-attendee-options";

export type SiteLogAttendeeInput = {
  user_id?: string | null;
  display_name: string;
};

async function guard(projectId: string, capability: string) {
  const supabase = await createClient();
  await requireProjectCapability(supabase, projectId, capability);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, userId: user?.id ?? null };
}

export async function getSiteLogAttendeeOptions(projectId: string): Promise<{
  currentUserId: string | null;
  options: SiteLogAttendeeOption[];
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id ?? null;

  const { data: allowed } = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: "sitelog.read",
  });
  if (!allowed) return { currentUserId: userId, options: [] };

  const { data: project } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) return { currentUserId: userId, options: [] };
  const options = await listSiteLogAttendeeOptions(
    supabase,
    project.tenant_id as string,
    projectId
  );
  return { currentUserId: userId, options };
}

export async function createSiteLogEntry(
  projectId: string,
  input: {
    log_date?: string;
    occurred_at?: string;
    category?: string;
    trade?: string;
    weather?: string;
    events?: string;
    important_factors?: string;
    unforeseen_factors?: string;
    appointment_event_id?: string | null;
    attendees?: SiteLogAttendeeInput[];
    area_id?: string | null;
    company_id?: string | null;
    category_id?: string | null;
    priority?: string | null;
    follow_up?: boolean;
    /** Raum (Abschnitt) und Stelle im Plan, aus der Baustelle. */
    plan_section_id?: string | null;
    plan_pin?: { x: number; y: number; page: number } | null;
  }
) {
  const { supabase, userId } = await guard(projectId, "sitelog.write");
  const { data: project } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) throw new Error("Project not found");

  const occurredAt = input.occurred_at ?? new Date().toISOString();
  const logDate = input.log_date ?? occurredAt.slice(0, 10);

  const { data: entry, error } = await supabase
    .from("project_site_log_entries")
    .insert({
      tenant_id: project.tenant_id,
      project_id: projectId,
      log_date: logDate,
      occurred_at: occurredAt,
      category: input.category ?? "event",
      trade: input.trade ?? null,
      weather: input.weather ?? null,
      events: input.events ?? null,
      important_factors: input.important_factors ?? null,
      unforeseen_factors: input.unforeseen_factors ?? null,
      appointment_event_id: input.appointment_event_id ?? null,
      area_id: input.area_id ?? null,
      company_id: input.company_id ?? null,
      // Nur mit Raum senden: so laufen Einträge auch, solange die Migration noch fehlt.
      ...(input.plan_section_id
        ? { plan_section_id: input.plan_section_id, plan_pin: input.plan_pin ?? null }
        : {}),
      category_id: input.category_id ?? null,
      priority: input.priority ?? "normal",
      created_by: userId,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  if (entry?.id && input.appointment_event_id) {
    await linkSiteLogEntryToAppointment(
      project.tenant_id,
      input.appointment_event_id,
      entry.id,
      userId
    );
  }

  if (entry?.id && input.attendees?.length) {
    const rows = input.attendees.map((attendee) => ({
      tenant_id: project.tenant_id,
      entry_id: entry.id,
      user_id: attendee.user_id ?? null,
      display_name: attendee.display_name.trim(),
    }));
    const { error: attendeeError } = await supabase
      .from("project_site_log_entry_attendees")
      .insert(rows);
    if (attendeeError) throw new Error(attendeeError.message);
  }

  revalidatePath(Routes.projects.project(projectId));
  revalidatePath(Routes.projects.siteLogs);
  if (entry?.id && input.follow_up) {
    // Nachverfolgen heißt: normale Aufgabe am Projekt (die alten Maßnahmen gehen darin auf).
    const [{ createTaskFromDialog }, { siteQuickTaskTitle }, { getServerTranslator }] = await Promise.all([
      import("@/app/(main)/dashboard/tasks/_actions/tenant-tasks"),
      import("@/lib/site-field/site-quick-capture"),
      import("@/i18n/server"),
    ]);
    const { t } = await getServerTranslator();
    const { data: meta } = await supabase.from("projects").select("code, name").eq("id", projectId).maybeSingle();
    await createTaskFromDialog({
      title: siteQuickTaskTitle(input.events ?? "", t("siteField.quick.taskFallback")),
      description: input.events?.trim() || null,
      linkedEntityType: "project",
      linkedEntityId: projectId,
      linkedEntityLabel: meta ? `${meta.code ? `${meta.code} – ` : ""}${meta.name ?? ""}`.trim() : null,
    });
  }
  return entry?.id;
}

export async function updateSiteLogEntry(
  projectId: string,
  entryId: string,
  input: {
    occurred_at?: string;
    log_date?: string;
    category?: string;
    trade?: string;
    weather?: string;
    events?: string;
    important_factors?: string;
    unforeseen_factors?: string;
    appointment_event_id?: string | null;
  }
) {
  const { supabase, userId } = await guard(projectId, "sitelog.write");
  const { data: project } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) throw new Error("Project not found");

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (input.occurred_at !== undefined) {
    patch.occurred_at = input.occurred_at;
    if (!input.log_date) patch.log_date = input.occurred_at.slice(0, 10);
  }
  if (input.log_date !== undefined) patch.log_date = input.log_date;
  if (input.category !== undefined) patch.category = input.category;
  if (input.trade !== undefined) patch.trade = input.trade;
  if (input.weather !== undefined) patch.weather = input.weather;
  if (input.events !== undefined) patch.events = input.events;
  if (input.important_factors !== undefined) patch.important_factors = input.important_factors;
  if (input.unforeseen_factors !== undefined) patch.unforeseen_factors = input.unforeseen_factors;
  if (input.appointment_event_id !== undefined) {
    patch.appointment_event_id = input.appointment_event_id;
  }

  const { error } = await supabase
    .from("project_site_log_entries")
    .update(patch)
    .eq("id", entryId)
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);

  if (input.appointment_event_id) {
    await linkSiteLogEntryToAppointment(
      project.tenant_id,
      input.appointment_event_id,
      entryId,
      userId
    );
  }

  revalidatePath(Routes.projects.project(projectId));
  revalidatePath(Routes.projects.siteLogs);
}

export async function deleteSiteLogEntry(projectId: string, entryId: string) {
  const { supabase } = await guard(projectId, "sitelog.write");
  const { error } = await supabase
    .from("project_site_log_entries")
    .delete()
    .eq("id", entryId)
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  revalidatePath(Routes.projects.project(projectId));
  revalidatePath(Routes.projects.siteLogs);
}

async function linkSiteLogEntryToAppointment(
  tenantId: string,
  eventId: string,
  entryId: string,
  userId: string | null
) {
  const supabase = await createClient();
  await supabase
    .schema("mail")
    .from("calendar_event_links")
    .upsert(
      {
        tenant_id: tenantId,
        event_id: eventId,
        entity_type: "project_site_log_entry",
        entity_id: entryId,
        created_by: userId,
      },
      { onConflict: "event_id,entity_type,entity_id" }
    );
}

export async function getSiteLogLinkedAppointments(entryIds: string[]) {
  if (entryIds.length === 0) return {};
  const supabase = await createClient();
  const { data: links } = await supabase
    .schema("mail")
    .from("calendar_event_links")
    .select("entity_id, event_id")
    .eq("entity_type", "project_site_log_entry")
    .in("entity_id", entryIds);

  const eventIds = [...new Set((links ?? []).map((l) => l.event_id as string))];
  if (eventIds.length === 0) return {};

  const { data: events } = await supabase
    .schema("mail")
    .from("calendar_events")
    .select("id, subject, starts_at, ends_at, location")
    .in("id", eventIds);

  const eventById = Object.fromEntries((events ?? []).map((e) => [e.id as string, e]));
  const result: Record<
    string,
    { id: string; subject: string; starts_at: string; ends_at: string; location: string | null }
  > = {};

  for (const link of links ?? []) {
    const ev = eventById[link.event_id as string];
    if (ev) {
      result[link.entity_id as string] = ev as {
        id: string;
        subject: string;
        starts_at: string;
        ends_at: string;
        location: string | null;
      };
    }
  }
  return result;
}

export async function createPlanSection(
  projectId: string,
  planId: string,
  input: {
    page?: number;
    geometry: { x: number; y: number; w: number; h: number };
    trade?: string;
    room?: string;
    label?: string;
    template_id?: string;
  }
) {
  const { supabase } = await guard(projectId, "plan.manage");
  const { data: plan } = await supabase
    .from("project_plans")
    .select("tenant_id")
    .eq("id", planId)
    .eq("project_id", projectId)
    .maybeSingle();
  if (!plan) throw new Error("Plan not found");

  const { data: section, error } = await supabase
    .from("project_plan_sections")
    .insert({
      tenant_id: plan.tenant_id,
      plan_id: planId,
      page: input.page ?? 1,
      geometry: input.geometry,
      trade: input.trade ?? null,
      room: input.room ?? null,
      label: input.label ?? null,
      template_id: input.template_id ?? null,
    })
    .select("id")
    .single();
  if (error) throw new Error(error.message);

  if (input.template_id && section?.id) {
    await applyTemplateToSection(projectId, section.id, input.template_id);
  }

  revalidatePath(Routes.projects.project(projectId));
  return section?.id;
}

export async function updatePlanSection(
  projectId: string,
  sectionId: string,
  input: {
    geometry?: { x: number; y: number; w: number; h: number };
    trade?: string | null;
    room?: string | null;
    label?: string | null;
  }
) {
  const { supabase } = await guard(projectId, "plan.manage");
  const { error } = await supabase
    .from("project_plan_sections")
    .update({ ...input, updated_at: new Date().toISOString() })
    .eq("id", sectionId);
  if (error) throw new Error(error.message);
  revalidatePath(Routes.projects.project(projectId));
}

export async function deletePlanSection(projectId: string, sectionId: string) {
  const { supabase } = await guard(projectId, "plan.manage");
  const { error } = await supabase.from("project_plan_sections").delete().eq("id", sectionId);
  if (error) throw new Error(error.message);
  revalidatePath(Routes.projects.project(projectId));
}

export async function updateTradePhaseStatus(
  projectId: string,
  phaseId: string,
  status: "open" | "in_progress" | "done"
) {
  const { supabase } = await guard(projectId, "sitelog.write");
  const { error } = await supabase
    .from("project_trade_phases")
    .update({
      status,
      completed_at: status === "done" ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", phaseId);
  if (error) throw new Error(error.message);
  revalidatePath(Routes.projects.project(projectId));
}

export async function applyTemplateToSection(
  projectId: string,
  sectionId: string,
  templateId: string
) {
  const { supabase } = await guard(projectId, "plan.manage");
  const { data: section } = await supabase
    .from("project_plan_sections")
    .select("tenant_id, trade")
    .eq("id", sectionId)
    .maybeSingle();
  if (!section) throw new Error("Section not found");

  const { data: phases } = await supabase
    .from("site_log_template_phases")
    .select("trade, phase_name, sort_order")
    .eq("template_id", templateId)
    .order("sort_order");

  const rows = phases ?? [];
  if (rows.length === 0) return;

  const primaryTrade = rows[0]?.trade?.trim();

  await supabase.from("project_trade_phases").delete().eq("section_id", sectionId);

  const { error: phaseErr } = await supabase.from("project_trade_phases").insert(
    rows.map((p) => ({
      tenant_id: section.tenant_id,
      section_id: sectionId,
      name: p.phase_name,
      sort_order: p.sort_order,
      status: "open",
    }))
  );
  if (phaseErr) throw new Error(phaseErr.message);

  const { error: sectionErr } = await supabase
    .from("project_plan_sections")
    .update({
      template_id: templateId,
      trade: section.trade?.trim() || primaryTrade || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", sectionId);
  if (sectionErr) throw new Error(sectionErr.message);

  revalidatePath(Routes.projects.project(projectId));
}

export async function createSiteLogTemplate(
  projectId: string,
  input: {
    name: string;
    industry: string;
    description?: string | null;
    phases: { trade: string; phase_name: string; sort_order: number }[];
  }
) {
  const { supabase } = await guard(projectId, "config.manage");
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const tenantId = tenantData as string | null;
  if (!tenantId) throw new Error("Tenant not found");

  const name = input.name.trim();
  if (!name) throw new Error("Name required");

  const { data: template, error: tErr } = await supabase
    .from("site_log_templates")
    .insert({
      tenant_id: tenantId,
      industry: input.industry,
      name,
      description: input.description?.trim() || null,
      is_system: false,
    })
    .select("id")
    .single();
  if (tErr) throw new Error(tErr.message);

  const phases = input.phases
    .map((p, index) => ({
      template_id: template.id,
      trade: p.trade.trim() || "Allgemein",
      phase_name: p.phase_name.trim(),
      sort_order: p.sort_order || (index + 1) * 10,
    }))
    .filter((p) => p.phase_name.length > 0);

  if (phases.length > 0) {
    const { error } = await supabase.from("site_log_template_phases").insert(phases);
    if (error) throw new Error(error.message);
  }

  revalidatePath(Routes.projects.project(projectId));
  return template.id as string;
}

export async function getSiteLogTemplateDetail(projectId: string, templateId: string) {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data: template, error: tErr } = await supabase
    .from("site_log_templates")
    .select("id, name, industry, description, is_system, tenant_id")
    .eq("id", templateId)
    .maybeSingle();
  if (tErr) throw new Error(tErr.message);
  if (!template) throw new Error("Template not found");

  const { data: phases, error: pErr } = await supabase
    .from("site_log_template_phases")
    .select("trade, phase_name, sort_order")
    .eq("template_id", templateId)
    .order("sort_order");
  if (pErr) throw new Error(pErr.message);

  return {
    ...template,
    phases: phases ?? [],
  };
}

export async function updateSiteLogTemplate(
  projectId: string,
  templateId: string,
  input: {
    name: string;
    industry: string;
    description?: string | null;
    phases: { trade: string; phase_name: string; sort_order: number }[];
  }
) {
  const { supabase } = await guard(projectId, "config.manage");
  const { data: template } = await supabase
    .from("site_log_templates")
    .select("id, is_system, tenant_id")
    .eq("id", templateId)
    .maybeSingle();
  if (!template) throw new Error("Template not found");
  if (template.is_system) throw new Error("System templates cannot be edited");

  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const tenantId = tenantData as string | null;
  if (template.tenant_id !== tenantId) throw new Error("Not allowed");

  const name = input.name.trim();
  if (!name) throw new Error("Name required");

  const { error: uErr } = await supabase
    .from("site_log_templates")
    .update({
      name,
      industry: input.industry,
      description: input.description?.trim() || null,
    })
    .eq("id", templateId);
  if (uErr) throw new Error(uErr.message);

  await supabase.from("site_log_template_phases").delete().eq("template_id", templateId);

  const phases = input.phases
    .map((p, index) => ({
      template_id: templateId,
      trade: p.trade.trim() || "Allgemein",
      phase_name: p.phase_name.trim(),
      sort_order: p.sort_order || (index + 1) * 10,
    }))
    .filter((p) => p.phase_name.length > 0);

  if (phases.length > 0) {
    const { error } = await supabase.from("site_log_template_phases").insert(phases);
    if (error) throw new Error(error.message);
  }

  revalidatePath(Routes.projects.project(projectId));
}

export async function duplicateSiteLogTemplate(
  projectId: string,
  sourceTemplateId: string,
  name?: string
) {
  const { supabase } = await guard(projectId, "config.manage");
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const tenantId = tenantData as string | null;
  if (!tenantId) throw new Error("Tenant not found");

  const { data: source } = await supabase
    .from("site_log_templates")
    .select("name, industry, description")
    .eq("id", sourceTemplateId)
    .maybeSingle();
  if (!source) throw new Error("Template not found");

  const { data: phases } = await supabase
    .from("site_log_template_phases")
    .select("trade, phase_name, sort_order")
    .eq("template_id", sourceTemplateId)
    .order("sort_order");

  const copyName = (name?.trim() || `${source.name} (Kopie)`).slice(0, 120);

  const { data: template, error: tErr } = await supabase
    .from("site_log_templates")
    .insert({
      tenant_id: tenantId,
      industry: source.industry,
      name: copyName,
      description: source.description,
      is_system: false,
    })
    .select("id")
    .single();
  if (tErr) throw new Error(tErr.message);

  if (template?.id && phases?.length) {
    const { error } = await supabase.from("site_log_template_phases").insert(
      phases.map((p) => ({
        template_id: template.id,
        trade: p.trade,
        phase_name: p.phase_name,
        sort_order: p.sort_order,
      }))
    );
    if (error) throw new Error(error.message);
  }

  revalidatePath(Routes.projects.project(projectId));
  return template.id as string;
}

export async function deleteSiteLogTemplate(projectId: string, templateId: string) {
  const { supabase } = await guard(projectId, "config.manage");
  const { data: template } = await supabase
    .from("site_log_templates")
    .select("id, is_system, tenant_id")
    .eq("id", templateId)
    .maybeSingle();
  if (!template) throw new Error("Template not found");
  if (template.is_system) throw new Error("System templates cannot be deleted");

  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const tenantId = tenantData as string | null;
  if (template.tenant_id !== tenantId) throw new Error("Not allowed");

  const { error } = await supabase.from("site_log_templates").delete().eq("id", templateId);
  if (error) throw new Error(error.message);
  revalidatePath(Routes.projects.project(projectId));
}

export async function saveSectionAsTemplate(
  projectId: string,
  sectionId: string,
  name: string,
  industry: string
) {
  const { supabase } = await guard(projectId, "config.manage");
  const { data: section } = await supabase
    .from("project_plan_sections")
    .select("tenant_id, trade")
    .eq("id", sectionId)
    .maybeSingle();
  if (!section) throw new Error("Section not found");

  const { data: phases } = await supabase
    .from("project_trade_phases")
    .select("name, sort_order")
    .eq("section_id", sectionId)
    .order("sort_order");

  const { data: template, error: tErr } = await supabase
    .from("site_log_templates")
    .insert({
      tenant_id: section.tenant_id,
      industry,
      name,
      is_system: false,
    })
    .select("id")
    .single();
  if (tErr) throw new Error(tErr.message);

  if (template?.id && phases?.length) {
    const { error } = await supabase.from("site_log_template_phases").insert(
      phases.map((p) => ({
        template_id: template.id,
        trade: section.trade ?? "Allgemein",
        phase_name: p.name,
        sort_order: p.sort_order,
      }))
    );
    if (error) throw new Error(error.message);
  }
  revalidatePath(Routes.projects.project(projectId));
  return template?.id;
}

export async function getSignedPlanUrl(filePath: string, bucket = "project-plans") {
  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(filePath, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireProjectCapability } from "@/lib/permissions/requirePermission";
import {
  DEFAULT_SITE_LOG_CATEGORY_NAMES,
  draftFromChronology,
  measureTitleFromEntry,
  type SiteMeasureStatus,
  type SitePriority,
} from "@/lib/projects/site-docs";
import { Routes } from "@/lib/routes";

export type SiteArea = { id: string; name: string };
export type SiteCategory = { id: string; name: string };
export type SiteCompany = { id: string; company_name: string; role: string };
export type SiteMeasure = {
  id: string;
  title: string;
  status: SiteMeasureStatus;
  priority: SitePriority;
  assignee_name: string | null;
  due_on: string | null;
  site_log_entry_id: string | null;
};
export type SiteHandover = { id: string; log_date: string; body: string };
export type SiteReport = { id: string; log_date: string; status: "draft" | "final"; body: string };

async function guard(projectId: string, capability: string) {
  const supabase = await createClient();
  await requireProjectCapability(supabase, projectId, capability);
  const { data: project } = await supabase
    .from("projects")
    .select("tenant_id")
    .eq("id", projectId)
    .maybeSingle();
  if (!project) throw new Error("Project not found");
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, tenantId: project.tenant_id as string, userId: user?.id ?? null };
}

function refresh(projectId: string) {
  revalidatePath(Routes.projects.project(projectId));
  revalidatePath(Routes.site);
}

async function ensureCategories(projectId: string) {
  const { supabase, tenantId } = await guard(projectId, "sitelog.read");
  const { data } = await supabase
    .from("project_site_log_categories")
    .select("id")
    .eq("project_id", projectId)
    .is("archived_at", null)
    .limit(1);
  if ((data ?? []).length > 0) return;
  const canWrite = await supabase.rpc("can_access_project_capability", {
    p_project_id: projectId,
    p_capability: "sitelog.write",
  });
  if (!canWrite.data) return;
  await supabase.from("project_site_log_categories").insert(
    DEFAULT_SITE_LOG_CATEGORY_NAMES.map((name, index) => ({
      tenant_id: tenantId,
      project_id: projectId,
      name,
      sort_order: index,
    })),
  );
}

export async function getSiteDocLookups(projectId: string): Promise<{
  areas: SiteArea[];
  categories: SiteCategory[];
  companies: SiteCompany[];
  customers: { id: string; name: string }[];
}> {
  await ensureCategories(projectId);
  const { supabase, tenantId } = await guard(projectId, "sitelog.read");
  const [areas, categories, companies, customers] = await Promise.all([
    supabase
      .from("project_site_areas")
      .select("id, name")
      .eq("project_id", projectId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("project_site_log_categories")
      .select("id, name")
      .eq("project_id", projectId)
      .is("archived_at", null)
      .order("sort_order"),
    supabase
      .from("project_site_companies")
      .select("id, company_name, role")
      .eq("project_id", projectId)
      .order("company_name"),
    supabase
      .from("finance_customers")
      .select("id, name")
      .eq("tenant_id", tenantId)
      .eq("is_active", true)
      .order("name")
      .limit(200),
  ]);
  return {
    areas: (areas.data ?? []) as SiteArea[],
    categories: (categories.data ?? []) as SiteCategory[],
    companies: (companies.data ?? []) as SiteCompany[],
    customers: (customers.data ?? []) as { id: string; name: string }[],
  };
}

export async function addSiteArea(projectId: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const { supabase, tenantId } = await guard(projectId, "sitelog.write");
  const { error } = await supabase.from("project_site_areas").insert({
    tenant_id: tenantId,
    project_id: projectId,
    name: trimmed,
  });
  if (error) throw new Error(error.message);
  refresh(projectId);
}

export async function addSiteCategory(projectId: string, name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const { supabase, tenantId } = await guard(projectId, "sitelog.write");
  const { error } = await supabase.from("project_site_log_categories").insert({
    tenant_id: tenantId,
    project_id: projectId,
    name: trimmed,
  });
  if (error) throw new Error(error.message);
  refresh(projectId);
}

export async function addSiteCompany(
  projectId: string,
  input: { companyName: string; role: string; customerId?: string | null },
) {
  const companyName = input.companyName.trim();
  if (!companyName) return;
  const { supabase, tenantId } = await guard(projectId, "sitelog.write");
  const { error } = await supabase.from("project_site_companies").insert({
    tenant_id: tenantId,
    project_id: projectId,
    company_name: companyName,
    role: input.role.trim() || "other",
    customer_id: input.customerId || null,
  });
  if (error) throw new Error(error.message);
  refresh(projectId);
}

export async function listSiteMeasures(projectId: string): Promise<SiteMeasure[]> {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data, error } = await supabase
    .from("project_site_measures")
    .select("id, title, status, priority, assignee_name, due_on, site_log_entry_id")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SiteMeasure[];
}

export async function createSiteMeasure(
  projectId: string,
  input: {
    title: string;
    priority?: SitePriority;
    assigneeName?: string | null;
    dueOn?: string | null;
    siteLogEntryId?: string | null;
  },
) {
  const title = input.title.trim();
  if (!title) return;
  const { supabase, tenantId, userId } = await guard(projectId, "sitelog.write");
  const { error } = await supabase.from("project_site_measures").insert({
    tenant_id: tenantId,
    project_id: projectId,
    title,
    priority: input.priority ?? "normal",
    assignee_name: input.assigneeName ?? null,
    due_on: input.dueOn || null,
    site_log_entry_id: input.siteLogEntryId ?? null,
    created_by: userId,
  });
  if (error) throw new Error(error.message);
  refresh(projectId);
}

export async function setSiteMeasureStatus(
  projectId: string,
  measureId: string,
  status: SiteMeasureStatus,
) {
  const { supabase } = await guard(projectId, "sitelog.write");
  const { error } = await supabase
    .from("project_site_measures")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", measureId)
    .eq("project_id", projectId);
  if (error) throw new Error(error.message);
  refresh(projectId);
}

async function chronology(projectId: string, logDate: string) {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data } = await supabase
    .from("project_site_log_entries")
    .select("occurred_at, events")
    .eq("project_id", projectId)
    .eq("log_date", logDate)
    .order("occurred_at");
  return draftFromChronology(
    (data ?? []).map((row) => ({
      occurredAt: String(row.occurred_at ?? ""),
      text: typeof row.events === "string" ? row.events : "",
    })),
  );
}

export async function getSiteHandover(projectId: string, logDate: string): Promise<SiteHandover | null> {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data } = await supabase
    .from("project_site_handovers")
    .select("id, log_date, body")
    .eq("project_id", projectId)
    .eq("log_date", logDate)
    .maybeSingle();
  return (data as SiteHandover | null) ?? null;
}

export async function listSiteHandovers(projectId: string): Promise<SiteHandover[]> {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data, error } = await supabase
    .from("project_site_handovers")
    .select("id, log_date, body")
    .eq("project_id", projectId)
    .order("log_date", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SiteHandover[];
}

export async function saveSiteHandover(projectId: string, logDate: string, body: string) {
  const { supabase, tenantId, userId } = await guard(projectId, "sitelog.write");
  const { error } = await supabase.from("project_site_handovers").upsert(
    {
      tenant_id: tenantId,
      project_id: projectId,
      log_date: logDate,
      body,
      created_by: userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,log_date" },
  );
  if (error) throw new Error(error.message);
  refresh(projectId);
}

export async function draftSiteHandover(projectId: string, logDate: string): Promise<string> {
  await guard(projectId, "sitelog.read");
  return chronology(projectId, logDate);
}

export async function listSiteReports(projectId: string): Promise<SiteReport[]> {
  const { supabase } = await guard(projectId, "sitelog.read");
  const { data, error } = await supabase
    .from("project_site_reports")
    .select("id, log_date, status, body")
    .eq("project_id", projectId)
    .order("log_date", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as SiteReport[];
}

export async function saveSiteReport(
  projectId: string,
  logDate: string,
  input: { body: string; status: "draft" | "final" },
) {
  const { supabase, tenantId, userId } = await guard(projectId, "sitelog.write");
  const { error } = await supabase.from("project_site_reports").upsert(
    {
      tenant_id: tenantId,
      project_id: projectId,
      log_date: logDate,
      body: input.body,
      status: input.status,
      created_by: userId,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "project_id,log_date" },
  );
  if (error) throw new Error(error.message);
  refresh(projectId);
}

export async function draftSiteReport(projectId: string, logDate: string): Promise<string> {
  await guard(projectId, "sitelog.read");
  return chronology(projectId, logDate);
}

export async function createMeasureFromEntry(projectId: string, entryId: string, text: string) {
  await createSiteMeasure(projectId, {
    title: measureTitleFromEntry(text),
    siteLogEntryId: entryId,
  });
}

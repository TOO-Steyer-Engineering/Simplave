"use server";
type JsonValue =
 | string
 | number
 | boolean
 | null
 | { [key: string]: JsonValue }
 | JsonValue[];
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { getCalendarPermissionContext } from "@/lib/permissions/calendar";
import { assertCostCenterBelongsToTenant } from "@/lib/planning/planning-cost-center-validation";
import {
 costCenterRequiredValidationIssue,
 PLANNING_RANGE_INVALID_ISSUE,
 type PlanningUpsertSystemResult,
} from "@/lib/planning/planning-action-validation";
import { parsePlannedHoursInput } from "@/lib/planning/planning-hours-resolution";
import { assertWorkLineBookable } from "@/lib/projects/project-work-lines";

/** Rückgabetypen: nur aus `@/lib/planning/planning-action-validation` importieren — nicht aus diesem „use server“-Modul re-exportieren (Turbopack/Runtime-Grenze). */
type UpsertArgs = {
 /** Vorhandener Block (Bearbeiten); null/undefined = neuer Block. */
 id?: string | null;
 employeeId: string;
 startDate: string; // YYYY-MM-DD (inklusive)
 endDate: string; // YYYY-MM-DD (inklusive)
 systemCode?: string; // system_planning_types.code
 projectId?: string | null;
 projectWorkLineId?: string | null;
 note?: string | null;
 costCenterId?: string | null;
 plannedHours?: number | null;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isIsoDate(s: string): boolean {
 return ISO_DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

/**
 * WICHTIG: `profiles` ist per RLS auf den ganzen Mandanten sichtbar, nicht nur auf die eigene Zeile.
 * Ohne `.eq("id", user.id)` liefert die Abfrage bei mehreren Profilen pro Mandant N Zeilen und
 * `.maybeSingle()` wirft PGRST116 ("Results contain N rows").
 */
async function getProfileTenantId(supabase: SupabaseClient): Promise<string> {
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) throw new Error("Not authenticated.");
 const { data: profile, error } = await supabase
 .from("profiles")
 .select("tenant_id")
 .eq("id", user.id)
 .maybeSingle();
 if (error) throw error;
 if (!profile?.tenant_id) throw new Error("No tenant in profile.");
 return String(profile.tenant_id);
}
type ResolvedSystem = {
 systemTypeId: string;
 systemCode: string;
 allowsProject: boolean;
 tenantTypeId: string; // planning_types.id (tenant) for same code as systemCode
};
function normalizeUuidInput(v?: string | null): string | null {
 if (v == null) return null;
 const s = String(v).trim();
 if (s === "") return null; // IMPORTANT: prevent invalid uuid "" being sent to Postgres
 return s;
}
async function resolveTenantTypeIdByCode(
 supabase: SupabaseClient,
 code: string
): Promise<{ id: string; is_project: boolean }> {
 const { data, error } = await supabase
 .from("planning_types")
 .select("id, is_project")
 .eq("code", code)
 .eq("is_active", true)
 .maybeSingle();
 if (error) throw error;
 if (!data?.id) throw new Error(`planning_types not found/active for code=${code}`);
 return { id: String(data.id), is_project: Boolean(data.is_project) };
}
async function resolveSystemByCode(supabase: SupabaseClient, systemCode: string): Promise<ResolvedSystem> {
 const { data: sys, error: sysErr } = await supabase
 .from("system_planning_types")
 .select("id, code, allows_project")
 .eq("code", systemCode)
 .maybeSingle();
 if (sysErr) throw sysErr;
 if (!sys?.id) throw new Error(`system_planning_types not found for code=${systemCode}`);
 const tenantType = await resolveTenantTypeIdByCode(supabase, systemCode);
 return {
 systemTypeId: String(sys.id),
 systemCode: String(sys.code),
 allowsProject: Boolean(sys.allows_project),
 tenantTypeId: tenantType.id,
 };
}
async function resolveBookableWorkLineId(
 supabase: SupabaseClient,
 effectiveProjectId: string | null,
 workLineIdRaw?: string | null
): Promise<string | null> {
 const workLineId = normalizeUuidInput(workLineIdRaw);
 if (!workLineId) return null;
 const { data, error } = await supabase
  .from("project_work_lines")
  .select("id, project_id, is_visible_to_crew")
  .eq("id", workLineId)
  .maybeSingle();
 if (error) throw error;
 const issue = assertWorkLineBookable({
  projectId: effectiveProjectId,
  workLineId,
  line: data
   ? {
     id: String(data.id),
     project_id: String(data.project_id),
     is_visible_to_crew: Boolean(data.is_visible_to_crew),
    }
   : null,
 });
 if (issue) throw new Error(issue);
 return workLineId;
}

async function isEmployeeProjectMember(supabase: SupabaseClient, projectId: string, employeeId: string): Promise<boolean> {
 const { data, error } = await supabase
 .from("project_members")
 .select("id")
 .eq("project_id", projectId)
 .eq("employee_id", employeeId)
 .limit(1);
 if (error) throw error;
 return (data?.length ?? 0) > 0;
}
/** Standard-Kostenstelle ("Allgemein") des Tenants – Fallback für Einträge ohne Projekt. */
async function resolveDefaultCostCenterId(supabase: SupabaseClient, tenantId: string): Promise<string | null> {
 const { data, error } = await supabase
 .from("cost_centers")
 .select("id")
 .eq("tenant_id", tenantId)
 .eq("is_default", true)
 .eq("is_active", true)
 .limit(1)
 .maybeSingle();
 if (error) return null;
 return data?.id ? String(data.id) : null;
}
/** System-/Standardprojekte (z. B. "Intern") dürfen für jeden geplant werden (keine Mitgliedschaft nötig). */
async function isSystemProject(supabase: SupabaseClient, projectId: string): Promise<boolean> {
 const { data, error } = await supabase
 .from("projects")
 .select("is_system")
 .eq("id", projectId)
 .maybeSingle();
 if (error) throw error;
 return Boolean((data as { is_system?: boolean } | null)?.is_system);
}
function canEditSystemServer(args: {
 ctx: Awaited<ReturnType<typeof getCalendarPermissionContext>>;
 allowsProject: boolean;
 projectId: string | null;
 /** Ziel-Mitarbeiter des Eintrags (für Self-Service). */
 targetEmployeeId: string | null;
}): boolean {
 const { ctx, allowsProject, projectId, targetEmployeeId } = args;
 if (!ctx.employeeId) return false;
 // admin/office: alles editierbar (auch "Kein Projekt")
 if (ctx.isAdmin || ctx.isOffice) return true;
 // Self-Service: jeder darf seine EIGENEN Einträge pflegen.
 if (targetEmployeeId && targetEmployeeId === ctx.employeeId) return true;
 // project_lead/site_manager: nur wenn system-type Projekt erlaubt UND projectId gesetzt UND in projectEditIds
 if (ctx.canEditProjects && allowsProject && projectId) {
 if (ctx.projectEditIds.has("*")) return true;
 return ctx.projectEditIds.has(projectId);
 }
 return false;
}

type ExistingEntry = {
 id: string;
 employee_id: string;
 project_id: string | null;
 system_type_id: string | null;
 allows_project: boolean;
};

async function loadEntryForEdit(supabase: SupabaseClient, id: string): Promise<ExistingEntry> {
 const { data, error } = await supabase
 .from("planning_entries")
 .select("id, employee_id, project_id, system_type_id, system_planning_types(allows_project)")
 .eq("id", id)
 .maybeSingle();
 if (error) throw error;
 if (!data?.id) throw new Error("Planning entry not found.");
 const spt = (data as { system_planning_types?: { allows_project?: boolean } | null }).system_planning_types;
 return {
 id: String(data.id),
 employee_id: String(data.employee_id),
 project_id: data.project_id != null ? String(data.project_id) : null,
 system_type_id: data.system_type_id != null ? String(data.system_type_id) : null,
 allows_project: Boolean(spt?.allows_project),
 };
}

async function upsertPlanningEntrySystemImpl(supabase: SupabaseClient, args: UpsertArgs): Promise<PlanningUpsertSystemResult> {
 const ctx = await getCalendarPermissionContext(supabase);
 const systemCode = args.systemCode;
 if (!systemCode) throw new Error("systemCode is required.");
 if (!isIsoDate(args.startDate) || !isIsoDate(args.endDate)) {
 return { ok: false, validation: PLANNING_RANGE_INVALID_ISSUE };
 }
 if (args.endDate < args.startDate) {
 return { ok: false, validation: PLANNING_RANGE_INVALID_ISSUE };
 }
 const resolved = await resolveSystemByCode(supabase, systemCode);
 const projectId = normalizeUuidInput(args.projectId);
 const effectiveProjectId = resolved.allowsProject ? projectId : null;
 if (resolved.allowsProject && !effectiveProjectId) {
 throw new Error("Project is required for this type.");
 }
 if (!canEditSystemServer({ ctx, allowsProject: resolved.allowsProject, projectId: effectiveProjectId, targetEmployeeId: args.employeeId })) {
 throw new Error("Not allowed to edit this cell.");
 }
 // Wenn project gesetzt ist (und kein admin/office): target employee muss project member sein.
 // System-/Standardprojekte (z. B. "Intern") sind davon ausgenommen.
 if (!(ctx.isAdmin || ctx.isOffice) && resolved.allowsProject && effectiveProjectId) {
 const systemProject = await isSystemProject(supabase, effectiveProjectId);
 if (!systemProject) {
 const ok = await isEmployeeProjectMember(supabase, effectiveProjectId, args.employeeId);
 if (!ok) throw new Error("Target employee is not a member of this project.");
 }
 }
 const tenantId = await getProfileTenantId(supabase);
 let costCenterId = normalizeUuidInput(args.costCenterId);
 // Einträge ohne Projekt (z. B. Krank/Urlaub) brauchen eine Kostenstelle: Fallback auf "Allgemein".
 if (!effectiveProjectId && !costCenterId) {
 costCenterId = await resolveDefaultCostCenterId(supabase, tenantId);
 }
 const ccIssue = costCenterRequiredValidationIssue(effectiveProjectId, costCenterId);
 if (ccIssue) {
 return { ok: false, validation: ccIssue };
 }
 await assertCostCenterBelongsToTenant(supabase, tenantId, costCenterId);
 const plannedHours = parsePlannedHoursInput(args.plannedHours ?? null);
 const projectWorkLineId = await resolveBookableWorkLineId(
  supabase,
  effectiveProjectId,
  args.projectWorkLineId
 );
 const id = normalizeUuidInput(args.id);
 const fields: Record<string, JsonValue> = {
 start_date: args.startDate,
 end_date: args.endDate,
 type_id: resolved.tenantTypeId, // NOT NULL
 type_kind: "SYSTEM",
 system_type_id: resolved.systemTypeId,
 project_id: effectiveProjectId,
 project_work_line_id: projectWorkLineId,
 note: args.note ?? null,
 cost_center_id: costCenterId,
 planned_hours: plannedHours,
 };
 if (id) {
 const { data, error } = await supabase
 .from("planning_entries")
 .update(fields)
 .eq("id", id)
 .select("id")
 .single();
 if (error) throw error;
 revalidatePath("/dashboard/planning/calendar");
 return { ok: true, id: String(data.id) };
 }
 const { data, error } = await supabase
 .from("planning_entries")
 .insert({ ...fields, employee_id: args.employeeId })
 .select("id")
 .single();
 if (error) throw error;
 revalidatePath("/dashboard/planning/calendar");
 return { ok: true, id: String(data.id) };
}

export async function upsertPlanningEntrySystem(args: UpsertArgs): Promise<PlanningUpsertSystemResult> {
 const supabase = await createClient();
 return upsertPlanningEntrySystemImpl(supabase, args);
}

/** Verschieben/Größe ändern eines Blocks (Drag/Resize im Scheduler). Nur Datumsbereich, sonst unverändert. */
export async function updatePlanningEntryDates(args: {
 id: string;
 startDate: string;
 endDate: string;
}): Promise<PlanningUpsertSystemResult> {
 const supabase = await createClient();
 const ctx = await getCalendarPermissionContext(supabase);
 if (!ctx.employeeId) throw new Error("Not authenticated.");
 const id = normalizeUuidInput(args.id);
 if (!id) throw new Error("id is required.");
 if (!isIsoDate(args.startDate) || !isIsoDate(args.endDate) || args.endDate < args.startDate) {
 return { ok: false, validation: PLANNING_RANGE_INVALID_ISSUE };
 }
 const existing = await loadEntryForEdit(supabase, id);
 if (!canEditSystemServer({ ctx, allowsProject: existing.allows_project, projectId: existing.project_id, targetEmployeeId: existing.employee_id })) {
 throw new Error("Not allowed to edit this entry.");
 }
 const { data, error } = await supabase
 .from("planning_entries")
 .update({ start_date: args.startDate, end_date: args.endDate })
 .eq("id", id)
 .select("id")
 .single();
 if (error) throw error;
 revalidatePath("/dashboard/planning/calendar");
 return { ok: true, id: String(data.id) };
}

export async function deletePlanningEntry(args: { id: string }): Promise<void> {
 const supabase = await createClient();
 const ctx = await getCalendarPermissionContext(supabase);
 if (!ctx.employeeId) throw new Error("Not authenticated.");
 const id = normalizeUuidInput(args.id);
 if (!id) throw new Error("id is required.");
 const existing = await loadEntryForEdit(supabase, id);
 if (!canEditSystemServer({ ctx, allowsProject: existing.allows_project, projectId: existing.project_id, targetEmployeeId: existing.employee_id })) {
 throw new Error("Not allowed to delete this entry.");
 }
 const { error } = await supabase.from("planning_entries").delete().eq("id", id);
 if (error) throw error;
 revalidatePath("/dashboard/planning/calendar");
}

"use server";
import { createClient } from "@/lib/database/server";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";
import { revalidatePath } from "next/cache";
import { requirePermission, requireProjectsWrite } from "@/lib/permissions/requirePermission";
import { resolveProjectLegalEntityAssignment, validateTenantLegalEntityId } from "@/lib/company/legal-entity-assignment";
import { resolveEffectiveTenantId } from "@/lib/server/request-context";
import { ensureProjectTemplateFolders } from "@/lib/files/project-files-folder.server";
async function getTenantId(_supabase: Awaited<ReturnType<typeof createClient>>) {
 return resolveEffectiveTenantId();
}
export async function createProject(input: {
 name: string;
 code?: string | null;
 legal_entity_id?: string | null;
 customer_name?: string | null;
 finance_customer_id?: string | null;
 status?: string;
 description?: string | null;
 start_date?: string | null;
 end_date?: string | null;
 actual_start_date?: string | null;
 actual_end_date?: string | null;
 budget_hours?: number | null;
 is_billable?: boolean;
 link_offer_id?: string | null;
 link_order_id?: string | null;
}) {
 const supabase = await createClient();
 await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
 const tenantId = await getTenantId(supabase);
 if (!tenantId) throw new Error("TENANT_NOT_SET");
 const name = input.name?.trim();
 if (!name) throw new Error("NAME_REQUIRED");
 let code: string | null = input.code?.trim() || null;
 if (!code) {
 try {
 code = await tryNextCoreSequenceNumber(supabase, "project");
 } catch {
 code = null;
 }
 }
 const assignment = await resolveProjectLegalEntityAssignment({
  tenantId,
  explicitLegalEntityId: input.legal_entity_id ?? undefined,
 });
 const insertPayload: Record<string, unknown> = {
  tenant_id: tenantId,
  name,
  code,
  status: input.status ?? "ACTIVE",
  is_billable: input.is_billable ?? true,
  is_active: true,
 };
 if (input.customer_name?.trim()) {
  insertPayload.customer_name = input.customer_name.trim();
 }
 if (input.finance_customer_id) {
  insertPayload.finance_customer_id = input.finance_customer_id;
 }
 if (input.description !== undefined) {
  insertPayload.description = input.description?.trim() || null;
 }
 if (input.start_date !== undefined) insertPayload.start_date = input.start_date || null;
 if (input.end_date !== undefined) insertPayload.end_date = input.end_date || null;
 if (input.actual_start_date !== undefined) {
  insertPayload.actual_start_date = input.actual_start_date || null;
 }
 if (input.actual_end_date !== undefined) insertPayload.actual_end_date = input.actual_end_date || null;
 if (input.budget_hours !== undefined) insertPayload.budget_hours = input.budget_hours;
 if (assignment.legalEntityId) {
  insertPayload.legal_entity_id = assignment.legalEntityId;
 }
 const { data, error } = await supabase
 .from("projects")
 .insert(insertPayload)
 .select("id")
 .single();
 if (error) throw new Error(error.message);
 void ensureProjectTemplateFolders(name);
 if (input.link_offer_id || input.link_order_id) {
  const { error: linkErr } = await supabase.rpc("projects_set_finance_document_links", {
   p_project_id: data.id,
   p_offer_id: input.link_offer_id ?? null,
   p_order_id: input.link_order_id ?? null,
  });
  if (linkErr) throw new Error(linkErr.message);
 }
 revalidatePath("/dashboard/projects");
 revalidatePath("/dashboard/projects/list");
 revalidatePath("/dashboard/finance/finance-core-offers");
 revalidatePath("/dashboard/finance/finance-core-orders");
 return { id: data.id };
}
export async function updateProject(input: {
 id: string;
 name?: string;
 code?: string | null;
 is_active?: boolean;
 legal_entity_id?: string | null;
 status?: string;
 description?: string | null;
 start_date?: string | null;
 end_date?: string | null;
 actual_start_date?: string | null;
 actual_end_date?: string | null;
 budget_hours?: number | null;
 is_billable?: boolean;
 customer_name?: string | null;
 finance_customer_id?: string | null;
 link_offer_id?: string | null;
 link_order_id?: string | null;
}) {
 const supabase = await createClient();
 await requirePermission(supabase, "projects.manage", "/dashboard?error=forbidden");
 const tenantId = await getTenantId(supabase);
 if (!tenantId) throw new Error("TENANT_NOT_SET");
 const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
 if (input.name !== undefined) updates.name = input.name.trim();
 if (input.code !== undefined) updates.code = input.code?.trim() || null;
 if (input.is_active !== undefined) updates.is_active = input.is_active;
 if (input.status !== undefined) updates.status = input.status;
 if (input.description !== undefined) updates.description = input.description?.trim() || null;
 if (input.start_date !== undefined) updates.start_date = input.start_date || null;
 if (input.end_date !== undefined) updates.end_date = input.end_date || null;
 if (input.actual_start_date !== undefined) {
  updates.actual_start_date = input.actual_start_date || null;
 }
 if (input.actual_end_date !== undefined) updates.actual_end_date = input.actual_end_date || null;
 if (input.budget_hours !== undefined) updates.budget_hours = input.budget_hours;
 if (input.is_billable !== undefined) updates.is_billable = input.is_billable;
 if (input.customer_name !== undefined) updates.customer_name = input.customer_name?.trim() || null;
 if (input.finance_customer_id !== undefined) {
  updates.finance_customer_id = input.finance_customer_id || null;
 }
 if (input.legal_entity_id !== undefined) {
  if (input.legal_entity_id) {
   const validation = await validateTenantLegalEntityId(tenantId, input.legal_entity_id);
   if (!validation.valid) throw new Error(validation.error ?? "INVALID_LEGAL_ENTITY");
   updates.legal_entity_id = input.legal_entity_id;
  } else {
   updates.legal_entity_id = null;
  }
 }
 const { error } = await supabase.from("projects").update(updates).eq("id", input.id);
 if (error) throw new Error(error.message);
 if (input.link_offer_id !== undefined || input.link_order_id !== undefined) {
  const { error: linkErr } = await supabase.rpc("projects_set_finance_document_links", {
   p_project_id: input.id,
   p_offer_id: input.link_offer_id ?? null,
   p_order_id: input.link_order_id ?? null,
  });
  if (linkErr) throw new Error(linkErr.message);
 }
 revalidatePath("/dashboard/projects");
 revalidatePath("/dashboard/projects/list");
 revalidatePath(`/dashboard/projects/${input.id}`);
 revalidatePath("/dashboard/finance/finance-core-offers");
 revalidatePath("/dashboard/finance/finance-core-orders");
}
export async function archiveProject(projectId: string) {
 return updateProject({ id: projectId, is_active: false });
}
export async function unarchiveProject(projectId: string) {
 return updateProject({ id: projectId, is_active: true });
}
export async function archiveProjectForm(formData: FormData) {
 const id = formData.get("project_id")?.toString();
 if (!id) throw new Error("MISSING_PROJECT_ID");
 await archiveProject(id);
}
export async function unarchiveProjectForm(formData: FormData) {
 const id = formData.get("project_id")?.toString();
 if (!id) throw new Error("MISSING_PROJECT_ID");
 await unarchiveProject(id);
}
function revalidateProjectFavoriteSurfaces(projectId: string) {
 revalidatePath("/dashboard/projects");
 revalidatePath("/dashboard/projects/list");
 revalidatePath("/dashboard/projects/favorites");
 revalidatePath("/dashboard/projects/recent");
 revalidatePath(`/dashboard/projects/${projectId}`);
 // Sidebar-Favoriten kommen aus (main)/layout — Page-only revalidate reicht nicht.
 revalidatePath("/dashboard/projects", "layout");
}

export async function toggleFavorite(projectId: string) {
 const supabase = await createClient();
 await requireProjectsWrite(supabase, "/dashboard?error=forbidden");
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) throw new Error("UNAUTHENTICATED");
 const tenantId = await getTenantId(supabase);
 if (!tenantId) throw new Error("TENANT_NOT_SET");
 const { data: existing, error: selectError } = await supabase
 .from("project_favorites")
 .select("user_id")
 .eq("user_id", user.id)
 .eq("project_id", projectId)
 .eq("tenant_id", tenantId)
 .maybeSingle();
 if (selectError) throw new Error(selectError.message);
 if (existing) {
 const { error: deleteError } = await supabase
 .from("project_favorites")
 .delete()
 .eq("user_id", user.id)
 .eq("project_id", projectId)
 .eq("tenant_id", tenantId);
 if (deleteError) throw new Error(deleteError.message);
 } else {
 const { error: insertError } = await supabase.from("project_favorites").insert({
 user_id: user.id,
 project_id: projectId,
 tenant_id: tenantId,
 });
 if (insertError) throw new Error(insertError.message);
 }
 revalidateProjectFavoriteSurfaces(projectId);
}
export async function recordProjectOpened(projectId: string) {
 try {
 const supabase = await createClient();
 const { data: { user } } = await supabase.auth.getUser();
 if (!user) return;
 const tenantId = await getTenantId(supabase);
 if (!tenantId) return;
 const { data: existing } = await supabase
 .from("project_recent_views")
 .select("views_count")
 .eq("tenant_id", tenantId)
 .eq("user_id", user.id)
 .eq("project_id", projectId)
 .maybeSingle();
 const newViewsCount = (existing?.views_count ?? 0) + 1;
 await supabase.from("project_recent_views").upsert(
 {
 tenant_id: tenantId,
 user_id: user.id,
 project_id: projectId,
 last_viewed_at: new Date().toISOString(),
 views_count: newViewsCount,
 },
 { onConflict: "tenant_id,user_id,project_id" }
 );
 } catch {
 // Best-effort: ignore errors (forbidden, not found, etc.)
 }
}

"use server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { requireHrWrite } from "@/lib/permissions/requirePermission";
type UUID = string;
/**
 * WICHTIG: `profiles` ist per RLS auf den ganzen Mandanten sichtbar, nicht nur auf die eigene Zeile.
 * Ohne `.eq("id", user.id)` liefert die Abfrage bei mehreren Profilen pro Mandant N Zeilen,
 * `.maybeSingle()` schlaegt mit PGRST116 fehl und die Aktion bricht still ab.
 */
async function resolveTenantId(supabase: SupabaseClient): Promise<string | null> {
 const {
 data: { user },
 } = await supabase.auth.getUser();
 if (!user) return null;
 const { data: prof } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
 return (prof?.tenant_id as string | null) ?? null;
}
function asStr(v: FormDataEntryValue | null): string {
 if (typeof v === "string") return v;
 return "";
}
function asUuid(v: FormDataEntryValue | null): UUID {
 return asStr(v).trim();
}
function asDateOrNull(v: FormDataEntryValue | null): string | null {
 const s = asStr(v).trim();
 return s ? s : null;
}
function asBool(v: FormDataEntryValue | null): boolean {
 const s = asStr(v).trim();
 return s === "1" || s === "true" || s === "on";
}
export async function upsertEmployeeProfileFromForm(formData: FormData): Promise<void> {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 const employeeId = asUuid(formData.get("employee_id"));
 if (!employeeId) return;
 const tenantId = await resolveTenantId(supabase);
 if (!tenantId) return;
 const payload = {
 employee_id: employeeId,
 tenant_id: tenantId,
 private_email: asStr(formData.get("private_email")) || null,
 mobile_phone: asStr(formData.get("mobile_phone")) || null,
 address_line1: asStr(formData.get("address_line1")) || null,
 address_line2: asStr(formData.get("address_line2")) || null,
 postal_code: asStr(formData.get("postal_code")) || null,
 city: asStr(formData.get("city")) || null,
 country_code: asStr(formData.get("country_code")) || null,
 preferred_language: asStr(formData.get("preferred_language")) || null,
 };
 await supabase.from("employee_profiles").upsert(payload, { onConflict: "employee_id" });
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
}
export async function createEmploymentFromForm(formData: FormData): Promise<void> {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 const employeeId = asUuid(formData.get("employee_id"));
 if (!employeeId) return;
 const tenantId = await resolveTenantId(supabase);
 if (!tenantId) return;
 const validFrom = asStr(formData.get("valid_from")).trim();
 if (!validFrom) return;
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 valid_from: validFrom,
 valid_to: asDateOrNull(formData.get("valid_to")),
 employment_kind: asStr(formData.get("employment_kind")).trim() || "FULL_TIME",
 weekly_hours: asStr(formData.get("weekly_hours")).trim() || null,
 department_id: asStr(formData.get("department_id")).trim() || null,
 location_id: asStr(formData.get("location_id")).trim() || null,
 job_title: asStr(formData.get("job_title")).trim() || null,
 note: asStr(formData.get("note")).trim() || null,
 };
 await supabase.from("employee_employments").insert(payload);
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
}
export async function createDocumentFromForm(formData: FormData): Promise<void> {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 const employeeId = asUuid(formData.get("employee_id"));
 if (!employeeId) return;
 const tenantId = await resolveTenantId(supabase);
 if (!tenantId) return;
 const title = asStr(formData.get("title")).trim();
 const category = asStr(formData.get("category")).trim();
 if (!title || !category) return;
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 category,
 title,
 issuer: asStr(formData.get("issuer")).trim() || null,
 issued_at: asDateOrNull(formData.get("issued_at")),
 expires_at: asDateOrNull(formData.get("expires_at")),
 storage_path: asStr(formData.get("storage_path")).trim() || null,
 is_private: asBool(formData.get("is_private")),
 note: asStr(formData.get("note")).trim() || null,
 };
 await supabase.from("employee_documents").insert(payload);
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
}

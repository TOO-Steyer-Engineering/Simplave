"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { requireHrWrite } from "@/lib/permissions/requirePermission";
function s(v: FormDataEntryValue | null): string {
 return typeof v === "string" ? v.trim() : "";
}
function sOrNull(v: FormDataEntryValue | null): string | null {
 const x = s(v);
 return x ? x : null;
}
function numOrNull(v: FormDataEntryValue | null): number | null {
 const x = s(v);
 if (!x) return null;
 const n = parseFloat(x.replace(",", "."));
 return Number.isFinite(n) ? n : null;
}
function b(v: FormDataEntryValue | null): boolean {
 const x = s(v).toLowerCase();
 return x === "1" || x === "true" || x === "on" || x === "yes";
}
async function getTenantIdForEmployee(supabase: Awaited<ReturnType<typeof createClient>>, employeeId: string): Promise<string | null> {
 const { data } = await supabase.from("employees").select("tenant_id").eq("id", employeeId).maybeSingle();
 return data?.tenant_id ?? null;
}
export async function updateEmployeeCore(employeeId: string, formData: FormData) {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 // Determine which tab called this (core vs org)
 const sourceTab = s(formData.get("_tab")) || "core";
 const payload = {
 employee_number: sOrNull(formData.get("employee_number")),
 code: sOrNull(formData.get("code")),
 first_name: s(formData.get("first_name")),
 last_name: s(formData.get("last_name")),
 email: sOrNull(formData.get("email")),
 work_email: sOrNull(formData.get("work_email")),
 phone: sOrNull(formData.get("phone")),
 job_title: sOrNull(formData.get("job_title")),
 department_id: sOrNull(formData.get("department_id")),
 location_id: sOrNull(formData.get("location_id")),
 manager_employee_id: sOrNull(formData.get("manager_employee_id")),
 status: s(formData.get("status")) || "ACTIVE",
 is_active: b(formData.get("is_active")),
 };
 if (!payload.first_name || !payload.last_name) {
 redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=${sourceTab}&error=missing_name`);
 }
 const { error } = await supabase.from("employees").update(payload).eq("id", employeeId);
 if (error) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=${sourceTab}&error=${encodeURIComponent(error.message)}`);
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
 redirect(`/dashboard/hr/employees/${employeeId}?tab=${sourceTab}&ok=saved`);
}
export async function upsertEmployeeProfile(employeeId: string, formData: FormData) {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=profile&error=tenant_not_found`);
 }
 const payload = {
 employee_id: employeeId,
 tenant_id: tenantId,
 private_email: sOrNull(formData.get("private_email")),
 mobile_phone: sOrNull(formData.get("mobile_phone")),
 address_line1: sOrNull(formData.get("address_line1")),
 address_line2: sOrNull(formData.get("address_line2")),
 postal_code: sOrNull(formData.get("postal_code")),
 city: sOrNull(formData.get("city")),
 country_code: sOrNull(formData.get("country_code")),
 preferred_language: sOrNull(formData.get("preferred_language")),
 };
 const { error } = await supabase.from("employee_profiles").upsert(payload, { onConflict: "employee_id" });
 if (error) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=profile&error=${encodeURIComponent(error.message)}`);
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
 redirect(`/dashboard/hr/employees/${employeeId}?tab=profile&ok=saved`);
}
export async function addEmployment(employeeId: string, formData: FormData) {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=employment&error=tenant_not_found`);
 }
 const validFrom = s(formData.get("valid_from"));
 if (!validFrom) {
 redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=employment&error=missing_valid_from`);
 }
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 valid_from: validFrom,
 valid_to: sOrNull(formData.get("valid_to")),
 employment_kind: s(formData.get("employment_kind")) || "EMPLOYEE",
 weekly_hours: numOrNull(formData.get("weekly_hours")),
 department_id: sOrNull(formData.get("department_id")) || null,
 location_id: sOrNull(formData.get("location_id")) || null,
 job_title: sOrNull(formData.get("job_title")),
 note: sOrNull(formData.get("note")),
 };
 const { error } = await supabase.from("employee_employments").insert(payload);
 if (error) {
 console.error("addEmployment insert error:", error);
 redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=employment&error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
 redirect(`/dashboard/hr/employees/${employeeId}?tab=employment&ok=saved`);
}
export async function addDocument(employeeId: string, formData: FormData) {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=documents&error=tenant_not_found`);
 }
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 category: s(formData.get("category")) || "GENERAL",
 title: s(formData.get("title")),
 issuer: sOrNull(formData.get("issuer")),
 issued_at: sOrNull(formData.get("issued_at")),
 expires_at: sOrNull(formData.get("expires_at")),
 storage_path: sOrNull(formData.get("storage_path")),
 is_private: b(formData.get("is_private")),
 note: sOrNull(formData.get("note")),
 };
 if (!payload.title) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=documents&error=missing_doc_title`);
 const { error } = await supabase.from("employee_documents").insert(payload);
 if (error) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=documents&error=${encodeURIComponent(error.message)}`);
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
 redirect(`/dashboard/hr/employees/${employeeId}?tab=documents&ok=saved`);
}
export async function upsertCustomFields(employeeId: string, formData: FormData) {
 const supabase = await createClient();
 await requireHrWrite(supabase, "/dashboard?error=forbidden");
 // Load active custom fields for entity employees (RLS will tenant-scope)
 const { data: fields, error: fErr } = await supabase
 .from("custom_fields")
 .select("id, field_key, field_type, is_required")
 .eq("entity_key", "employees")
 .eq("is_active", true);
 if (fErr) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=custom&error=${encodeURIComponent(fErr.message)}`);
 const fieldRows = (fields ?? []) as Array<{ id: string; field_key: string; field_type: string; is_required: boolean }>;
 const fieldIds = fieldRows.map((f) => f.id);
 // Preload existing values to avoid N+1
 const existingByFieldId: Record<string, string> = {};
 if (fieldIds.length > 0) {
 const { data: existing, error: exErr } = await supabase
 .from("custom_field_values")
 .select("id, custom_field_id")
 .eq("record_id", employeeId)
 .in("custom_field_id", fieldIds);
 if (exErr) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=custom&error=${encodeURIComponent(exErr.message)}`);
 for (const row of (existing ?? []) as Array<{ id: string; custom_field_id: string }>) {
 existingByFieldId[row.custom_field_id] = row.id;
 }
 }
 for (const f of fieldRows) {
 const t = (f.field_type || "").toLowerCase();
 const isNumber = t === "number";
 const isBool = t === "bool" || t === "boolean";
 const isDate = t === "date";
 const isJson = t === "json" || t === "jsonb";
 const isMulti = t === "multiselect";
 const isSelect = t === "select";
 const isText = t === "text" || (!isNumber && !isBool && !isDate && !isJson && !isMulti && !isSelect);
 const name = `cf__${f.field_key}`;
 const raw = formData.get(name);
 const value_text = isText || isSelect ? sOrNull(raw) : null;
 const value_number = isNumber ? sOrNull(raw) : null;
 const value_date = isDate ? sOrNull(raw) : null;
 // Checkbox: only present when checked
 const value_bool = isBool ? formData.has(name) : null;
 let value_json: unknown = null;
 if (isMulti) {
 const v = sOrNull(raw);
 value_json = v ? v.split(",").map((x) => x.trim()).filter(Boolean) : null;
 } else if (isJson) {
 const v = sOrNull(raw);
 if (v) {
 try {
 value_json = JSON.parse(v);
 } catch {
 redirect(
 `/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=custom&error=${encodeURIComponent(
 `Invalid JSON for custom field ${f.field_key}`
 )}`
 );
 }
 }
 }
 // required check (basic)
 if (f.is_required) {
 const hasAny =
 (value_text && value_text.length > 0) ||
 (value_number && value_number.length > 0) ||
 (value_date && value_date.length > 0) ||
 value_bool === true ||
 (value_json !== null && value_json !== undefined);
 if (!hasAny) {
 redirect(
 `/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=custom&error=${encodeURIComponent(
 `Missing required custom field ${f.field_key}`
 )}`
 );
 }
 }
 const existingId = existingByFieldId[f.id];
 if (existingId) {
 const { error: upErr } = await supabase
 .from("custom_field_values")
 .update({ value_text, value_number, value_bool, value_date, value_json })
 .eq("id", existingId);
 if (upErr) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=custom&error=${encodeURIComponent(upErr.message)}`);
 } else {
 const { error: insErr } = await supabase.from("custom_field_values").insert({
 custom_field_id: f.id,
 record_id: employeeId,
 value_text,
 value_number,
 value_bool,
 value_date,
 value_json,
 });
 if (insErr) redirect(`/dashboard/hr/employees/${encodeURIComponent(employeeId)}?tab=custom&error=${encodeURIComponent(insErr.message)}`);
 }
 }
 revalidatePath(`/dashboard/hr/employees/${employeeId}`);
 redirect(`/dashboard/hr/employees/${employeeId}?tab=custom&ok=saved`);
}

"use server";
import { employeeDetailHref } from "@/lib/hr/employee-detail-href";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { isUniqueConstraintError } from "@/lib/database/unique-violation";
import {
  employeeDocumentStoragePath,
  isEmployeeDocumentCategory,
} from "@/lib/hr/employee-document-storage";
import { ensureEmployeeCompanyFolder } from "@/lib/hr/employee-files-folder.server";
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
 const { data } = await supabase.from("hr_core_employees").select("tenant_id").eq("id", employeeId).maybeSingle();
 return data?.tenant_id ?? null;
}

async function loadEmployeeFolderIdentity(
 supabase: Awaited<ReturnType<typeof createClient>>,
 employeeId: string,
) {
 const { data } = await supabase
 .from("hr_core_employees")
 .select("id, employee_number, first_name, last_name")
 .eq("id", employeeId)
 .maybeSingle();
 return data;
}
async function syncJobTitleToEmployee(supabase: Awaited<ReturnType<typeof createClient>>, employeeId: string): Promise<void> {
 // Get all employments for this employee, sorted by valid_from desc
 const { data: employments } = await supabase
 .from("hr_core_employee_employments")
 .select("job_title, valid_from, valid_to")
 .eq("employee_id", employeeId)
 .order("valid_from", { ascending: false });
 if (!employments || employments.length === 0) return;
 // Find the currently valid employment (or most recent)
 const today = new Date().toISOString().slice(0, 10);
 const current = employments.find((e) => {
 const from = e.valid_from ?? "";
 const to = e.valid_to ?? "9999-12-31";
 return from <= today && today <= to;
 }) ?? employments[0];
 // Update the employees.job_title with the current employment's job_title
 if (current?.job_title !== undefined) {
 await supabase.from("hr_core_employees").update({ job_title: current.job_title }).eq("id", employeeId);
 }
}
export async function updateEmployeeCore(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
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
 birth_date: sOrNull(formData.get("birth_date")),
 nationality: sOrNull(formData.get("nationality")),
 department_id: sOrNull(formData.get("department_id")),
 location_id: sOrNull(formData.get("location_id")),
 cost_center_id: sOrNull(formData.get("cost_center_id")),
 manager_employee_id: sOrNull(formData.get("manager_employee_id")),
 status: s(formData.get("status")) || "ACTIVE",
 is_active: b(formData.get("is_active")),
 };
 if (!payload.first_name || !payload.last_name) {
 redirect(employeeDetailHref(employeeId, sourceTab, { error: "missing_name" }));
 }
 const { error } = await supabase.from("hr_core_employees").update(payload).eq("id", employeeId);
 if (error) {
 redirect(employeeDetailHref(employeeId, sourceTab, { error: isUniqueConstraintError(error) ? "duplicate_employee_number" : error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, sourceTab, { ok: "saved" }));
}
export async function upsertEmployeeProfile(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(employeeDetailHref(employeeId, "profile", { error: "tenant_not_found" }));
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
  emergency_contact_name: sOrNull(formData.get("emergency_contact_name")),
  emergency_contact_relationship: sOrNull(formData.get("emergency_contact_relationship")),
  emergency_contact_phone: sOrNull(formData.get("emergency_contact_phone")),
 };
 const { error } = await supabase.from("hr_core_employee_profiles").upsert(payload, { onConflict: "employee_id" });
 if (error) redirect(employeeDetailHref(employeeId, "profile", { error: error.message }));
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "profile", { ok: "saved" }));
}
export async function addEmployment(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(employeeDetailHref(employeeId, "employment", { error: "tenant_not_found" }));
 }
 const validFrom = s(formData.get("valid_from"));
 if (!validFrom) {
 redirect(employeeDetailHref(employeeId, "employment", { error: "missing_valid_from" }));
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
 const { error } = await supabase.from("hr_core_employee_employments").insert(payload);
 if (error) {
 console.error("addEmployment insert error:", error);
 redirect(employeeDetailHref(employeeId, "employment", { error: error.message }));
 }
 // Sync job_title to employees table if this is the current employment
 await syncJobTitleToEmployee(supabase, employeeId);
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "employment", { ok: "saved" }));
}
export async function updateEmployment(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const employmentId = s(formData.get("_employment_id"));
 if (!employeeId || !employmentId) {
 throw new Error("Missing employee ID or employment ID");
 }
 const supabase = await createClient();
 const validFrom = s(formData.get("valid_from"));
 if (!validFrom) {
 redirect(employeeDetailHref(employeeId, "employment", { error: "missing_valid_from" }));
 }
 const payload = {
 valid_from: validFrom,
 valid_to: sOrNull(formData.get("valid_to")),
 employment_kind: s(formData.get("employment_kind")) || "EMPLOYEE",
 weekly_hours: numOrNull(formData.get("weekly_hours")),
 department_id: sOrNull(formData.get("department_id")) || null,
 location_id: sOrNull(formData.get("location_id")) || null,
 job_title: sOrNull(formData.get("job_title")),
 note: sOrNull(formData.get("note")),
 };
 const { error } = await supabase.from("hr_core_employee_employments").update(payload).eq("id", employmentId);
 if (error) {
 console.error("updateEmployment error:", error);
 redirect(employeeDetailHref(employeeId, "employment", { error: error.message }));
 }
 // Sync job_title to employees table if this is the current employment
 await syncJobTitleToEmployee(supabase, employeeId);
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "employment", { ok: "saved" }));
}
export async function addDocument(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(employeeDetailHref(employeeId, "documents", { error: "tenant_not_found" }));
 }
 const employee = await loadEmployeeFolderIdentity(supabase, employeeId);
 if (!employee) {
 redirect(employeeDetailHref(employeeId, "documents", { error: "employee_not_found" }));
 }
 const categoryRaw = s(formData.get("category")) || "GENERAL";
 const category = isEmployeeDocumentCategory(categoryRaw) ? categoryRaw : "GENERAL";
 const storagePath = employeeDocumentStoragePath(employee);
 await ensureEmployeeCompanyFolder(employee);
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 category,
 title: s(formData.get("title")),
 issuer: sOrNull(formData.get("issuer")),
 issued_at: sOrNull(formData.get("issued_at")),
 expires_at: sOrNull(formData.get("expires_at")),
 storage_path: storagePath,
 is_private: b(formData.get("is_private")),
 note: sOrNull(formData.get("note")),
 };
 if (!payload.title) redirect(employeeDetailHref(employeeId, "documents", { error: "missing_doc_title" }));
 const { error } = await supabase.from("hr_core_employee_documents").insert(payload);
 if (error) redirect(employeeDetailHref(employeeId, "documents", { error: error.message }));
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "documents", { ok: "saved" }));
}
export async function updateDocument(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const documentId = s(formData.get("_document_id"));
 if (!employeeId || !documentId) {
 throw new Error("Missing employee ID or document ID");
 }
 const supabase = await createClient();
 const employee = await loadEmployeeFolderIdentity(supabase, employeeId);
 if (!employee) {
 redirect(employeeDetailHref(employeeId, "documents", { error: "employee_not_found" }));
 }
 const categoryRaw = s(formData.get("category")) || "GENERAL";
 const category = isEmployeeDocumentCategory(categoryRaw) ? categoryRaw : "GENERAL";
 const storagePath = employeeDocumentStoragePath(employee);
 await ensureEmployeeCompanyFolder(employee);
 const payload = {
 category,
 title: s(formData.get("title")),
 issuer: sOrNull(formData.get("issuer")),
 issued_at: sOrNull(formData.get("issued_at")),
 expires_at: sOrNull(formData.get("expires_at")),
 storage_path: storagePath,
 is_private: b(formData.get("is_private")),
 note: sOrNull(formData.get("note")),
 };
 if (!payload.title) {
 redirect(employeeDetailHref(employeeId, "documents", { error: "missing_doc_title" }));
 }
 const { error } = await supabase.from("hr_core_employee_documents").update(payload).eq("id", documentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "documents", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "documents", { ok: "saved" }));
}
export async function deleteDocument(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const documentId = s(formData.get("_document_id"));
 if (!employeeId || !documentId) {
 throw new Error("Missing employee ID or document ID");
 }
 const supabase = await createClient();
 const { error } = await supabase.from("hr_core_employee_documents").delete().eq("id", documentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "documents", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "documents", { ok: "deleted" }));
}
export async function deleteEmployment(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const employmentId = s(formData.get("_employment_id"));
 if (!employeeId || !employmentId) {
 throw new Error("Missing employee ID or employment ID");
 }
 const supabase = await createClient();
 const { error } = await supabase.from("hr_core_employee_employments").delete().eq("id", employmentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "employment", { error: error.message }));
 }
 // Sync job_title after deletion (in case the deleted entry was the current one)
 await syncJobTitleToEmployee(supabase, employeeId);
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "employment", { ok: "deleted" }));
}
export async function upsertCustomFields(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
 // Load active custom fields for entity employees (RLS will tenant-scope)
 const { data: fields, error: fErr } = await supabase
 .from("custom_fields")
 .select("id, field_key, field_type, is_required")
 .eq("entity_key", "hr_core_employees")
 .eq("is_active", true);
 if (fErr) redirect(employeeDetailHref(employeeId, "custom", { error: fErr.message }));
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
 if (exErr) redirect(employeeDetailHref(employeeId, "custom", { error: exErr.message }));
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
 employeeDetailHref(employeeId, "custom", {
 error: `Invalid JSON for custom field ${f.field_key}`,
 }),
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
 employeeDetailHref(employeeId, "custom", {
 error: `Missing required custom field ${f.field_key}`,
 }),
 );
 }
 }
 const existingId = existingByFieldId[f.id];
 if (existingId) {
 const { error: upErr } = await supabase
 .from("custom_field_values")
 .update({ value_text, value_number, value_bool, value_date, value_json })
 .eq("id", existingId);
 if (upErr) redirect(employeeDetailHref(employeeId, "custom", { error: upErr.message }));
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
 if (insErr) redirect(employeeDetailHref(employeeId, "custom", { error: insErr.message }));
 }
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "custom", { ok: "saved" }));
}
// =====================================================
// Pay Grade Assignment Actions
// =====================================================
export async function addPayAssignment(formData: FormData) {
 const employeeId = s(formData.get("employee_id"));
 const pay_grade_definition_id = s(formData.get("pay_grade_definition_id"));
 const experience_level = parseInt(s(formData.get("experience_level"))) || 1;
 const valid_from = s(formData.get("valid_from"));
 const valid_to = sOrNull(formData.get("valid_to"));
 const notes = sOrNull(formData.get("notes"));
 if (!employeeId || !pay_grade_definition_id || !valid_from) {
 redirect(employeeDetailHref(employeeId, "pay", { error: "Pflichtfelder+fehlen" }));
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) redirect(employeeDetailHref(employeeId, "pay", { error: "employee_not_found" }));
 // End any existing assignment that overlaps
 await supabase
 .from("hr_plus_employee_pay_assignments")
 .update({ valid_to: valid_from })
 .eq("employee_id", employeeId)
 .is("valid_to", null);
 const { data: { user } } = await supabase.auth.getUser();
 const { error } = await supabase.from("hr_plus_employee_pay_assignments").insert({
 tenant_id: tenantId,
 employee_id: employeeId,
 pay_grade_definition_id,
 experience_level,
 valid_from,
 valid_to,
 notes,
 created_by: user?.id,
 });
 if (error) {
 redirect(employeeDetailHref(employeeId, "pay", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "pay", { ok: "assignment_added" }));
}
export async function updatePayAssignment(formData: FormData) {
 const employeeId = s(formData.get("employee_id"));
 const assignmentId = s(formData.get("assignment_id"));
 const experience_level = parseInt(s(formData.get("experience_level"))) || 1;
 const valid_to = sOrNull(formData.get("valid_to"));
 const notes = sOrNull(formData.get("notes"));
 if (!employeeId || !assignmentId) {
 redirect(employeeDetailHref(employeeId, "pay", { error: "ID+fehlt" }));
 }
 const supabase = await createClient();
 const { error } = await supabase
 .from("hr_plus_employee_pay_assignments")
 .update({ experience_level, valid_to, notes })
 .eq("id", assignmentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "pay", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "pay", { ok: "assignment_updated" }));
}
export async function deletePayAssignment(formData: FormData) {
 const employeeId = s(formData.get("employee_id"));
 const assignmentId = s(formData.get("assignment_id"));
 if (!employeeId || !assignmentId) {
 redirect(employeeDetailHref(employeeId, "pay", { error: "ID+fehlt" }));
 }
 const supabase = await createClient();
 const { error } = await supabase.from("hr_plus_employee_pay_assignments").delete().eq("id", assignmentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "pay", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "pay", { ok: "assignment_deleted" }));
}
// =====================================================
// Employment with Contract Type Actions (Extended)
// =====================================================
export async function addEmploymentWithContractType(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(employeeDetailHref(employeeId, "employment", { error: "tenant_not_found" }));
 }
 const validFrom = s(formData.get("valid_from"));
 if (!validFrom) {
 redirect(employeeDetailHref(employeeId, "employment", { error: "missing_valid_from" }));
 }
 const contractTypeId = sOrNull(formData.get("contract_type_id"));
 const employmentKind = s(formData.get("employment_kind")) || "FULL_TIME";
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 valid_from: validFrom,
 valid_to: sOrNull(formData.get("valid_to")),
 employment_kind: employmentKind,
 weekly_hours: numOrNull(formData.get("weekly_hours")),
 department_id: sOrNull(formData.get("department_id")) || null,
 location_id: sOrNull(formData.get("location_id")) || null,
 job_title: sOrNull(formData.get("job_title")),
 note: sOrNull(formData.get("note")),
 // Contract Type fields
 contract_type_id: contractTypeId,
 pay_type: sOrNull(formData.get("pay_type")),
 hourly_rate: numOrNull(formData.get("hourly_rate")),
 monthly_salary: numOrNull(formData.get("monthly_salary")),
 is_limited_term: b(formData.get("is_limited_term")),
 contract_end_date: sOrNull(formData.get("contract_end_date")),
 contract_end_reason: sOrNull(formData.get("contract_end_reason")),
 // Legal Entity
 legal_entity_id: sOrNull(formData.get("legal_entity_id")),
 };
 const { data: employment, error } = await supabase.from("hr_core_employee_employments").insert(payload).select().single();
 if (error) {
 console.error("addEmploymentWithContractType insert error:", error);
 redirect(employeeDetailHref(employeeId, "employment", { error: error.message }));
 }
 // Handle type-specific data based on employment_kind
 const employmentId = employment?.id;
 if (employmentId) {
 // Apprentice data
 if (employmentKind === "APPRENTICE") {
 const apprenticePayload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 occupation_name: s(formData.get("occupation_name")) || "Nicht angegeben",
 occupation_code: sOrNull(formData.get("occupation_code")),
 training_company_chamber: sOrNull(formData.get("training_company_chamber")),
 training_start_date: validFrom,
 training_end_date: sOrNull(formData.get("training_end_date")),
 current_training_year: parseInt(s(formData.get("current_training_year"))) || 1,
 vocational_school_name: sOrNull(formData.get("vocational_school_name")),
 vocational_school_address: sOrNull(formData.get("vocational_school_address")),
 school_days_per_week: parseInt(s(formData.get("school_days_per_week"))) || null,
 school_schedule: sOrNull(formData.get("school_schedule")),
 };
 await supabase.from("hr_plus_apprentice_data").insert(apprenticePayload);
 }
 // Internship data
 if (employmentKind === "INTERNSHIP") {
 const internshipPayload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 internship_type: s(formData.get("internship_type")) || "VOLUNTARY",
 institution_name: sOrNull(formData.get("institution_name")),
 institution_type: sOrNull(formData.get("institution_type")),
 study_program: sOrNull(formData.get("study_program")),
 semester: parseInt(s(formData.get("semester"))) || null,
 start_date: validFrom,
 end_date: s(formData.get("valid_to")) || validFrom,
 supervisor_id: sOrNull(formData.get("supervisor_id")),
 supervisor_name: sOrNull(formData.get("supervisor_name")),
 is_paid: b(formData.get("is_paid")),
 monthly_compensation: numOrNull(formData.get("monthly_compensation")),
 };
 await supabase.from("hr_plus_internship_data").insert(internshipPayload);
 }
 // Work student data
 if (employmentKind === "WORK_STUDENT") {
 const workStudentPayload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 university_name: s(formData.get("university_name")) || "Nicht angegeben",
 study_program: s(formData.get("study_program")) || "Nicht angegeben",
 current_semester: parseInt(s(formData.get("current_semester"))) || null,
 expected_graduation: sOrNull(formData.get("expected_graduation")),
 enrollment_valid_until: sOrNull(formData.get("enrollment_valid_until")),
 max_hours_lecture_period: numOrNull(formData.get("max_hours_lecture_period")) || 20,
 max_hours_semester_break: numOrNull(formData.get("max_hours_semester_break")) || 40,
 };
 await supabase.from("hr_plus_work_student_data").insert(workStudentPayload);
 }
 // Temp worker data
 if (employmentKind === "TEMP_WORKER") {
 const tempWorkerPayload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 staffing_agency_name: s(formData.get("staffing_agency_name")) || "Nicht angegeben",
 staffing_agency_contact: sOrNull(formData.get("staffing_agency_contact")),
 staffing_agency_contract_number: sOrNull(formData.get("staffing_agency_contract_number")),
 assignment_contract_start: validFrom,
 assignment_contract_end: sOrNull(formData.get("assignment_contract_end")),
 max_assignment_months: parseInt(s(formData.get("max_assignment_months"))) || 18,
 equal_pay_date: sOrNull(formData.get("equal_pay_date")),
 industry_surcharge_percent: numOrNull(formData.get("industry_surcharge_percent")),
 };
 await supabase.from("hr_plus_temp_worker_data").insert(tempWorkerPayload);
 }
 }
 // Sync job_title to employees table
 await syncJobTitleToEmployee(supabase, employeeId);
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "employment", { ok: "saved" }));
}
export async function updateEmploymentWithContractType(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const employmentId = s(formData.get("_employment_id"));
 if (!employeeId || !employmentId) {
 throw new Error("Missing employee ID or employment ID");
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 const validFrom = s(formData.get("valid_from"));
 if (!validFrom) {
 redirect(employeeDetailHref(employeeId, "employment", { error: "missing_valid_from" }));
 }
 const employmentKind = s(formData.get("employment_kind")) || "FULL_TIME";
 const payload = {
 valid_from: validFrom,
 valid_to: sOrNull(formData.get("valid_to")),
 employment_kind: employmentKind,
 weekly_hours: numOrNull(formData.get("weekly_hours")),
 department_id: sOrNull(formData.get("department_id")) || null,
 location_id: sOrNull(formData.get("location_id")) || null,
 job_title: sOrNull(formData.get("job_title")),
 note: sOrNull(formData.get("note")),
 // Contract Type fields
 contract_type_id: sOrNull(formData.get("contract_type_id")),
 pay_type: sOrNull(formData.get("pay_type")),
 hourly_rate: numOrNull(formData.get("hourly_rate")),
 monthly_salary: numOrNull(formData.get("monthly_salary")),
 is_limited_term: b(formData.get("is_limited_term")),
 contract_end_date: sOrNull(formData.get("contract_end_date")),
 contract_end_reason: sOrNull(formData.get("contract_end_reason")),
 // Legal Entity
 legal_entity_id: sOrNull(formData.get("legal_entity_id")),
 };
 const { error } = await supabase.from("hr_core_employee_employments").update(payload).eq("id", employmentId);
 if (error) {
 console.error("updateEmploymentWithContractType error:", error);
 redirect(employeeDetailHref(employeeId, "employment", { error: error.message }));
 }
 // Update type-specific data
 if (tenantId) {
 // Apprentice
 if (employmentKind === "APPRENTICE") {
 const apprenticePayload = {
 occupation_name: s(formData.get("occupation_name")) || "Nicht angegeben",
 occupation_code: sOrNull(formData.get("occupation_code")),
 training_company_chamber: sOrNull(formData.get("training_company_chamber")),
 training_end_date: sOrNull(formData.get("training_end_date")),
 current_training_year: parseInt(s(formData.get("current_training_year"))) || 1,
 vocational_school_name: sOrNull(formData.get("vocational_school_name")),
 vocational_school_address: sOrNull(formData.get("vocational_school_address")),
 school_days_per_week: parseInt(s(formData.get("school_days_per_week"))) || null,
 school_schedule: sOrNull(formData.get("school_schedule")),
 intermediate_exam_date: sOrNull(formData.get("intermediate_exam_date")),
 intermediate_exam_passed: b(formData.get("intermediate_exam_passed")),
 final_exam_date: sOrNull(formData.get("final_exam_date")),
 final_exam_passed: b(formData.get("final_exam_passed")),
 final_grade: sOrNull(formData.get("final_grade")),
 };
 await supabase.from("hr_plus_apprentice_data").upsert({
 ...apprenticePayload,
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 training_start_date: validFrom,
 }, { onConflict: "employee_id,employment_id" });
 }
 // Internship
 if (employmentKind === "INTERNSHIP") {
 const internshipPayload = {
 internship_type: s(formData.get("internship_type")) || "VOLUNTARY",
 institution_name: sOrNull(formData.get("institution_name")),
 institution_type: sOrNull(formData.get("institution_type")),
 study_program: sOrNull(formData.get("study_program")),
 semester: parseInt(s(formData.get("semester"))) || null,
 start_date: validFrom,
 end_date: s(formData.get("valid_to")) || validFrom,
 supervisor_id: sOrNull(formData.get("supervisor_id")),
 supervisor_name: sOrNull(formData.get("supervisor_name")),
 is_paid: b(formData.get("is_paid")),
 monthly_compensation: numOrNull(formData.get("monthly_compensation")),
 certificate_issued: b(formData.get("certificate_issued")),
 certificate_issued_date: sOrNull(formData.get("certificate_issued_date")),
 };
 await supabase.from("hr_plus_internship_data").upsert({
 ...internshipPayload,
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 }, { onConflict: "employee_id,employment_id" });
 }
 // Work Student
 if (employmentKind === "WORK_STUDENT") {
 const workStudentPayload = {
 university_name: s(formData.get("university_name")) || "Nicht angegeben",
 study_program: s(formData.get("study_program")) || "Nicht angegeben",
 current_semester: parseInt(s(formData.get("current_semester"))) || null,
 expected_graduation: sOrNull(formData.get("expected_graduation")),
 enrollment_valid_until: sOrNull(formData.get("enrollment_valid_until")),
 max_hours_lecture_period: numOrNull(formData.get("max_hours_lecture_period")) || 20,
 max_hours_semester_break: numOrNull(formData.get("max_hours_semester_break")) || 40,
 current_period_type: s(formData.get("current_period_type")) || "LECTURE",
 };
 await supabase.from("hr_plus_work_student_data").upsert({
 ...workStudentPayload,
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 }, { onConflict: "employee_id,employment_id" });
 }
 // Temp Worker
 if (employmentKind === "TEMP_WORKER") {
 const tempWorkerPayload = {
 staffing_agency_name: s(formData.get("staffing_agency_name")) || "Nicht angegeben",
 staffing_agency_contact: sOrNull(formData.get("staffing_agency_contact")),
 staffing_agency_contract_number: sOrNull(formData.get("staffing_agency_contract_number")),
 assignment_contract_start: validFrom,
 assignment_contract_end: sOrNull(formData.get("assignment_contract_end")),
 max_assignment_months: parseInt(s(formData.get("max_assignment_months"))) || 18,
 equal_pay_date: sOrNull(formData.get("equal_pay_date")),
 equal_pay_active: b(formData.get("equal_pay_active")),
 industry_surcharge_percent: numOrNull(formData.get("industry_surcharge_percent")),
 };
 await supabase.from("hr_plus_temp_worker_data").upsert({
 ...tempWorkerPayload,
 tenant_id: tenantId,
 employee_id: employeeId,
 employment_id: employmentId,
 }, { onConflict: "employee_id,employment_id" });
 }
 }
 await syncJobTitleToEmployee(supabase, employeeId);
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "employment", { ok: "saved" }));
}
// =====================================================
// Assignment Actions (HR+)
// =====================================================
export async function addAssignment(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 throw new Error("Missing employee ID");
 }
 const supabase = await createClient();
 const tenantId = await getTenantIdForEmployee(supabase, employeeId);
 if (!tenantId) {
 redirect(employeeDetailHref(employeeId, "assignments", { error: "tenant_not_found" }));
 }
 const validFrom = s(formData.get("valid_from"));
 if (!validFrom) {
 redirect(employeeDetailHref(employeeId, "assignments", { error: "missing_valid_from" }));
 }
 const payload = {
 tenant_id: tenantId,
 employee_id: employeeId,
 valid_from: validFrom,
 valid_to: sOrNull(formData.get("valid_to")),
 department_id: sOrNull(formData.get("department_id")),
 location_id: sOrNull(formData.get("location_id")),
 cost_center_id: sOrNull(formData.get("cost_center_id")),
 supervisor_id: sOrNull(formData.get("supervisor_id")),
 assignment_type: s(formData.get("assignment_type")) || "INTERNAL",
 client_company_name: sOrNull(formData.get("client_company_name")),
 client_location: sOrNull(formData.get("client_location")),
 client_contact: sOrNull(formData.get("client_contact")),
 job_role: sOrNull(formData.get("job_role")),
 project_id: sOrNull(formData.get("project_id")),
 notes: sOrNull(formData.get("notes")),
 status: "ACTIVE",
 };
 const { error } = await supabase.from("hr_plus_employee_assignments").insert(payload);
 if (error) {
 console.error("addAssignment error:", error);
 redirect(employeeDetailHref(employeeId, "assignments", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "assignments", { ok: "saved" }));
}
export async function updateAssignment(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const assignmentId = s(formData.get("_assignment_id"));
 if (!employeeId || !assignmentId) {
 throw new Error("Missing employee ID or assignment ID");
 }
 const supabase = await createClient();
 const payload = {
 valid_from: s(formData.get("valid_from")),
 valid_to: sOrNull(formData.get("valid_to")),
 department_id: sOrNull(formData.get("department_id")),
 location_id: sOrNull(formData.get("location_id")),
 cost_center_id: sOrNull(formData.get("cost_center_id")),
 supervisor_id: sOrNull(formData.get("supervisor_id")),
 assignment_type: s(formData.get("assignment_type")) || "INTERNAL",
 client_company_name: sOrNull(formData.get("client_company_name")),
 client_location: sOrNull(formData.get("client_location")),
 client_contact: sOrNull(formData.get("client_contact")),
 job_role: sOrNull(formData.get("job_role")),
 project_id: sOrNull(formData.get("project_id")),
 notes: sOrNull(formData.get("notes")),
 status: s(formData.get("status")) || "ACTIVE",
 };
 const { error } = await supabase.from("hr_plus_employee_assignments").update(payload).eq("id", assignmentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "assignments", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "assignments", { ok: "saved" }));
}
export async function deleteAssignment(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 const assignmentId = s(formData.get("_assignment_id"));
 if (!employeeId || !assignmentId) {
 throw new Error("Missing employee ID or assignment ID");
 }
 const supabase = await createClient();
 const { error } = await supabase.from("hr_plus_employee_assignments").delete().eq("id", assignmentId);
 if (error) {
 redirect(employeeDetailHref(employeeId, "assignments", { error: error.message }));
 }
 revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
 redirect(employeeDetailHref(employeeId, "assignments", { ok: "deleted" }));
}
// =====================================================
// Initialize Contract Types
// =====================================================
export async function initializeContractTypes() {
 const supabase = await createClient();
 const { error } = await supabase.rpc("seed_default_contract_types");
 if (error) {
 console.error("initializeContractTypes error:", error);
 return { success: false, error: error.message };
 }
 return { success: true };
}

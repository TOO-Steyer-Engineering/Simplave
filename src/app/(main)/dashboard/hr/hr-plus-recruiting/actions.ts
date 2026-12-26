"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { employeeDetailHref } from "@/lib/hr/employee-detail-href";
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
export async function createCandidate(formData: FormData) {
 const firstName = s(formData.get("first_name"));
 const lastName = s(formData.get("last_name"));
 if (!firstName || !lastName) {
 redirect("/dashboard/hr/hr-plus-recruiting/new?error=missing_name");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenantId = tenantData as string | null;
 if (!tenantId) {
 redirect("/dashboard/hr/hr-plus-recruiting/new?error=no_tenant");
 }
 const payload = {
 tenant_id: tenantId,
 first_name: firstName,
 last_name: lastName,
 email: sOrNull(formData.get("email")),
 phone: sOrNull(formData.get("phone")),
 position_applied: sOrNull(formData.get("position_applied")),
 department_id: sOrNull(formData.get("department_id")),
 location_id: sOrNull(formData.get("location_id")),
 source: sOrNull(formData.get("source")),
 referral_employee_id: sOrNull(formData.get("referral_employee_id")),
 earliest_start_date: sOrNull(formData.get("earliest_start_date")),
 salary_expectation_min: numOrNull(formData.get("salary_expectation_min")),
 salary_expectation_max: numOrNull(formData.get("salary_expectation_max")),
 salary_expectation_currency: s(formData.get("salary_expectation_currency")) || "EUR",
 notes: sOrNull(formData.get("notes")),
 current_stage: "Bewerbung eingegangen",
 status: "ACTIVE",
 };
 const { data, error } = await supabase.from("hr_plus_candidates").insert(payload).select("id").single();
 if (error) {
 redirect(`/dashboard/hr/hr-plus-recruiting/new?error=${encodeURIComponent(error.message)}`);
 }
 // Create initial activity
 await supabase.from("hr_plus_candidate_activities").insert({
 tenant_id: tenantId,
 candidate_id: data.id,
 activity_type: "STAGE_CHANGE",
 to_stage: "Bewerbung eingegangen",
 title: "Bewerbung eingegangen",
 description: "Kandidat wurde angelegt.",
 });
 revalidatePath("/dashboard/hr/hr-plus-recruiting");
 redirect(`/dashboard/hr/hr-plus-recruiting/${data.id}?ok=created`);
}
export async function updateCandidateStage(formData: FormData) {
 const candidateId = s(formData.get("_candidate_id"));
 const newStage = s(formData.get("new_stage"));
 const currentStage = s(formData.get("current_stage"));
 if (!candidateId || !newStage) {
 throw new Error("Missing candidate ID or new stage");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenantId = tenantData as string | null;
 // Update candidate stage
 const { error } = await supabase
 .from("hr_plus_candidates")
 .update({ current_stage: newStage })
 .eq("id", candidateId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?error=${encodeURIComponent(error.message)}`);
 }
 // Create activity for stage change
 await supabase.from("hr_plus_candidate_activities").insert({
 tenant_id: tenantId,
 candidate_id: candidateId,
 activity_type: "STAGE_CHANGE",
 from_stage: currentStage,
 to_stage: newStage,
 title: `Phase geändert: ${newStage}`,
 });
 revalidatePath(`/dashboard/hr/hr-plus-recruiting/${candidateId}`);
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?ok=stage_updated`);
}
export async function addCandidateNote(formData: FormData) {
 const candidateId = s(formData.get("_candidate_id"));
 const title = s(formData.get("title"));
 const description = s(formData.get("description"));
 if (!candidateId) {
 throw new Error("Missing candidate ID");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenantId = tenantData as string | null;
 const { error } = await supabase.from("hr_plus_candidate_activities").insert({
 tenant_id: tenantId,
 candidate_id: candidateId,
 activity_type: "NOTE",
 title: title || "Notiz",
 description: description,
 });
 if (error) {
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?error=${encodeURIComponent(error.message)}`);
 }
 revalidatePath(`/dashboard/hr/hr-plus-recruiting/${candidateId}`);
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?ok=note_added`);
}
export async function hireCandidate(formData: FormData) {
 const candidateId = s(formData.get("_candidate_id"));
 if (!candidateId) {
 throw new Error("Missing candidate ID");
 }
 const supabase = await createClient();
 // Get candidate data
 const { data: candidate, error: fetchError } = await supabase
 .from("hr_plus_candidates")
 .select("*")
 .eq("id", candidateId)
 .single();
 if (fetchError || !candidate) {
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?error=candidate_not_found`);
 }
 // Create employee from candidate
 const employeePayload = {
 tenant_id: candidate.tenant_id,
 first_name: candidate.first_name,
 last_name: candidate.last_name,
 email: candidate.email,
 phone: candidate.phone,
 job_title: candidate.position_applied,
 department_id: candidate.department_id,
 location_id: candidate.location_id,
 status: "ONBOARDING",
 is_active: true,
 };
 const { data: newEmployee, error: empError } = await supabase
 .from("hr_core_employees")
 .insert(employeePayload)
 .select("id")
 .single();
 if (empError) {
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?error=${encodeURIComponent(empError.message)}`);
 }
 // Update candidate as hired
 await supabase.from("hr_plus_candidates").update({
 status: "HIRED",
 current_stage: "Eingestellt",
 hired_employee_id: newEmployee.id,
 hired_at: new Date().toISOString(),
 }).eq("id", candidateId);
 // Create activity
 await supabase.from("hr_plus_candidate_activities").insert({
 tenant_id: candidate.tenant_id,
 candidate_id: candidateId,
 activity_type: "STAGE_CHANGE",
 from_stage: candidate.current_stage,
 to_stage: "Eingestellt",
 title: "Kandidat eingestellt",
 description: `Mitarbeiter wurde erstellt (ID: ${newEmployee.id})`,
 });
 revalidatePath("/dashboard/hr/hr-plus-recruiting");
 revalidatePath("/dashboard/hr/hr-core-employees");
 redirect(employeeDetailHref(newEmployee.id, "core", { ok: "hired" }));
}
export async function rejectCandidate(formData: FormData) {
 const candidateId = s(formData.get("_candidate_id"));
 const reason = s(formData.get("reason"));
 if (!candidateId) {
 throw new Error("Missing candidate ID");
 }
 const supabase = await createClient();
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenantId = tenantData as string | null;
 // Get current stage
 const { data: candidate } = await supabase
 .from("hr_plus_candidates")
 .select("current_stage")
 .eq("id", candidateId)
 .single();
 // Update candidate as rejected
 const { error } = await supabase.from("hr_plus_candidates").update({
 status: "REJECTED",
 current_stage: "Abgesagt",
 }).eq("id", candidateId);
 if (error) {
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?error=${encodeURIComponent(error.message)}`);
 }
 // Create activity
 await supabase.from("hr_plus_candidate_activities").insert({
 tenant_id: tenantId,
 candidate_id: candidateId,
 activity_type: "REJECTION",
 from_stage: candidate?.current_stage,
 to_stage: "Abgesagt",
 title: "Absage",
 description: reason || "Kandidat wurde abgelehnt.",
 });
 revalidatePath("/dashboard/hr/hr-plus-recruiting");
 redirect(`/dashboard/hr/hr-plus-recruiting/${candidateId}?ok=rejected`);
}

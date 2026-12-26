"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { employeeDetailHref } from "@/lib/hr/employee-detail-href";
import { employeesHubUrl } from "@/lib/hr/employees-hub-url";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";
import { isUniqueConstraintError } from "@/lib/database/unique-violation";
function s(v: FormDataEntryValue | null): string {
 return typeof v === "string" ? v.trim() : "";
}
function sOrNull(v: FormDataEntryValue | null): string | null {
 const x = s(v);
 return x ? x : null;
}
function b(v: FormDataEntryValue | null): boolean {
 const x = s(v).toLowerCase();
 return x === "1" || x === "true" || x === "on" || x === "yes";
}
export async function createEmployee(formData: FormData) {
 const firstName = s(formData.get("first_name"));
 const lastName = s(formData.get("last_name"));
 if (!firstName || !lastName) {
 redirect("/dashboard/hr/hr-core-employees/new?error=missing_name");
 }
 const supabase = await createClient();
 // Get current tenant
 const { data: tenantData } = await supabase.rpc("current_tenant_id");
 const tenantId = tenantData as string | null;
 if (!tenantId) {
 redirect("/dashboard/hr/hr-core-employees/new?error=no_tenant");
 }
 let employeeNumber = sOrNull(formData.get("employee_number"));
 if (!employeeNumber) {
 try {
 employeeNumber = await tryNextCoreSequenceNumber(supabase, "employee");
 } catch {
 employeeNumber = null;
 }
 }
 const payload = {
 tenant_id: tenantId,
 first_name: firstName,
 last_name: lastName,
 employee_number: employeeNumber,
 code: sOrNull(formData.get("code")),
 email: sOrNull(formData.get("email")),
 work_email: sOrNull(formData.get("work_email")),
 phone: sOrNull(formData.get("phone")),
 job_title: sOrNull(formData.get("job_title")),
 department_id: sOrNull(formData.get("department_id")),
 location_id: sOrNull(formData.get("location_id")),
 manager_employee_id: sOrNull(formData.get("manager_employee_id")),
 cost_center_id: sOrNull(formData.get("cost_center_id")),
 status: s(formData.get("status")) || "ACTIVE",
 is_active: b(formData.get("is_active")),
 };
 const { data, error } = await supabase
 .from("hr_core_employees")
 .insert(payload)
 .select("id")
 .single();
 if (error) {
 redirect(
 `/dashboard/hr/hr-core-employees/new?error=${encodeURIComponent(
 isUniqueConstraintError(error) ? "duplicate_employee_number" : error.message,
 )}`,
 );
 }
 revalidatePath("/dashboard/hr/hr-core-employees");
 redirect(employeeDetailHref(data.id, "core", { ok: "created" }));
}
export async function deleteEmployee(formData: FormData) {
 const employeeId = s(formData.get("_employee_id"));
 if (!employeeId) {
 redirect("/dashboard/hr/hr-core-employees?error=missing_employee_id");
 }
 const supabase = await createClient();
 const { data: auth } = await supabase.auth.getUser();
 if (!auth?.user) redirect("/auth/login");
 const { data: roleRes } = await supabase.from("user_roles").select("roles(name)").eq("user_id", auth.user.id);
 const myRoles = ((roleRes ?? []) as Array<{ roles: { name: string }[] | null }>)
 .flatMap((r) => r.roles ?? [])
 .map((r) => r.name);
 if (!myRoles.includes("admin") && !myRoles.includes("hr") && !myRoles.includes("office")) {
 redirect(employeeDetailHref(employeeId, "core", { error: "forbidden" }));
 }
 await supabase.from("hr_core_employees").update({ manager_employee_id: null }).eq("manager_employee_id", employeeId);
 await supabase.from("hr_core_employee_profiles").delete().eq("employee_id", employeeId);
 await supabase.from("hr_core_employee_employments").delete().eq("employee_id", employeeId);
 await supabase.from("hr_core_employee_documents").delete().eq("employee_id", employeeId);
 await supabase.from("hr_core_employee_change_log").delete().eq("entity_id", employeeId);
 await supabase.from("custom_field_values").delete().eq("record_id", employeeId);
 const { error } = await supabase.from("hr_core_employees").delete().eq("id", employeeId);
 if (error) {
 // Beim selben Mitarbeiter bleiben (nicht zur Liste mit dem ersten Mitarbeiter springen) und
 // statt Datenbanktext erklären, was los ist. 23503 = noch verknüpfte Daten (z. B. Lohnläufe).
 console.error("deleteEmployee failed", { employeeId, code: error.code, message: error.message });
 redirect(employeesHubUrl({ employee: employeeId, error: error.code === "23503" ? "delete_blocked" : "delete_failed" }));
 }
 revalidatePath("/dashboard/hr/hr-core-employees");
 redirect("/dashboard/hr/hr-core-employees?ok=deleted");
}

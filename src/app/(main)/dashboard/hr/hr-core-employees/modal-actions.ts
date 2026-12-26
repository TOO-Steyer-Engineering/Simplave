"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";
import { isUniqueConstraintError } from "@/lib/database/unique-violation";
import { withLinkedUserOnCreate } from "@/lib/hr/employee-create-link-user";
import { Routes } from "@/lib/routes";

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

export type EmployeeModalSaveResult = { ok: true; id?: string } | { ok: false; error: string };

export async function saveEmployeeFromModal(formData: FormData): Promise<EmployeeModalSaveResult> {
  const mode = s(formData.get("_mode"));
  const firstName = s(formData.get("first_name"));
  const lastName = s(formData.get("last_name"));
  if (!firstName || !lastName) {
    return { ok: false, error: "missing_name" };
  }

  const supabase = await createClient();
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const tenantId = tenantData as string | null;
  if (!tenantId) {
    return { ok: false, error: "no_tenant" };
  }

  const corePayload = {
    first_name: firstName,
    last_name: lastName,
    employee_number: sOrNull(formData.get("employee_number")),
    code: sOrNull(formData.get("code")),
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

  let employeeId = s(formData.get("_employee_id"));

  if (mode === "create") {
    let employeeNumber = corePayload.employee_number;
    if (!employeeNumber) {
      try {
        employeeNumber = await tryNextCoreSequenceNumber(supabase, "employee");
      } catch {
        employeeNumber = null;
      }
    }
    const { data, error } = await supabase
      .from("hr_core_employees")
      .insert(
        withLinkedUserOnCreate(
          { ...corePayload, employee_number: employeeNumber, tenant_id: tenantId },
          sOrNull(formData.get("_link_user_id")),
        ),
      )
      .select("id")
      .single();
    if (error) {
      return {
        ok: false,
        error: isUniqueConstraintError(error) ? "duplicate_employee_number" : error.message,
      };
    }
    employeeId = data.id as string;
  } else {
    if (!employeeId) return { ok: false, error: "missing_id" };
    const { error } = await supabase.from("hr_core_employees").update(corePayload).eq("id", employeeId);
    if (error) {
      return {
        ok: false,
        error: isUniqueConstraintError(error) ? "duplicate_employee_number" : error.message,
      };
    }
  }

  const profilePayload = {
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

  const hasProfileData = Object.entries(profilePayload).some(
    ([key, val]) => key !== "employee_id" && key !== "tenant_id" && val != null && val !== "",
  );

  if (hasProfileData) {
    const { error: profileError } = await supabase
      .from("hr_core_employee_profiles")
      .upsert(profilePayload, { onConflict: "employee_id" });
    if (profileError) return { ok: false, error: profileError.message };
  }

  revalidatePath("/dashboard/hr/hr-core-employees");
  revalidatePath(Routes.settings.access);
  if (employeeId) revalidatePath(`/dashboard/hr/hr-core-employees/${employeeId}`);
  return { ok: true, id: employeeId };
}

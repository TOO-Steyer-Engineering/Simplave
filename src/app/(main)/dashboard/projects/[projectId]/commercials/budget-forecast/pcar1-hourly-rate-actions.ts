"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { updatePcar1MappingRatePerHourMinor } from "@/lib/projects/pcar1-rate-per-hour-maintenance";
import { canEditPcar1AssignmentRateMappings } from "@/lib/projects/pcar1-rate-per-hour-permissions";
import { parseRatePerHourMinorInput } from "@/lib/projects/pcar1-rate-per-hour-validation";

function s(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v.trim() : "";
}

function budgetForecastPath(projectId: string, returnQuery: string): string {
  const q = returnQuery.trim();
  return `/dashboard/projects/${encodeURIComponent(projectId)}/commercials/budget-forecast${q ? `?${q}` : ""}`;
}

export async function submitPcar1RatePerHourMinor(formData: FormData) {
  const projectId = s(formData.get("projectId"));
  const mappingId = s(formData.get("mappingId"));
  const currencyCode = s(formData.get("currencyCode"));
  const rawRate = s(formData.get("ratePerHour"));
  const returnQuery = s(formData.get("returnQuery"));

  const base = budgetForecastPath(projectId || "_", returnQuery);

  if (!projectId || !mappingId || !currencyCode) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1HourlyErr=validation&pcar1HourlyErrDetail=${encodeURIComponent("missing_fields")}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1HourlyErr=validation&pcar1HourlyErrDetail=${encodeURIComponent("no_tenant")}`);
  }

  if (!(await canEditPcar1AssignmentRateMappings(supabase))) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1HourlyErr=forbidden`);
  }

  const parsed = parseRatePerHourMinorInput(rawRate, currencyCode);
  if (!parsed.ok) {
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1HourlyErr=validation&pcar1HourlyErrDetail=${encodeURIComponent(parsed.errorCode)}`
    );
  }

  const res = await updatePcar1MappingRatePerHourMinor(supabase, {
    tenantId,
    projectId,
    mappingId,
    ratePerHourMinor: parsed.value,
  });

  if (!res.ok) {
    if (res.error === "NOT_FOUND") {
      redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1HourlyErr=not_found`);
    }
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1HourlyErr=db&pcar1HourlyErrDetail=${encodeURIComponent(res.message ?? "")}`
    );
  }

  revalidatePath(`/dashboard/projects/${projectId}/commercials/budget-forecast`);
  revalidatePath(`/dashboard/projects/${projectId}/commercials`);

  redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1HourlyOk=saved`);
}

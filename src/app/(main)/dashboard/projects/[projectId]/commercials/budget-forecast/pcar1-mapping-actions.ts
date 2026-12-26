"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { insertPcar1AssignmentRateMapping, deletePcar1AssignmentRateMapping } from "@/lib/projects/pcar1-assignment-rate-mapping-maintenance";
import { canEditPcar1AssignmentRateMappings } from "@/lib/projects/pcar1-rate-per-hour-permissions";
import { parseRatePerHourMinorInput } from "@/lib/projects/pcar1-rate-per-hour-validation";

function s(v: FormDataEntryValue | null): string {
  return typeof v === "string" ? v.trim() : "";
}

function budgetForecastPath(projectId: string, returnQuery: string): string {
  const q = returnQuery.trim();
  return `/dashboard/projects/${encodeURIComponent(projectId)}/commercials/budget-forecast${q ? `?${q}` : ""}`;
}

function currencyOk(code: string): boolean {
  return /^[A-Za-z]{3}$/.test(code);
}

export async function createPcar1MappingAction(formData: FormData) {
  const projectId = s(formData.get("projectId"));
  const returnQuery = s(formData.get("returnQuery"));
  const base = budgetForecastPath(projectId || "_", returnQuery);

  const scopeRaw = s(formData.get("mappingScope"));
  const systemTypeId = s(formData.get("systemTypeId"));
  const currencyCode = s(formData.get("currencyCode")).toUpperCase();
  const ratePerDayRaw = s(formData.get("ratePerDay"));
  const ratePerHourRaw = s(formData.get("ratePerHour"));
  const noteRaw = s(formData.get("note"));

  if (!projectId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("missing_project")}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("no_tenant")}`);
  }

  if (!(await canEditPcar1AssignmentRateMappings(supabase))) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=forbidden`);
  }

  if (scopeRaw !== "project_default" && scopeRaw !== "system_planning_type") {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("bad_scope")}`);
  }
  if (scopeRaw === "system_planning_type" && !systemTypeId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("missing_system_type")}`);
  }
  if (scopeRaw === "project_default" && systemTypeId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("system_type_for_default")}`);
  }

  if (!currencyOk(currencyCode)) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("bad_currency")}`);
  }

  const dayParsed = parseRatePerHourMinorInput(ratePerDayRaw, currencyCode);
  if (!dayParsed.ok) {
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent(dayParsed.errorCode)}`
    );
  }
  if (dayParsed.value == null) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("day_required")}`);
  }

  const hourParsed = parseRatePerHourMinorInput(ratePerHourRaw, currencyCode);
  if (!hourParsed.ok) {
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent(hourParsed.errorCode)}`
    );
  }

  const res = await insertPcar1AssignmentRateMapping(supabase, {
    tenantId,
    projectId,
    mapping_scope: scopeRaw,
    system_type_id: scopeRaw === "system_planning_type" ? systemTypeId : null,
    currency_code: currencyCode,
    rate_per_day_minor: dayParsed.value,
    rate_per_hour_minor: hourParsed.value,
    note: noteRaw ? noteRaw : null,
  });

  if (!res.ok) {
    if (res.error === "CONFLICT") {
      redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=conflict&pcar1MapErrDetail=${encodeURIComponent(res.message ?? "")}`);
    }
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=db&pcar1MapErrDetail=${encodeURIComponent(res.message ?? "")}`
    );
  }

  revalidatePath(`/dashboard/projects/${projectId}/commercials/budget-forecast`);
  revalidatePath(`/dashboard/projects/${projectId}/commercials`);

  redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapOk=saved`);
}

export async function deletePcar1MappingAction(formData: FormData) {
  const projectId = s(formData.get("projectId"));
  const mappingId = s(formData.get("mappingId"));
  const returnQuery = s(formData.get("returnQuery"));
  const base = budgetForecastPath(projectId || "_", returnQuery);

  if (!projectId || !mappingId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("missing_fields")}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=validation&pcar1MapErrDetail=${encodeURIComponent("no_tenant")}`);
  }

  if (!(await canEditPcar1AssignmentRateMappings(supabase))) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=forbidden`);
  }

  const res = await deletePcar1AssignmentRateMapping(supabase, { tenantId, projectId, mappingId });
  if (!res.ok) {
    if (res.error === "NOT_FOUND") {
      redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=not_found`);
    }
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1MapErr=db&pcar1MapErrDetail=${encodeURIComponent(res.message ?? "")}`
    );
  }

  revalidatePath(`/dashboard/projects/${projectId}/commercials/budget-forecast`);
  revalidatePath(`/dashboard/projects/${projectId}/commercials`);

  redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1MapOk=deleted`);
}

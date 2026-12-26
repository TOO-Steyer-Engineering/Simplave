"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { canEditPcar1AssignmentRateMappings } from "@/lib/projects/pcar1-rate-per-hour-permissions";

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

function parsePositiveRate(raw: string): number | null {
  const n = parseFloat(raw.replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

function isoDateOk(d: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(d);
}

export async function insertTenantForecastFxRateAction(formData: FormData) {
  const projectId = s(formData.get("projectId"));
  const returnQuery = s(formData.get("returnQuery"));
  const base = budgetForecastPath(projectId || "_", returnQuery);

  const fromCcy = s(formData.get("fromCurrency")).toUpperCase();
  const toCcy = s(formData.get("toCurrency")).toUpperCase();
  const validFrom = s(formData.get("validFrom"));
  const rateRaw = s(formData.get("rate"));

  if (!projectId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=validation&pcar1FxErrDetail=${encodeURIComponent("missing_project")}`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase.from("profiles").select("tenant_id").eq("id", user.id).maybeSingle();
  const tenantId = profile?.tenant_id;
  if (!tenantId) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=validation&pcar1FxErrDetail=${encodeURIComponent("no_tenant")}`);
  }

  if (!(await canEditPcar1AssignmentRateMappings(supabase))) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=forbidden`);
  }

  if (!currencyOk(fromCcy) || !currencyOk(toCcy)) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=validation&pcar1FxErrDetail=${encodeURIComponent("bad_currency")}`);
  }
  if (fromCcy === toCcy) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=validation&pcar1FxErrDetail=${encodeURIComponent("same_pair")}`);
  }
  if (!isoDateOk(validFrom)) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=validation&pcar1FxErrDetail=${encodeURIComponent("bad_date")}`);
  }
  const rate = parsePositiveRate(rateRaw);
  if (rate == null) {
    redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=validation&pcar1FxErrDetail=${encodeURIComponent("bad_rate")}`);
  }

  const { error } = await supabase.from("tenant_forecast_exchange_rates").insert({
    tenant_id: tenantId,
    from_currency: fromCcy,
    to_currency: toCcy,
    valid_from: validFrom,
    rate,
    source: "tenant_manual_entry",
  });

  if (error) {
    if (error.code === "23505") {
      redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=conflict&pcar1FxErrDetail=${encodeURIComponent(error.message)}`);
    }
    redirect(
      `${base}${base.includes("?") ? "&" : "?"}pcar1FxErr=db&pcar1FxErrDetail=${encodeURIComponent(error.message)}`
    );
  }

  revalidatePath(`/dashboard/projects/${projectId}/commercials/budget-forecast`);
  revalidatePath(`/dashboard/projects/${projectId}/commercials`);

  redirect(`${base}${base.includes("?") ? "&" : "?"}pcar1FxOk=saved`);
}

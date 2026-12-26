"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";

const PROJECTS_PATH = "/dashboard/hr/hr-core-projects";

export async function createHrCoreProject(formData: FormData) {
  const codeRaw = (formData.get("code") as string)?.trim() ?? "";
  const name = (formData.get("name") as string)?.trim();
  const description = (formData.get("description") as string)?.trim() || null;
  const status = (formData.get("status") as string) || "ACTIVE";
  const start_date = (formData.get("start_date") as string) || null;
  const end_date = (formData.get("end_date") as string) || null;
  const budget_hours_str = formData.get("budget_hours") as string;
  const budget_hours = budget_hours_str ? parseFloat(budget_hours_str) : null;
  const is_billable = formData.has("is_billable");
  const customer_name = (formData.get("customer_name") as string)?.trim() || null;

  if (!name) {
    redirect(`${PROJECTS_PATH}?error=Pflichtfelder+fehlen`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth");

  const { data: tenantId } = await supabase.rpc("current_tenant_id");
  if (!tenantId) redirect(`${PROJECTS_PATH}?error=Kein+Tenant`);

  let code: string | null = codeRaw.length > 0 ? codeRaw : null;
  if (!code) {
    try {
      code = await tryNextCoreSequenceNumber(supabase, "project");
    } catch {
      code = null;
    }
  }

  const { error } = await supabase.from("projects").insert({
    tenant_id: tenantId,
    code,
    name,
    description,
    status,
    start_date,
    end_date,
    budget_hours,
    is_billable,
    customer_name,
  });

  if (error) {
    redirect(`${PROJECTS_PATH}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(PROJECTS_PATH);
  redirect(`${PROJECTS_PATH}?ok=created`);
}

export async function updateHrCoreProjectStatus(formData: FormData) {
  const projectId = formData.get("project_id") as string;
  const status = formData.get("status") as string;

  const supabase = await createClient();
  const { error } = await supabase.from("projects").update({ status }).eq("id", projectId);

  if (error) {
    redirect(`${PROJECTS_PATH}?error=${encodeURIComponent(error.message)}`);
  }

  revalidatePath(PROJECTS_PATH);
  redirect(`${PROJECTS_PATH}?ok=updated`);
}

"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/database/server";
import { getTenantContext } from "@/lib/getTenantContext";
import { Routes } from "@/lib/routes";

export async function createCostCenter(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!code || !name) return;

  const { profile } = await getTenantContext();
  const supabase = await createClient();

  const { error } = await supabase.from("cost_centers").insert({
    tenant_id: profile.tenant_id,
    code,
    name,
    description,
    is_active: true,
    is_system: false,
    is_default: false,
  });

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(Routes.company.costCenters);
}

export async function toggleCostCenterActive(formData: FormData) {
  const id = String(formData.get("id") ?? "").trim();
  const nextActive = String(formData.get("next_active") ?? "") === "true";
  if (!id) return;

  const { profile } = await getTenantContext();
  const supabase = await createClient();

  const { data: row } = await supabase
    .from("cost_centers")
    .select("id, is_system, is_default")
    .eq("tenant_id", profile.tenant_id)
    .eq("id", id)
    .maybeSingle();

  if (!row) return;
  if (row.is_default && !nextActive) return;

  const { error } = await supabase
    .from("cost_centers")
    .update({ is_active: nextActive, updated_at: new Date().toISOString() })
    .eq("tenant_id", profile.tenant_id)
    .eq("id", id);

  if (error) {
    throw new Error(error.message);
  }

  revalidatePath(Routes.company.costCenters);
}

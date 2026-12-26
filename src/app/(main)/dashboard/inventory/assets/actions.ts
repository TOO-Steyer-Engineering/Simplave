"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { slugAssetCategoryCode } from "@/lib/hr/asset-category-code";
import { requireInventoryWrite } from "@/lib/permissions/requirePermission";
import {
  lagerAssetsHubHref,
  resolveLagerAssetsSection,
} from "@/lib/nav/module-hub-tabs";
import { Routes } from "@/lib/routes";

const ASSETS_PATH = Routes.inventory.assets;

function revalidateAssets() {
  revalidatePath(ASSETS_PATH);
  revalidatePath(Routes.inventory.root);
}

function redirectError(message: string, tab?: string) {
  redirect(
    lagerAssetsHubHref(resolveLagerAssetsSection(tab), {
      error: message,
    }),
  );
}

export async function createAssetCategoryAction(input: {
  name: string;
  requires_serial_number?: boolean;
}): Promise<{ id: string; code: string; name: string } | { error: string }> {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const name = input.name.trim();
  if (!name) return { error: "missing_fields" };

  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) return { error: "tenant_not_found" };

  let code = slugAssetCategoryCode(name);
  const { data: existing } = await supabase
    .from("hr_core_asset_categories")
    .select("id")
    .eq("tenant_id", tenantData)
    .eq("code", code)
    .maybeSingle();

  if (existing) {
    code = `${code}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  const { data, error } = await supabase
    .from("hr_core_asset_categories")
    .insert({
      tenant_id: tenantData,
      code,
      name,
      requires_serial_number: input.requires_serial_number ?? false,
    })
    .select("id, code, name")
    .single();

  if (error) return { error: error.message };
  revalidateAssets();
  return data;
}

export async function seedAssetCategoriesAction() {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { error } = await supabase.rpc("seed_default_asset_categories");
  if (error) redirectError(error.message, "categories");
  revalidateAssets();
  redirect(lagerAssetsHubHref("categories", { ok: "categories_seeded" }));
}

export async function createAssetAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) redirectError("tenant_not_found");

  const asset_category_id = formData.get("asset_category_id") as string;
  const asset_number = (formData.get("asset_number") as string)?.trim();
  const name = (formData.get("name") as string)?.trim();
  if (!asset_category_id || !asset_number || !name) redirectError("missing_fields");

  const extra_data: Record<string, unknown> = {};
  const extraFields = [
    "card_number_last4", "card_holder", "card_type", "expiry_date", "limit_eur", "issuing_bank",
    "sim_number", "phone_number", "provider", "tariff",
    "license_plate", "vin", "fuel_type", "color", "mileage_at_handover", "insurance_no", "leasing_end",
    "card_number", "monthly_limit_eur", "pin_set", "size",
  ];
  for (const field of extraFields) {
    const val = formData.get(`extra_${field}`) as string;
    if (val) extra_data[field] = val;
  }

  const quantityRaw = Number.parseInt(String(formData.get("quantity") ?? "1"), 10);
  const quantity = Number.isFinite(quantityRaw) ? Math.min(99, Math.max(1, quantityRaw)) : 1;

  for (let i = 0; i < quantity; i += 1) {
    const number = quantity === 1 ? asset_number : `${asset_number}-${String(i + 1).padStart(2, "0")}`;
    const { error } = await supabase.from("hr_core_assets").insert({
      tenant_id: tenantData,
      asset_category_id,
      asset_number: number,
      name,
      manufacturer: (formData.get("manufacturer") as string) || null,
      model: (formData.get("model") as string) || null,
      serial_number: quantity === 1 ? (formData.get("serial_number") as string) || null : null,
      purchase_date: (formData.get("purchase_date") as string) || null,
      purchase_price: formData.get("purchase_price")
        ? parseFloat(formData.get("purchase_price") as string)
        : null,
      warranty_until: (formData.get("warranty_until") as string) || null,
      description: (formData.get("description") as string) || null,
      status: "AVAILABLE",
      extra_data: Object.keys(extra_data).length > 0 ? extra_data : null,
    });
    if (error) redirectError(error.message);
  }
  revalidateAssets();
  redirect(lagerAssetsHubHref("assets", { ok: "asset_created" }));
}

export async function updateAssetAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const id = formData.get("id") as string;
  if (!id) redirectError("missing_fields");

  const { error } = await supabase
    .from("hr_core_assets")
    .update({
      asset_category_id: formData.get("asset_category_id") as string,
      asset_number: (formData.get("asset_number") as string)?.trim(),
      name: (formData.get("name") as string)?.trim(),
      manufacturer: (formData.get("manufacturer") as string) || null,
      model: (formData.get("model") as string) || null,
      serial_number: (formData.get("serial_number") as string) || null,
      purchase_date: (formData.get("purchase_date") as string) || null,
      purchase_price: formData.get("purchase_price")
        ? parseFloat(formData.get("purchase_price") as string)
        : null,
      warranty_until: (formData.get("warranty_until") as string) || null,
      description: (formData.get("description") as string) || null,
      status: (formData.get("status") as string) || "AVAILABLE",
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) redirectError(error.message);
  revalidateAssets();
  redirect(lagerAssetsHubHref("assets", { ok: "asset_updated" }));
}

export async function deleteAssetAction(assetId: string) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { error } = await supabase.from("hr_core_assets").delete().eq("id", assetId);
  if (error) throw new Error(error.message);
  revalidateAssets();
}

export async function assignAssetAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const { data: { user } } = await supabase.auth.getUser();
  if (!tenantData) redirectError("tenant_not_found");

  const asset_id = formData.get("asset_id") as string;
  const employee_id = formData.get("employee_id") as string;
  if (!asset_id || !employee_id) redirectError("missing_fields", "assign");

  const { error: assignError } = await supabase.from("hr_core_asset_assignments").insert({
    tenant_id: tenantData,
    asset_id,
    employee_id,
    assigned_at: new Date().toISOString(),
    assigned_by: user?.id,
    condition_at_assignment: (formData.get("condition_at_assignment") as string) || null,
    notes_at_assignment: (formData.get("notes_at_assignment") as string) || null,
  });
  if (assignError) redirectError(assignError.message, "assign");

  await supabase.from("hr_core_assets").update({ status: "ASSIGNED" }).eq("id", asset_id);
  revalidateAssets();
  redirect(lagerAssetsHubHref("assign", { ok: "asset_assigned" }));
}

export async function returnAssetAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: { user } } = await supabase.auth.getUser();
  const assignment_id = formData.get("assignment_id") as string;
  const asset_id = formData.get("asset_id") as string;
  if (!assignment_id || !asset_id) redirectError("missing_fields", "assign");

  const { error } = await supabase
    .from("hr_core_asset_assignments")
    .update({
      returned_at: new Date().toISOString(),
      returned_by: user?.id,
      condition_at_return: (formData.get("condition_at_return") as string) || null,
      notes_at_return: (formData.get("notes_at_return") as string) || null,
    })
    .eq("id", assignment_id);

  if (error) redirectError(error.message, "assign");
  await supabase.from("hr_core_assets").update({ status: "AVAILABLE" }).eq("id", asset_id);
  revalidateAssets();
  redirect(lagerAssetsHubHref("assign", { ok: "asset_returned" }));
}

export async function saveClothingSizesAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) redirectError("tenant_not_found");

  const employee_id = formData.get("employee_id") as string;
  if (!employee_id) redirectError("missing_employee", "clothing");

  const payload = {
    tenant_id: tenantData,
    employee_id,
    shirt_size: (formData.get("shirt_size") as string) || null,
    pants_size: (formData.get("pants_size") as string) || null,
    shoe_size: (formData.get("shoe_size") as string) || null,
    jacket_size: (formData.get("jacket_size") as string) || null,
    glove_size: (formData.get("glove_size") as string) || null,
    head_size: (formData.get("head_size") as string) || null,
    safety_shoe_type: (formData.get("safety_shoe_type") as string) || null,
    hi_vis_class: (formData.get("hi_vis_class") as string) || null,
    notes: (formData.get("notes") as string) || null,
    updated_at: new Date().toISOString(),
  };

  const { data: existing } = await supabase
    .from("hr_core_employee_clothing_sizes")
    .select("id")
    .eq("employee_id", employee_id)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("hr_core_employee_clothing_sizes")
      .update(payload)
      .eq("id", existing.id);
    if (error) redirectError(error.message, "clothing");
  } else {
    const { error } = await supabase.from("hr_core_employee_clothing_sizes").insert(payload);
    if (error) redirectError(error.message, "clothing");
  }

  revalidateAssets();
  redirect(lagerAssetsHubHref("clothing", { ok: "sizes_saved" }));
}

export async function toggleCategorySerialRequiredAction(categoryId: string, required: boolean) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { error } = await supabase
    .from("hr_core_asset_categories")
    .update({ requires_serial_number: required })
    .eq("id", categoryId);
  if (error) throw new Error(error.message);
  revalidateAssets();
}

export async function deactivateCategoryAction(categoryId: string) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { error } = await supabase
    .from("hr_core_asset_categories")
    .update({ is_active: false })
    .eq("id", categoryId);
  if (error) throw new Error(error.message);
  revalidateAssets();
}

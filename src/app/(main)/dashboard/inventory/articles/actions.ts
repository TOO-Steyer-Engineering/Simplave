"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/database/server";
import { slugArticleCategoryCode } from "@/lib/inventory/article-category-code";
import {
  applyInventoryMovement,
  transferInventoryStock,
  completeInventoryStockCount,
} from "@/lib/inventory/inventory-movement-service";
import { requireInventoryWrite } from "@/lib/permissions/requirePermission";
import { lagerHubHref, type LagerL3Tab } from "@/lib/nav/module-hub-tabs";
import { Routes } from "@/lib/routes";
import { isUniqueConstraintError } from "@/lib/database/unique-violation";
import { warehouseLocationOptionLabel } from "@/lib/inventory/warehouse-location-options";
import { parseArticleMasterFields } from "@/lib/inventory/article-master-fields";
import { peekCoreSequenceNumber } from "@/lib/sequences/peek";
import { tryNextCoreSequenceNumber } from "@/lib/sequences/try-next-sequence";

const INVENTORY_PATHS = [
  Routes.inventory.articles,
  Routes.inventory.stock,
  Routes.inventory.movements,
  Routes.inventory.transfers,
  Routes.inventory.reservations,
  Routes.inventory.counts,
] as const;

function revalidateInventory() {
  for (const path of INVENTORY_PATHS) {
    revalidatePath(path);
  }
  revalidatePath(Routes.inventory.root);
}

function redirectError(tab: LagerL3Tab, message: string) {
  redirect(lagerHubHref(tab, { error: message }));
}

export async function createArticleCategoryAction(input: {
  name: string;
}): Promise<{ id: string; code: string; name: string } | { error: string }> {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const name = input.name.trim();
  if (!name) return { error: "missing_fields" };

  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) return { error: "tenant_not_found" };

  let code = slugArticleCategoryCode(name);
  const { data: existing } = await supabase
    .schema("inventory")
    .from("article_categories")
    .select("id")
    .eq("tenant_id", tenantData)
    .eq("code", code)
    .maybeSingle();

  if (existing) {
    code = `${code}_${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  const { data, error } = await supabase
    .schema("inventory")
    .from("article_categories")
    .insert({ tenant_id: tenantData, code, name })
    .select("id, code, name")
    .single();

  if (error) return { error: error.message };
  revalidateInventory();
  return data;
}

export async function createArticleAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) redirectError("articles", "tenant_not_found");

  const article_number = (formData.get("article_number") as string)?.trim();
  const name = (formData.get("name") as string)?.trim();
  if (!name) redirectError("articles", "missing_fields");

  const peeked = await peekCoreSequenceNumber(supabase, "article").catch(() => null);
  let resolvedNumber = article_number;
  if (!resolvedNumber) {
    try {
      resolvedNumber = (await tryNextCoreSequenceNumber(supabase, "article")) ?? "";
    } catch {
      resolvedNumber = "";
    }
  } else if (peeked && resolvedNumber === peeked) {
    try {
      await tryNextCoreSequenceNumber(supabase, "article");
    } catch {
      /* keep the typed/suggested number even if consume fails */
    }
  }
  if (!resolvedNumber) redirectError("articles", "missing_fields");

  const { data: existing } = await supabase
    .schema("inventory")
    .from("articles")
    .select("id")
    .eq("tenant_id", tenantData)
    .eq("article_number", resolvedNumber)
    .maybeSingle();
  if (existing) redirectError("articles", "duplicate_article_number");

  const category_id = (formData.get("category_id") as string) || null;
  const min_stock_level = parseFloat((formData.get("min_stock_level") as string) || "0");
  const identity = parseArticleMasterFields(formData);

  const { error } = await supabase.schema("inventory").from("articles").insert({
    tenant_id: tenantData,
    article_number: resolvedNumber,
    name,
    category_id: category_id || null,
    unit: (formData.get("unit") as string) || "Stk",
    status: (formData.get("status") as string) || "active",
    barcode: (formData.get("barcode") as string) || null,
    description: (formData.get("description") as string) || null,
    min_stock_level,
    manufacturer: identity.manufacturer,
    serial_number: identity.serial_number,
    supplier_name: identity.supplier_name,
  });

  if (error) {
    redirectError(
      "articles",
      isUniqueConstraintError(error) ? "duplicate_article_number" : error.message,
    );
  }
  revalidateInventory();
  redirect(lagerHubHref("articles", { ok: "article_created" }));
}

export async function updateArticleAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const id = formData.get("id") as string;
  if (!id) redirectError("articles", "missing_fields");

  const category_id = (formData.get("category_id") as string) || null;
  const min_stock_level = parseFloat((formData.get("min_stock_level") as string) || "0");
  const identity = parseArticleMasterFields(formData);

  const { error } = await supabase
    .schema("inventory")
    .from("articles")
    .update({
      article_number: (formData.get("article_number") as string)?.trim(),
      name: (formData.get("name") as string)?.trim(),
      category_id: category_id || null,
      unit: (formData.get("unit") as string) || "Stk",
      status: (formData.get("status") as string) || "active",
      barcode: (formData.get("barcode") as string) || null,
      description: (formData.get("description") as string) || null,
      min_stock_level,
      manufacturer: identity.manufacturer,
      serial_number: identity.serial_number,
      supplier_name: identity.supplier_name,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  if (error) {
    redirectError(
      "articles",
      isUniqueConstraintError(error) ? "duplicate_article_number" : error.message,
    );
  }
  revalidateInventory();
  redirect(lagerHubHref("articles", { ok: "article_updated" }));
}

export async function createWarehouseAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) redirectError("articles", "tenant_not_found");

  const code = (formData.get("code") as string)?.trim();
  const name = (formData.get("name") as string)?.trim();
  if (!code || !name) redirectError("articles", "missing_fields");

  const locationId = (formData.get("location_id") as string)?.trim() || "";
  let location: string | null = null;
  if (locationId) {
    const { data: loc } = await supabase
      .from("locations")
      .select("name, street, house_no, postal_code, city")
      .eq("id", locationId)
      .maybeSingle();
    if (loc?.name) location = warehouseLocationOptionLabel(loc);
  }

  const { error } = await supabase.schema("inventory").from("warehouses").insert({
    tenant_id: tenantData,
    code,
    name,
    location,
  });

  if (error) redirectError("stock", error.message);
  revalidateInventory();
  redirect(lagerHubHref("stock", { ok: "warehouse_created" }));
}

export async function createMovementAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const article_id = formData.get("article_id") as string;
  const warehouse_id = formData.get("warehouse_id") as string;
  const movement_type = formData.get("movement_type") as string;
  const quantity = parseFloat(formData.get("quantity") as string);
  if (!article_id || !warehouse_id || !movement_type || !quantity) {
    redirectError("movements", "missing_fields");
  }

  let delta = quantity;
  if (movement_type === "out") delta = -quantity;
  if (movement_type === "adjustment") {
    delta = parseFloat(formData.get("quantity") as string);
  }

  const { error } = await applyInventoryMovement(supabase, {
    articleId: article_id,
    warehouseId: warehouse_id,
    quantityDelta: delta,
    movementType: movement_type,
    notes: (formData.get("notes") as string) || null,
  });

  if (error) redirectError("movements", error);
  revalidateInventory();
  redirect(lagerHubHref("movements", { ok: "movement_created" }));
}

export async function transferStockAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const article_id = formData.get("article_id") as string;
  const from_warehouse_id = formData.get("from_warehouse_id") as string;
  const to_warehouse_id = formData.get("to_warehouse_id") as string;
  const quantity = parseFloat(formData.get("quantity") as string);
  if (!article_id || !from_warehouse_id || !to_warehouse_id || !quantity) {
    redirectError("transfers", "missing_fields");
  }

  const { error } = await transferInventoryStock(supabase, {
    articleId: article_id,
    fromWarehouseId: from_warehouse_id,
    toWarehouseId: to_warehouse_id,
    quantity,
    notes: (formData.get("notes") as string) || null,
    referenceType: "manual_transfer",
    referenceId: crypto.randomUUID(),
  });

  if (error) redirectError("transfers", error);
  revalidateInventory();
  redirect(lagerHubHref("transfers", { ok: "transfer_completed" }));
}

export async function createReservationAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  if (!tenantData) redirectError("reservations", "tenant_not_found");

  const article_id = formData.get("article_id") as string;
  const warehouse_id = formData.get("warehouse_id") as string;
  const quantity = parseFloat(formData.get("quantity") as string);
  if (!article_id || !warehouse_id || !quantity) {
    redirectError("reservations", "missing_fields");
  }

  const { error } = await supabase.schema("inventory").from("stock_reservations").insert({
    tenant_id: tenantData,
    article_id,
    warehouse_id,
    quantity,
    notes: (formData.get("notes") as string) || null,
    status: "active",
  });

  if (error) redirectError("reservations", error.message);

  revalidateInventory();
  redirect(lagerHubHref("reservations", { ok: "reservation_created" }));
}

export async function cancelReservationAction(reservationId: string) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const { error } = await supabase
    .schema("inventory")
    .from("stock_reservations")
    .update({ status: "cancelled", updated_at: new Date().toISOString() })
    .eq("id", reservationId);

  if (error) throw new Error(error.message);
  revalidateInventory();
}

export async function createStockCountAction(formData: FormData) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);
  const { data: tenantData } = await supabase.rpc("current_tenant_id");
  const { data: { user } } = await supabase.auth.getUser();
  if (!tenantData) redirectError("counts", "tenant_not_found");

  const warehouse_id = formData.get("warehouse_id") as string;
  if (!warehouse_id) redirectError("counts", "missing_fields");

  const { data: count, error } = await supabase
    .schema("inventory")
    .from("stock_counts")
    .insert({
      tenant_id: tenantData,
      warehouse_id,
      count_date: (formData.get("count_date") as string) || undefined,
      notes: (formData.get("notes") as string) || null,
      status: "in_progress",
      created_by: user?.id,
    })
    .select("id")
    .single();

  if (error) redirectError("counts", error.message);
  if (!count) redirectError("counts", "create_failed");

  const stockCountId = count!.id;

  const { data: levels } = await supabase
    .schema("inventory")
    .from("stock_levels")
    .select("article_id, quantity_on_hand")
    .eq("warehouse_id", warehouse_id);

  if (levels?.length) {
    const lines = levels.map((l) => ({
      tenant_id: tenantData,
      stock_count_id: stockCountId,
      article_id: l.article_id,
      expected_quantity: l.quantity_on_hand,
    }));
    await supabase.schema("inventory").from("stock_count_lines").insert(lines);
  }

  revalidateInventory();
  redirect(lagerHubHref("counts", { ok: "count_created" }));
}

export async function updateStockCountLineAction(
  lineId: string,
  countedQuantity: number,
) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const { error } = await supabase
    .schema("inventory")
    .from("stock_count_lines")
    .update({
      counted_quantity: countedQuantity,
      updated_at: new Date().toISOString(),
    })
    .eq("id", lineId);

  if (error) throw new Error(error.message);
  revalidateInventory();
}

export async function completeStockCountAction(stockCountId: string) {
  const supabase = await createClient();
  await requireInventoryWrite(supabase);

  const { error } = await completeInventoryStockCount(supabase, stockCountId);
  if (error) redirectError("counts", error);

  revalidateInventory();
  redirect(lagerHubHref("counts", { ok: "count_completed" }));
}

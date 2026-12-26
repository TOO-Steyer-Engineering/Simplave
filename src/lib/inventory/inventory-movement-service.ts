import type { SupabaseClient } from "@supabase/supabase-js";

export type ApplyMovementInput = {
  articleId: string;
  warehouseId: string;
  quantityDelta: number;
  movementType: string;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
};

export type TransferStockInput = {
  articleId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  quantity: number;
  referenceType?: string | null;
  referenceId?: string | null;
  notes?: string | null;
};

export async function applyInventoryMovement(
  supabase: SupabaseClient,
  input: ApplyMovementInput,
): Promise<{ movementId: string | null; error: string | null }> {
  const { data, error } = await supabase.rpc("inventory_apply_movement", {
    p_article_id: input.articleId,
    p_warehouse_id: input.warehouseId,
    p_quantity_delta: input.quantityDelta,
    p_movement_type: input.movementType,
    p_reference_type: input.referenceType ?? null,
    p_reference_id: input.referenceId ?? null,
    p_notes: input.notes ?? null,
  });

  if (error) return { movementId: null, error: error.message };
  return { movementId: data as string, error: null };
}

export async function transferInventoryStock(
  supabase: SupabaseClient,
  input: TransferStockInput,
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("inventory_transfer_stock", {
    p_article_id: input.articleId,
    p_from_warehouse_id: input.fromWarehouseId,
    p_to_warehouse_id: input.toWarehouseId,
    p_quantity: input.quantity,
    p_reference_type: input.referenceType ?? null,
    p_reference_id: input.referenceId ?? null,
    p_notes: input.notes ?? null,
  });

  return { error: error?.message ?? null };
}

export async function completeInventoryStockCount(
  supabase: SupabaseClient,
  stockCountId: string,
): Promise<{ error: string | null }> {
  const { error } = await supabase.rpc("inventory_complete_stock_count", {
    p_stock_count_id: stockCountId,
  });
  return { error: error?.message ?? null };
}

/**
 * Datenzugriff fuer public.ai_tasks (RLS-Session-Client).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AiTaskRow,
  DocumentTaskSlots,
  DocumentTaskStatus,
  DocumentTaskType,
  ResolvedEntities,
} from "./document-task-types";

const TASK_COLUMNS =
  "id, tenant_id, created_by, chat_session_id, task_type, status, slots, resolved_entities, parent_task_id, result_entity_type, result_entity_id, turn_count, last_error, created_at, updated_at";

export type InsertAiTaskInput = {
  tenantId: string;
  createdBy: string;
  chatSessionId?: string | null;
  taskType: DocumentTaskType;
  slots?: DocumentTaskSlots;
  resolvedEntities?: ResolvedEntities;
  parentTaskId?: string | null;
};

export async function insertAiTask(
  supabase: SupabaseClient,
  input: InsertAiTaskInput
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("ai_tasks")
    .insert({
      tenant_id: input.tenantId,
      created_by: input.createdBy,
      chat_session_id: input.chatSessionId ?? null,
      task_type: input.taskType,
      status: "collecting",
      slots: input.slots ?? {},
      resolved_entities: input.resolvedEntities ?? {},
      parent_task_id: input.parentTaskId ?? null,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
  return { ok: true, id: data.id as string };
}

export async function getAiTaskById(
  supabase: SupabaseClient,
  taskId: string
): Promise<AiTaskRow | null> {
  const { data, error } = await supabase.from("ai_tasks").select(TASK_COLUMNS).eq("id", taskId).maybeSingle();
  if (error || !data) return null;
  return data as AiTaskRow;
}

export async function findActiveAiTaskForSession(
  supabase: SupabaseClient,
  tenantId: string,
  chatSessionId: string
): Promise<AiTaskRow | null> {
  const { data, error } = await supabase
    .from("ai_tasks")
    .select(TASK_COLUMNS)
    .eq("tenant_id", tenantId)
    .eq("chat_session_id", chatSessionId)
    .in("status", ["collecting", "confirming"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return data as AiTaskRow;
}

export async function updateAiTask(
  supabase: SupabaseClient,
  taskId: string,
  patch: {
    status?: DocumentTaskStatus;
    slots?: DocumentTaskSlots;
    resolvedEntities?: ResolvedEntities;
    resultEntityType?: string | null;
    resultEntityId?: string | null;
    turnCount?: number;
    lastError?: string | null;
  }
): Promise<boolean> {
  const updates: Record<string, unknown> = {};
  if (patch.status != null) updates.status = patch.status;
  if (patch.slots != null) updates.slots = patch.slots;
  if (patch.resolvedEntities != null) updates.resolved_entities = patch.resolvedEntities;
  if (patch.resultEntityType !== undefined) updates.result_entity_type = patch.resultEntityType;
  if (patch.resultEntityId !== undefined) updates.result_entity_id = patch.resultEntityId;
  if (patch.turnCount != null) updates.turn_count = patch.turnCount;
  if (patch.lastError !== undefined) updates.last_error = patch.lastError;

  const { error } = await supabase.from("ai_tasks").update(updates).eq("id", taskId);
  return !error;
}

export async function inheritSlotsFromParentTask(
  supabase: SupabaseClient,
  parentTaskId: string
): Promise<{ slots: DocumentTaskSlots; resolved: ResolvedEntities } | null> {
  const parent = await getAiTaskById(supabase, parentTaskId);
  if (!parent || parent.status !== "completed") return null;

  const slots: DocumentTaskSlots = { ...(parent.slots ?? {}) };
  const resolved: ResolvedEntities = { ...(parent.resolved_entities ?? {}) };

  if (parent.task_type === "offer" && parent.result_entity_id) {
    resolved.offer_id = parent.result_entity_id;
    const num = await loadOfferNumber(supabase, parent.result_entity_id);
    if (num) {
      resolved.offer_number = num;
      slots.offer_number = num;
    }
  }
  if (parent.task_type === "order" && parent.result_entity_id) {
    resolved.order_id = parent.result_entity_id;
    const num = await loadOrderNumber(supabase, parent.result_entity_id);
    if (num) {
      resolved.order_number = num;
      slots.order_number = num;
    }
  }
  if (parent.task_type === "invoice" && parent.result_entity_id) {
    resolved.invoice_id = parent.result_entity_id;
    const num = await loadInvoiceNumber(supabase, parent.result_entity_id);
    if (num) {
      resolved.invoice_number = num;
      slots.invoice_number = num;
    }
  }

  return { slots, resolved };
}

async function loadOfferNumber(supabase: SupabaseClient, id: string): Promise<string | null> {
  const { data } = await supabase.schema("finance").from("offers").select("offer_number").eq("id", id).maybeSingle();
  return (data?.offer_number as string) ?? null;
}

async function loadOrderNumber(supabase: SupabaseClient, id: string): Promise<string | null> {
  const { data } = await supabase.schema("finance").from("orders").select("order_number").eq("id", id).maybeSingle();
  return (data?.order_number as string) ?? null;
}

async function loadInvoiceNumber(supabase: SupabaseClient, id: string): Promise<string | null> {
  const { data } = await supabase.schema("finance").from("invoices").select("invoice_number").eq("id", id).maybeSingle();
  return (data?.invoice_number as string) ?? null;
}

export async function loadOfferItemsIntoSlots(
  supabase: SupabaseClient,
  offerId: string
): Promise<DocumentTaskSlots["line_items"]> {
  const { data } = await supabase
    .schema("finance")
    .from("offer_items")
    .select("title, description, quantity, unit, unit_price_minor")
    .eq("offer_id", offerId)
    .order("position", { ascending: true });

  if (!data?.length) return [];
  return data.map((row) => ({
    description: String(row.description ?? row.title ?? "Position"),
    quantity: Number(row.quantity ?? 1),
    unit: (row.unit as string) ?? undefined,
    unit_price_net: Number(row.unit_price_minor ?? 0) / 100,
    tax_rate_bps: 1900,
  }));
}

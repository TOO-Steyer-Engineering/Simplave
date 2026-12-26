/**
 * Datenzugriff fuer public.ai_drafts. Verwendet IMMER den RLS-gebundenen
 * Session-Client, damit Mandanten-Isolation automatisch greift.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type AiDraftScope = "dunning" | "project_risk" | "document_task";
export type AiDraftStatus = "pending" | "approved" | "rejected";

export type AiDraftRow = {
  id: string;
  tenant_id: string;
  scope: AiDraftScope;
  entity_id: string | null;
  input_snapshot: unknown;
  output: string;
  model: string | null;
  status: AiDraftStatus;
  created_by: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
};

const DRAFT_COLUMNS =
  "id, tenant_id, scope, entity_id, input_snapshot, output, model, status, created_by, reviewed_by, reviewed_at, created_at, updated_at";

export type InsertAiDraftInput = {
  tenantId: string;
  scope: AiDraftScope;
  entityId: string | null;
  inputSnapshot: unknown;
  output: string;
  model: string | null;
  createdBy: string;
};

export async function insertAiDraft(
  supabase: SupabaseClient,
  input: InsertAiDraftInput
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const { data, error } = await supabase
    .from("ai_drafts")
    .insert({
      tenant_id: input.tenantId,
      scope: input.scope,
      entity_id: input.entityId,
      input_snapshot: input.inputSnapshot ?? {},
      output: input.output,
      model: input.model,
      status: "pending",
      created_by: input.createdBy,
    })
    .select("id")
    .single();

  if (error || !data) return { ok: false, error: error?.message ?? "insert_failed" };
  return { ok: true, id: data.id as string };
}

export async function listAiDrafts(
  supabase: SupabaseClient,
  tenantId: string,
  filters: { scope?: AiDraftScope; status?: AiDraftStatus; limit?: number } = {}
): Promise<AiDraftRow[]> {
  let query = supabase
    .from("ai_drafts")
    .select(DRAFT_COLUMNS)
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false })
    .limit(Math.min(filters.limit ?? 50, 200));

  if (filters.scope) query = query.eq("scope", filters.scope);
  if (filters.status) query = query.eq("status", filters.status);

  const { data, error } = await query;
  if (error || !data) return [];
  return data as AiDraftRow[];
}

export async function updateAiDraftStatus(
  supabase: SupabaseClient,
  draftId: string,
  status: Exclude<AiDraftStatus, "pending">,
  reviewerId: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase
    .from("ai_drafts")
    .update({
      status,
      reviewed_by: reviewerId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", draftId);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

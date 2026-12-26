/**
 * P2.8: Acknowledgement Campaigns & Operational Follow-up
 * Spec: p2_8_review_workflow_acknowledgement_campaigns_exception_handling
 *
 * Baut auf Reminder-/Notification-/Operational-Patterns auf.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type CampaignStatus = "pending" | "acknowledged" | "in_progress" | "resolved";

export type AcknowledgementCampaignRecord = {
  id: string;
  tenantId: string;
  linkedSnapshotId: string | null;
  status: CampaignStatus;
  createdBy: string | null;
  createdAt: string;
  resolvedAt: string | null;
  note: string | null;
  triggerReason: string | null;
};

/** Erstellt eine Follow-up-Kampagne für problematische Compliance-Lage */
export async function createAcknowledgementCampaign(
  supabase: SupabaseClient,
  tenantId: string,
  params: {
    linkedSnapshotId?: string | null;
    createdBy?: string | null;
    triggerReason?: string | null;
    note?: string | null;
  }
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_acknowledgement_campaigns")
    .insert({
      tenant_id: tenantId,
      linked_snapshot_id: params.linkedSnapshotId ?? null,
      status: "pending",
      created_by: params.createdBy ?? null,
      trigger_reason: params.triggerReason ?? null,
      note: params.note ?? null,
    })
    .select("id")
    .single();

  if (error) return null;
  return data?.id ?? null;
}

/** Aktualisiert Campaign-Status */
export async function updateCampaignStatus(
  supabase: SupabaseClient,
  campaignId: string,
  tenantId: string,
  newStatus: CampaignStatus,
  note?: string | null
): Promise<boolean> {
  const payload: Record<string, unknown> = { status: newStatus };
  if (newStatus === "resolved") {
    payload.resolved_at = new Date().toISOString();
  }
  if (note != null) payload.note = note;

  const { error } = await supabase
    .schema("legal")
    .from("legal_acknowledgement_campaigns")
    .update(payload)
    .eq("id", campaignId)
    .eq("tenant_id", tenantId);

  return !error;
}

/** Holt Kampagnen für einen Tenant */
export async function getAcknowledgementCampaigns(
  supabase: SupabaseClient,
  tenantId: string,
  options?: { status?: CampaignStatus; limit?: number }
): Promise<AcknowledgementCampaignRecord[]> {
  let q = supabase
    .schema("legal")
    .from("legal_acknowledgement_campaigns")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("created_at", { ascending: false });

  if (options?.status) {
    q = q.eq("status", options.status);
  }
  if (options?.limit) {
    q = q.limit(options.limit);
  }

  const { data, error } = await q;

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    tenantId: row.tenant_id,
    linkedSnapshotId: row.linked_snapshot_id ?? null,
    status: (row.status as CampaignStatus) ?? "pending",
    createdBy: row.created_by ?? null,
    createdAt: row.created_at ?? "",
    resolvedAt: row.resolved_at ?? null,
    note: row.note ?? null,
    triggerReason: row.trigger_reason ?? null,
  }));
}

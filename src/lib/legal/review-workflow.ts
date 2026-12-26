/**
 * P2.8: Snapshot Review Workflow
 * Spec: p2_8_review_workflow_acknowledgement_campaigns_exception_handling
 *
 * Review-Status und -Metadaten logisch getrennt vom Snapshot-Nachweis.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type SnapshotReviewStatus = "open" | "reviewed" | "confirmed" | "escalated";

export type SnapshotReviewRecord = {
  id: string;
  snapshotId: string;
  tenantId: string;
  reviewStatus: SnapshotReviewStatus;
  reviewedBy: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  reviewDecision: string | null;
  createdAt: string;
  updatedAt: string;
};

const VALID_TRANSITIONS: Record<SnapshotReviewStatus, SnapshotReviewStatus[]> = {
  open: ["reviewed", "confirmed", "escalated"],
  reviewed: ["confirmed", "escalated", "open"],
  confirmed: ["escalated", "open"],
  escalated: ["open", "reviewed", "confirmed"],
};

/** Erstellt initialen Review-Eintrag für einen neuen Snapshot */
export async function createInitialSnapshotReview(
  supabase: SupabaseClient,
  snapshotId: string,
  tenantId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_snapshot_reviews")
    .insert({
      snapshot_id: snapshotId,
      tenant_id: tenantId,
      review_status: "open",
    })
    .select("id")
    .single();

  if (error) return null;
  return data?.id ?? null;
}

/** Prüft ob ein Statusübergang erlaubt ist */
export function isAllowedTransition(
  from: SnapshotReviewStatus,
  to: SnapshotReviewStatus
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Führt Review-Statusübergang durch und schreibt Audit-Event */
export async function transitionSnapshotReview(
  supabase: SupabaseClient,
  reviewId: string,
  tenantId: string,
  newStatus: SnapshotReviewStatus,
  performedBy: string,
  note?: string | null,
  reviewDecision?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: review, error: fetchErr } = await supabase
    .schema("legal")
    .from("legal_snapshot_reviews")
    .select("id, review_status")
    .eq("id", reviewId)
    .eq("tenant_id", tenantId)
    .single();

  if (fetchErr || !review) return { ok: false, error: "review_not_found" };

  const fromStatus = (review.review_status as SnapshotReviewStatus) ?? "open";
  if (!isAllowedTransition(fromStatus, newStatus)) {
    return { ok: false, error: "invalid_transition" };
  }

  const now = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    review_status: newStatus,
    updated_at: now,
  };
  if (newStatus !== "open") {
    updatePayload.reviewed_by = performedBy;
    updatePayload.reviewed_at = now;
    if (note != null) updatePayload.review_note = note;
    if (reviewDecision != null) updatePayload.review_decision = reviewDecision;
  }

  const { error: updateErr } = await supabase
    .schema("legal")
    .from("legal_snapshot_reviews")
    .update(updatePayload)
    .eq("id", reviewId)
    .eq("tenant_id", tenantId);

  if (updateErr) return { ok: false, error: "update_failed" };

  await supabase.schema("legal").from("legal_snapshot_review_events").insert({
    snapshot_review_id: reviewId,
    tenant_id: tenantId,
    from_status: fromStatus,
    to_status: newStatus,
    performed_by: performedBy,
    performed_at: now,
    note: note ?? null,
  });

  return { ok: true };
}

/** Holt Review-Eintrag für einen Snapshot */
export async function getSnapshotReview(
  supabase: SupabaseClient,
  snapshotId: string,
  tenantId: string
): Promise<SnapshotReviewRecord | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_snapshot_reviews")
    .select("*")
    .eq("snapshot_id", snapshotId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    snapshotId: data.snapshot_id,
    tenantId: data.tenant_id,
    reviewStatus: (data.review_status as SnapshotReviewStatus) ?? "open",
    reviewedBy: data.reviewed_by ?? null,
    reviewedAt: data.reviewed_at ?? null,
    reviewNote: data.review_note ?? null,
    reviewDecision: data.review_decision ?? null,
    createdAt: data.created_at ?? "",
    updatedAt: data.updated_at ?? "",
  };
}

/** Holt Review-IDs für mehrere Snapshots (Batch) */
export async function getSnapshotReviewsForSnapshots(
  supabase: SupabaseClient,
  snapshotIds: string[],
  tenantId: string
): Promise<Map<string, SnapshotReviewRecord>> {
  if (snapshotIds.length === 0) return new Map();

  const { data, error } = await supabase
    .schema("legal")
    .from("legal_snapshot_reviews")
    .select("*")
    .eq("tenant_id", tenantId)
    .in("snapshot_id", snapshotIds);

  if (error || !data) return new Map();

  const map = new Map<string, SnapshotReviewRecord>();
  for (const row of data) {
    map.set(row.snapshot_id, {
      id: row.id,
      snapshotId: row.snapshot_id,
      tenantId: row.tenant_id,
      reviewStatus: (row.review_status as SnapshotReviewStatus) ?? "open",
      reviewedBy: row.reviewed_by ?? null,
      reviewedAt: row.reviewed_at ?? null,
      reviewNote: row.review_note ?? null,
      reviewDecision: row.review_decision ?? null,
      createdAt: row.created_at ?? "",
      updatedAt: row.updated_at ?? "",
    });
  }
  return map;
}

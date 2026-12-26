/**
 * P2.10: SLA & Due-Date Model
 * Spec: p2_10_sla_escalation_governance_auto_closure_controls
 *
 * Fristgesteuerte Bearbeitungsregeln. SLA logisch von Resolution getrennt.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type SlaStatus = "on_track" | "approaching_due" | "overdue" | "governance_escalated";

export type SlaRecord = {
  id: string;
  resolutionId: string;
  tenantId: string;
  targetReviewAt: string | null;
  targetResolutionAt: string | null;
  overdueSince: string | null;
  slaStatus: SlaStatus;
  governanceEscalatedAt: string | null;
  governanceEscalationLevel: number;
  eligibleForAutoClosure: boolean;
  autoClosedAt: string | null;
  autoClosureReason: string | null;
  autoClosureDisabledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Standard-Fristen in Tagen */
export const DEFAULT_REVIEW_DAYS = 7;
export const DEFAULT_RESOLUTION_DAYS = 14;
export const APPROACHING_DUE_DAYS = 2;

/** Berechnet target_review_at und target_resolution_at aus created_at */
export function computeTargetDates(createdAt: Date): {
  targetReviewAt: Date;
  targetResolutionAt: Date;
} {
  const targetReviewAt = new Date(createdAt);
  targetReviewAt.setDate(targetReviewAt.getDate() + DEFAULT_REVIEW_DAYS);
  const targetResolutionAt = new Date(createdAt);
  targetResolutionAt.setDate(targetResolutionAt.getDate() + DEFAULT_RESOLUTION_DAYS);
  return { targetReviewAt, targetResolutionAt };
}

/** Prüft ob Frist approaching_due (innerhalb APPROACHING_DUE_DAYS) */
export function isApproachingDue(targetDate: Date | null, now: Date): boolean {
  if (!targetDate) return false;
  const diff = targetDate.getTime() - now.getTime();
  const daysUntil = diff / (24 * 60 * 60 * 1000);
  return daysUntil >= 0 && daysUntil <= APPROACHING_DUE_DAYS;
}

/** Prüft ob Frist overdue */
export function isOverdue(targetDate: Date | null, now: Date): boolean {
  if (!targetDate) return false;
  return now > targetDate;
}

/** Erstellt oder holt SLA für eine Resolution */
export async function getOrCreateSla(
  supabase: SupabaseClient,
  resolutionId: string,
  tenantId: string,
  resolutionCreatedAt: string
): Promise<SlaRecord | null> {
  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .select("*")
    .eq("resolution_id", resolutionId)
    .eq("tenant_id", tenantId)
    .maybeSingle();

  if (existing) return mapRow(existing);

  const { targetReviewAt, targetResolutionAt } = computeTargetDates(new Date(resolutionCreatedAt));
  const { data: inserted, error } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .insert({
      resolution_id: resolutionId,
      tenant_id: tenantId,
      target_review_at: targetReviewAt.toISOString(),
      target_resolution_at: targetResolutionAt.toISOString(),
      sla_status: "on_track",
    })
    .select("*")
    .single();

  if (error || !inserted) return null;
  return mapRow(inserted);
}

/** Holt SLA für Resolutionen (Batch) */
export async function getSlaForResolutions(
  supabase: SupabaseClient,
  tenantId: string,
  resolutionIds: string[]
): Promise<Map<string, SlaRecord>> {
  if (resolutionIds.length === 0) return new Map();
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .select("*")
    .eq("tenant_id", tenantId)
    .in("resolution_id", resolutionIds);

  if (error || !data) return new Map();
  const map = new Map<string, SlaRecord>();
  for (const row of data) {
    map.set(row.resolution_id as string, mapRow(row as Record<string, unknown>));
  }
  return map;
}

/** Aktualisiert SLA-Status */
export async function updateSlaStatus(
  supabase: SupabaseClient,
  slaId: string,
  tenantId: string,
  newStatus: SlaStatus,
  overdueSince?: string | null
): Promise<boolean> {
  const payload: Record<string, unknown> = {
    sla_status: newStatus,
    updated_at: new Date().toISOString(),
  };
  if (overdueSince != null) payload.overdue_since = overdueSince;

  const { error } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .update(payload)
    .eq("id", slaId)
    .eq("tenant_id", tenantId);

  return !error;
}

/** Schreibt SLA-Event */
export async function recordSlaEvent(
  supabase: SupabaseClient,
  slaId: string,
  tenantId: string,
  eventType: string,
  fromStatus?: string | null,
  toStatus?: string | null,
  reason?: string | null
): Promise<void> {
  await supabase.schema("legal").from("legal_compliance_sla_events").insert({
    sla_id: slaId,
    tenant_id: tenantId,
    event_type: eventType,
    from_status: fromStatus ?? null,
    to_status: toStatus ?? null,
    reason: reason ?? null,
  });
}

function mapRow(row: Record<string, unknown>): SlaRecord {
  return {
    id: row.id as string,
    resolutionId: row.resolution_id as string,
    tenantId: row.tenant_id as string,
    targetReviewAt: (row.target_review_at as string) ?? null,
    targetResolutionAt: (row.target_resolution_at as string) ?? null,
    overdueSince: (row.overdue_since as string) ?? null,
    slaStatus: (row.sla_status as SlaStatus) ?? "on_track",
    governanceEscalatedAt: (row.governance_escalated_at as string) ?? null,
    governanceEscalationLevel: (row.governance_escalation_level as number) ?? 0,
    eligibleForAutoClosure: (row.eligible_for_auto_closure as boolean) ?? false,
    autoClosedAt: (row.auto_closed_at as string) ?? null,
    autoClosureReason: (row.auto_closure_reason as string) ?? null,
    autoClosureDisabledAt: (row.auto_closure_disabled_at as string) ?? null,
    createdAt: (row.created_at as string) ?? "",
    updatedAt: (row.updated_at as string) ?? "",
  };
}

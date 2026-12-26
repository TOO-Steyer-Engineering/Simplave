/**
 * P2.10: Overdue Detection & Governance Escalation
 * Spec: p2_10_sla_escalation_governance_auto_closure_controls
 *
 * Governance-Eskalation für überfällige Fälle. Baut auf Notification-Patterns auf.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { SlaRecord, SlaStatus } from "./sla-model";
import {
  isApproachingDue,
  isOverdue,
  updateSlaStatus,
  recordSlaEvent,
} from "./sla-model";

/** Prüft SLA und aktualisiert Status (approaching_due, overdue) */
export async function evaluateSlaStatus(
  supabase: SupabaseClient,
  sla: SlaRecord,
  now: Date
): Promise<{ updated: boolean; newStatus: SlaStatus }> {
  if (sla.slaStatus === "governance_escalated" || sla.autoClosedAt) {
    return { updated: false, newStatus: sla.slaStatus };
  }

  const targetResolution = sla.targetResolutionAt ? new Date(sla.targetResolutionAt) : null;
  const targetReview = sla.targetReviewAt ? new Date(sla.targetReviewAt) : null;

  if (isOverdue(targetResolution ?? targetReview, now)) {
    if (sla.slaStatus !== "overdue") {
      await updateSlaStatus(
        supabase,
        sla.id,
        sla.tenantId,
        "overdue",
        now.toISOString()
      );
      await recordSlaEvent(
        supabase,
        sla.id,
        sla.tenantId,
        "overdue",
        sla.slaStatus,
        "overdue"
      );
      return { updated: true, newStatus: "overdue" };
    }
    return { updated: false, newStatus: "overdue" };
  }

  if (isApproachingDue(targetResolution ?? targetReview, now)) {
    if (sla.slaStatus === "on_track") {
      await updateSlaStatus(supabase, sla.id, sla.tenantId, "approaching_due");
      await recordSlaEvent(
        supabase,
        sla.id,
        sla.tenantId,
        "sla_set",
        "on_track",
        "approaching_due"
      );
      return { updated: true, newStatus: "approaching_due" };
    }
    return { updated: false, newStatus: sla.slaStatus };
  }

  return { updated: false, newStatus: sla.slaStatus };
}

/** Führt Governance-Eskalation durch (nur einmal pro SLA) */
export async function escalateGovernance(
  supabase: SupabaseClient,
  slaId: string,
  tenantId: string,
  level: number
): Promise<boolean> {
  const { data: sla, error: fetchErr } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .select("id, governance_escalated_at")
    .eq("id", slaId)
    .eq("tenant_id", tenantId)
    .single();

  if (fetchErr || !sla) return false;
  if (sla.governance_escalated_at) return false; /* Doppelte Eskalation verhindern */

  const now = new Date().toISOString();
  const { error: updateErr } = await supabase
    .schema("legal")
    .from("legal_compliance_sla")
    .update({
      sla_status: "governance_escalated",
      governance_escalated_at: now,
      governance_escalation_level: level,
      updated_at: now,
    })
    .eq("id", slaId)
    .eq("tenant_id", tenantId);

  if (updateErr) return false;

  await recordSlaEvent(
    supabase,
    slaId,
    tenantId,
    "governance_escalated",
    null,
    "governance_escalated",
    `level_${level}`
  );
  return true;
}

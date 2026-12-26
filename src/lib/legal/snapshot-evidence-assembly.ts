/**
 * P2.7: Snapshot Resolution & Evidence Assembly
 * Spec: p2_7_exportable_compliance_evidence_snapshots_audit_delivery
 *
 * Zentrale Zusammenstellung von Compliance-Nachweisen für Audit-Delivery.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ComplianceReport } from "./compliance-reporting";
import type { EffectivenessMetrics } from "./effectiveness-analytics";
import type { TenantHealthTrends } from "./tenant-health-trends";

export type ComplianceEvidenceSnapshotPayload = {
  /** Zeitpunkt der Erstellung (ISO) */
  snapshotAt: string;
  /** Zeitfenster in Tagen (7, 30, 90) */
  sourceTimeWindowDays: number;
  /** Compliance-Kernmetriken */
  compliance: ComplianceReport;
  /** Effectiveness-Zusammenfassung (Korrelation, keine Kausalität) */
  effectiveness: {
    remindersSent: number;
    remindersFollowedByAcceptance: number;
    acceptanceAfterReminderRate: number | null;
    hasInsufficientHistory: boolean;
  };
  /** Trend-Zusammenfassung */
  trends: {
    acceptancesInWindow: number;
    remindersSentInWindow: number;
    currentAdoptionRate: number;
    currentPending: number;
    hasInsufficientHistory: boolean;
  };
  /** Audit-Hinweise */
  auditNotes: string[];
};

export type ComplianceEvidenceSnapshotMetadata = {
  createdBy: string | null;
  generationTrigger: "manual" | "scheduled";
  /** Grenzen der Snapshot-Aussage */
  limitations?: string[];
};

/** Stellt einen vollständigen Compliance Evidence Snapshot zusammen */
export async function assembleComplianceEvidenceSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  createdBy: string | null,
  sourceTimeWindowDays: 7 | 30 | 90,
  generationTrigger: "manual" | "scheduled" = "manual"
): Promise<{
  payload: ComplianceEvidenceSnapshotPayload;
  metadata: ComplianceEvidenceSnapshotMetadata;
}> {
  const [getComplianceReport, getEffectivenessMetrics, getTenantHealthTrends] = await Promise.all([
    import("./compliance-reporting").then((m) => m.getComplianceReport),
    import("./effectiveness-analytics").then((m) => m.getEffectivenessMetrics),
    import("./tenant-health-trends").then((m) => m.getTenantHealthTrends),
  ]);

  const [compliance, effectiveness, trends] = await Promise.all([
    getComplianceReport(supabase, tenantId),
    getEffectivenessMetrics(supabase, tenantId, sourceTimeWindowDays),
    getTenantHealthTrends(supabase, tenantId, sourceTimeWindowDays),
  ]);

  const auditNotes: string[] = [];
  if (effectiveness.hasInsufficientHistory || trends.hasInsufficientHistory) {
    auditNotes.push("partial_data_or_insufficient_history");
  }
  if (effectiveness.acceptanceAfterReminderRate != null) {
    auditNotes.push("acceptance_after_reminder_is_correlation_not_causation");
  }

  const payload: ComplianceEvidenceSnapshotPayload = {
    snapshotAt: new Date().toISOString(),
    sourceTimeWindowDays,
    compliance,
    effectiveness: {
      remindersSent: effectiveness.remindersSent,
      remindersFollowedByAcceptance: effectiveness.remindersFollowedByAcceptance,
      acceptanceAfterReminderRate: effectiveness.acceptanceAfterReminderRate,
      hasInsufficientHistory: effectiveness.hasInsufficientHistory,
    },
    trends: {
      acceptancesInWindow: trends.acceptancesInWindow,
      remindersSentInWindow: trends.remindersSentInWindow,
      currentAdoptionRate: trends.currentAdoptionRate,
      currentPending: trends.currentPending,
      hasInsufficientHistory: trends.hasInsufficientHistory,
    },
    auditNotes,
  };

  const limitations: string[] = [];
  if (effectiveness.hasInsufficientHistory) limitations.push("insufficient_history");
  if (trends.hasInsufficientHistory) limitations.push("trend_insufficient_history");
  if (compliance.criticalComplianceFlags.length > 0) {
    limitations.push("critical_flags_present");
  }

  const metadata: ComplianceEvidenceSnapshotMetadata = {
    createdBy,
    generationTrigger,
    limitations: limitations.length > 0 ? limitations : undefined,
  };

  return { payload, metadata };
}

/** Persistiert einen Snapshot in der Datenbank */
export async function persistComplianceEvidenceSnapshot(
  supabase: SupabaseClient,
  tenantId: string,
  payload: ComplianceEvidenceSnapshotPayload,
  metadata: ComplianceEvidenceSnapshotMetadata,
  sourceTimeWindowDays: number,
  generationTrigger: string
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_evidence_snapshots")
    .insert({
      tenant_id: tenantId,
      created_by: metadata.createdBy,
      source_time_window_days: sourceTimeWindowDays,
      generation_trigger: generationTrigger,
      snapshot_payload: payload,
      metadata,
    })
    .select("id")
    .single();

  if (error) return null;
  return data?.id ?? null;
}

/**
 * P2.8: Exception Handling – dokumentierte Sonderfälle
 * Spec: p2_8_review_workflow_acknowledgement_campaigns_exception_handling
 *
 * Exceptions semantisch getrennt von normaler Compliance-Lage.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ExceptionType =
  | "documented_special_case"
  | "business_exception"
  | "temporary_operational_state";

export type ComplianceExceptionRecord = {
  id: string;
  tenantId: string;
  exceptionType: ExceptionType;
  reason: string;
  decidedBy: string;
  decidedAt: string;
  expiresAt: string | null;
  linkedSnapshotId: string | null;
  note: string | null;
  createdAt: string;
};

/** Erstellt eine dokumentierte Exception */
export async function createComplianceException(
  supabase: SupabaseClient,
  tenantId: string,
  params: {
    exceptionType: ExceptionType;
    reason: string;
    decidedBy: string;
    expiresAt?: string | null;
    linkedSnapshotId?: string | null;
    note?: string | null;
  }
): Promise<string | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_exceptions")
    .insert({
      tenant_id: tenantId,
      exception_type: params.exceptionType,
      reason: params.reason,
      decided_by: params.decidedBy,
      expires_at: params.expiresAt ?? null,
      linked_snapshot_id: params.linkedSnapshotId ?? null,
      note: params.note ?? null,
    })
    .select("id")
    .single();

  if (error) return null;
  return data?.id ?? null;
}

/** Holt Exceptions für einen Tenant */
export async function getComplianceExceptions(
  supabase: SupabaseClient,
  tenantId: string,
  limit = 20
): Promise<ComplianceExceptionRecord[]> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_exceptions")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("decided_at", { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    tenantId: row.tenant_id,
    exceptionType: (row.exception_type as ExceptionType) ?? "documented_special_case",
    reason: row.reason ?? "",
    decidedBy: row.decided_by ?? "",
    decidedAt: row.decided_at ?? "",
    expiresAt: row.expires_at ?? null,
    linkedSnapshotId: row.linked_snapshot_id ?? null,
    note: row.note ?? null,
    createdAt: row.created_at ?? "",
  }));
}

/** Holt Exceptions für einen Snapshot */
export async function getExceptionsForSnapshot(
  supabase: SupabaseClient,
  snapshotId: string,
  tenantId: string
): Promise<ComplianceExceptionRecord[]> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_exceptions")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("linked_snapshot_id", snapshotId)
    .order("decided_at", { ascending: false });

  if (error || !data) return [];

  return data.map((row) => ({
    id: row.id,
    tenantId: row.tenant_id,
    exceptionType: (row.exception_type as ExceptionType) ?? "documented_special_case",
    reason: row.reason ?? "",
    decidedBy: row.decided_by ?? "",
    decidedAt: row.decided_at ?? "",
    expiresAt: row.expires_at ?? null,
    linkedSnapshotId: row.linked_snapshot_id ?? null,
    note: row.note ?? null,
    createdAt: row.created_at ?? "",
  }));
}

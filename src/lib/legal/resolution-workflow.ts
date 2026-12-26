/**
 * P2.9: Resolution Workflow – formalisierter Auflösungsworkflow
 * Spec: p2_9_approval_policies_resolution_workflow_compliance_closure
 *
 * Resolution-Status logisch von Snapshot, Review, Exception getrennt.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ResolutionStatus =
  | "open"
  | "in_review"
  | "confirmed"
  | "exception_granted"
  | "rejected"
  | "closed";

export type CaseType = "snapshot_review" | "exception" | "campaign";

export type ResolutionRecord = {
  id: string;
  tenantId: string;
  caseType: CaseType;
  caseId: string;
  resolutionStatus: ResolutionStatus;
  closedAt: string | null;
  closedBy: string | null;
  closureReason: string | null;
  createdAt: string;
  updatedAt: string;
};

const VALID_TRANSITIONS: Record<ResolutionStatus, ResolutionStatus[]> = {
  open: ["in_review", "confirmed", "exception_granted", "rejected", "closed"],
  in_review: ["confirmed", "exception_granted", "rejected", "closed"],
  confirmed: ["closed"],
  exception_granted: ["closed"],
  rejected: ["open"],
  closed: ["open"],
};

/** Prüft ob Statusübergang erlaubt ist */
export function isAllowedResolutionTransition(
  from: ResolutionStatus,
  to: ResolutionStatus
): boolean {
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

/** Erstellt oder holt Resolution für einen Fall */
export async function getOrCreateResolution(
  supabase: SupabaseClient,
  tenantId: string,
  caseType: CaseType,
  caseId: string,
  initialStatus: ResolutionStatus = "open"
): Promise<ResolutionRecord | null> {
  const { data: existing } = await supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("case_type", caseType)
    .eq("case_id", caseId)
    .maybeSingle();

  if (existing) {
    return mapRow(existing);
  }

  const { data: inserted, error } = await supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .insert({
      tenant_id: tenantId,
      case_type: caseType,
      case_id: caseId,
      resolution_status: initialStatus,
    })
    .select("*")
    .single();

  if (error || !inserted) return null;
  return mapRow(inserted);
}

/** Holt Resolution für einen Fall */
export async function getResolution(
  supabase: SupabaseClient,
  tenantId: string,
  caseType: CaseType,
  caseId: string
): Promise<ResolutionRecord | null> {
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("case_type", caseType)
    .eq("case_id", caseId)
    .maybeSingle();

  if (error || !data) return null;
  return mapRow(data);
}

/** Führt Resolution-Statusübergang durch und schreibt Decision-Event */
export async function transitionResolution(
  supabase: SupabaseClient,
  resolutionId: string,
  tenantId: string,
  newStatus: ResolutionStatus,
  performedBy: string,
  eventType: string,
  reason?: string | null
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { data: res, error: fetchErr } = await supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .select("id, resolution_status")
    .eq("id", resolutionId)
    .eq("tenant_id", tenantId)
    .single();

  if (fetchErr || !res) return { ok: false, error: "resolution_not_found" };

  const fromStatus = (res.resolution_status as ResolutionStatus) ?? "open";
  if (!isAllowedResolutionTransition(fromStatus, newStatus)) {
    return { ok: false, error: "invalid_transition" };
  }

  const now = new Date().toISOString();
  const updatePayload: Record<string, unknown> = {
    resolution_status: newStatus,
    updated_at: now,
  };
  if (newStatus === "closed") {
    updatePayload.closed_at = now;
    updatePayload.closed_by = performedBy;
    if (reason != null) updatePayload.closure_reason = reason;
  } else if (fromStatus === "closed" && newStatus === "open") {
    updatePayload.closed_at = null;
    updatePayload.closed_by = null;
    updatePayload.closure_reason = null;
  }

  const { error: updateErr } = await supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .update(updatePayload)
    .eq("id", resolutionId)
    .eq("tenant_id", tenantId);

  if (updateErr) return { ok: false, error: "update_failed" };

  await supabase.schema("legal").from("legal_compliance_decision_events").insert({
    resolution_id: resolutionId,
    tenant_id: tenantId,
    event_type: eventType,
    from_status: fromStatus,
    to_status: newStatus,
    performed_by: performedBy,
    performed_at: now,
    reason: reason ?? null,
  });

  return { ok: true };
}

/** Holt Resolutionen für mehrere Fälle (Batch) */
export async function getResolutionsForCases(
  supabase: SupabaseClient,
  tenantId: string,
  caseType: CaseType,
  caseIds: string[]
): Promise<Map<string, ResolutionRecord>> {
  if (caseIds.length === 0) return new Map();
  const { data, error } = await supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .select("*")
    .eq("tenant_id", tenantId)
    .eq("case_type", caseType)
    .in("case_id", caseIds);

  if (error || !data) return new Map();
  const map = new Map<string, ResolutionRecord>();
  for (const row of data) {
    map.set(row.case_id as string, mapRow(row as Record<string, unknown>));
  }
  return map;
}

/** Holt Resolutionen für einen Tenant (P2.16: excludeClosed für Query Pushdown) */
export async function getResolutionsForTenant(
  supabase: SupabaseClient,
  tenantId: string,
  options?: { status?: ResolutionStatus; limit?: number; excludeClosed?: boolean }
): Promise<ResolutionRecord[]> {
  let q = supabase
    .schema("legal")
    .from("legal_compliance_resolutions")
    .select("*")
    .eq("tenant_id", tenantId)
    .order("updated_at", { ascending: false });

  if (options?.status) {
    q = q.eq("resolution_status", options.status);
  } else if (options?.excludeClosed) {
    q = q.neq("resolution_status", "closed");
  }
  if (options?.limit) {
    q = q.limit(options.limit);
  }

  const { data, error } = await q;
  if (error || !data) return [];
  return data.map(mapRow);
}

function mapRow(row: Record<string, unknown>): ResolutionRecord {
  return {
    id: row.id as string,
    tenantId: row.tenant_id as string,
    caseType: row.case_type as CaseType,
    caseId: row.case_id as string,
    resolutionStatus: (row.resolution_status as ResolutionStatus) ?? "open",
    closedAt: (row.closed_at as string) ?? null,
    closedBy: (row.closed_by as string) ?? null,
    closureReason: (row.closure_reason as string) ?? null,
    createdAt: (row.created_at as string) ?? "",
    updatedAt: (row.updated_at as string) ?? "",
  };
}

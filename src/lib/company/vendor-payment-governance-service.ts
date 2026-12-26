/**
 * VPGH: Governance-Service für Vendor Payment Approvals.
 * Lädt persistente Approvals, löst Actor-Rollen auf, persistiert Entscheidungen.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ApprovalScope,
  ApprovalStage,
  ApprovalDecision,
  GovernanceRoleCode,
} from "./vendor-payment-governance";
import {
  getVendorPaymentGovernancePolicy,
  requiresDualApproval,
  VENDOR_PAYMENT_GOVERNANCE_ERROR_KEYS,
} from "./vendor-payment-governance";
import { hasPermission } from "@/lib/permissions/requirePermission";

export type VendorPaymentRunApprovalRecord = {
  id: string;
  tenantId: string;
  runId: string;
  exportId: string | null;
  approvalScope: ApprovalScope;
  approvalStage: ApprovalStage;
  actorUserId: string;
  actorRoleCode: string;
  decision: ApprovalDecision;
  decisionNote: string | null;
  decidedAt: string;
  createdAt: string;
};

/** Lädt Approvals für einen Run (optional gefiltert auf Export). */
export async function loadApprovalsForRun(
  supabase: SupabaseClient,
  tenantId: string,
  runId: string,
  exportId?: string | null
): Promise<VendorPaymentRunApprovalRecord[]> {
  let q = supabase
    .from("vendor_payment_run_approvals")
    .select("id, tenant_id, run_id, export_id, approval_scope, approval_stage, actor_user_id, actor_role_code, decision, decision_note, decided_at, created_at")
    .eq("tenant_id", tenantId)
    .eq("run_id", runId);
  if (exportId) {
    q = q.eq("export_id", exportId);
  }
  const { data, error } = await q.order("decided_at", { ascending: true });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({
    id: r.id,
    tenantId: r.tenant_id,
    runId: r.run_id,
    exportId: r.export_id,
    approvalScope: r.approval_scope as ApprovalScope,
    approvalStage: r.approval_stage as ApprovalStage,
    actorUserId: r.actor_user_id,
    actorRoleCode: r.actor_role_code,
    decision: r.decision as ApprovalDecision,
    decisionNote: r.decision_note,
    decidedAt: r.decided_at,
    createdAt: r.created_at,
  }));
}

/** Löst die Governance-Rollen des aktuellen Benutzers auf. */
export async function resolveActorRoleCodes(supabase: SupabaseClient): Promise<GovernanceRoleCode[]> {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth?.user?.id;
  if (!userId) return [];

  const codes: GovernanceRoleCode[] = [];

  if (await hasPermission(supabase, "finance.manage")) {
    codes.push("finance_manage");
  }
  if (await hasPermission(supabase, "finance.write")) {
    codes.push("finance_write");
  }

  const { data: roleRows } = await supabase
    .from("user_roles")
    .select("roles(name)")
    .eq("user_id", userId);

  const rows = (roleRows ?? []) as Array<{ roles: { name: string } | { name: string }[] | null }>;
  for (const r of rows) {
    const roles = r.roles;
    const name = Array.isArray(roles)
      ? roles[0]?.name?.toLowerCase() ?? ""
      : roles?.name?.toLowerCase() ?? "";
    if (name === "admin") codes.push("admin");
    else if (name === "gf") codes.push("gf");
    else if (name === "office") codes.push("office");
  }

  return [...new Set(codes)];
}

/** Persistiert eine Approval-Entscheidung und gibt (ok, error) zurück. */
export async function persistApprovalDecision(
  supabase: SupabaseClient,
  input: {
    tenantId: string;
    runId: string;
    exportId: string | null;
    approvalScope: ApprovalScope;
    approvalStage: ApprovalStage;
    actorUserId: string;
    actorRoleCode: string;
    decision: ApprovalDecision;
    decisionNote?: string | null;
  }
): Promise<{ ok: true } | { ok: false; error: string }> {
  const { error } = await supabase.from("vendor_payment_run_approvals").insert({
    tenant_id: input.tenantId,
    run_id: input.runId,
    export_id: input.exportId,
    approval_scope: input.approvalScope,
    approval_stage: input.approvalStage,
    actor_user_id: input.actorUserId,
    actor_role_code: input.actorRoleCode,
    decision: input.decision,
    decision_note: input.decisionNote?.trim() || null,
  });

  if (error) {
    if (error.message.includes("vpgm_second_approver_must_differ")) {
      return { ok: false, error: VENDOR_PAYMENT_GOVERNANCE_ERROR_KEYS.secondApproverRequired };
    }
    if (error.code === "23505") {
      return { ok: false, error: VENDOR_PAYMENT_GOVERNANCE_ERROR_KEYS.actorAlreadyApprovedStage };
    }
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

/** Prüft, ob die Approval-Kette für einen Export vollständig ist (Release erlaubt). */
export function isExportApprovalChainComplete(
  requiresDual: boolean,
  hasFirst: boolean,
  hasSecond: boolean
): boolean {
  if (requiresDual) return hasFirst && hasSecond;
  return hasFirst;
}

/** VPGH-06: Governance-Reporting-Aggregate für tenant-weite Sicht. */
export type VendorPaymentGovernanceAggregates = {
  runsWaitingFirstApproval: number;
  runsWaitingSecondApproval: number;
  runsApprovedNotReleased: number;
  runsReleasedNotSubmitted: number;
  runsWithGovernancePolicyWarnings: number;
};

/** Lädt Governance-Aggregate für einen Tenant. */
export async function getVendorPaymentGovernanceAggregates(
  supabase: SupabaseClient,
  tenantId: string
): Promise<VendorPaymentGovernanceAggregates> {
  const { data: exports } = await supabase
    .from("vendor_payment_run_exports")
    .select("id, run_id, approval_status, is_released")
    .eq("tenant_id", tenantId)
    .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared");

  const { data: approvals } = await supabase
    .from("vendor_payment_run_approvals")
    .select("run_id, export_id, approval_scope, approval_stage, decision")
    .eq("tenant_id", tenantId)
    .eq("approval_scope", "export_approval")
    .eq("decision", "approved");

  const { data: runs } = await supabase
    .from("vendor_payment_runs")
    .select("id, bank_submission_status")
    .eq("tenant_id", tenantId)
    .neq("status", "cancelled");

  const runsById = new Map((runs ?? []).map((r) => [r.id, r]));
  const approvalsByExport = new Map<string, { first: boolean; second: boolean }>();
  for (const a of approvals ?? []) {
    const key = `${a.run_id}:${a.export_id ?? ""}`;
    const prev = approvalsByExport.get(key) ?? { first: false, second: false };
    if (a.approval_stage === "first") prev.first = true;
    else if (a.approval_stage === "second") prev.second = true;
    approvalsByExport.set(key, prev);
  }

  let runsWaitingFirstApproval = 0;
  let runsWaitingSecondApproval = 0;
  let runsApprovedNotReleased = 0;
  let runsReleasedNotSubmitted = 0;

  const processedRuns = new Set<string>();
  for (const exp of exports ?? []) {
    if (exp.approval_status === "rejected") continue;
    const key = `${exp.run_id}:${exp.id}`;
    const app = approvalsByExport.get(key) ?? { first: false, second: false };
    if (exp.approval_status === "pending") {
      if (!app.first) {
        if (!processedRuns.has(exp.run_id)) {
          runsWaitingFirstApproval++;
          processedRuns.add(exp.run_id);
        }
      } else if (!app.second) {
        if (!processedRuns.has(exp.run_id)) {
          runsWaitingSecondApproval++;
          processedRuns.add(exp.run_id);
        }
      }
    } else if (exp.approval_status === "approved" && !exp.is_released) {
      if (!processedRuns.has(exp.run_id)) {
        runsApprovedNotReleased++;
        processedRuns.add(exp.run_id);
      }
    } else if (exp.approval_status === "approved" && exp.is_released) {
      const run = runsById.get(exp.run_id);
      if (run?.bank_submission_status !== "submitted_manually") {
        if (!processedRuns.has(exp.run_id)) {
          runsReleasedNotSubmitted++;
          processedRuns.add(exp.run_id);
        }
      }
    }
  }

  return {
    runsWaitingFirstApproval,
    runsWaitingSecondApproval,
    runsApprovedNotReleased,
    runsReleasedNotSubmitted,
    runsWithGovernancePolicyWarnings: 0,
  };
}

/** VPGH-06: Governance-Status pro Run für Reporting-Tabelle. */
export type VendorPaymentRunGovernanceRowInfo = {
  governanceStatus:
    | "waiting_first_approval"
    | "waiting_second_approval"
    | "approved_not_released"
    | "released_not_submitted"
    | "approved_released"
    | "none";
  openApprovalStage: "first" | "second" | null;
  approvalCount: number;
  requiresDualApproval: boolean;
  blockerHint: string | null;
};

/** VPGH-09: Reiner Helper für Testbarkeit – berechnet Governance-Status aus Export + Approvals + Run. */
export function computeGovernanceStatusFromExportData(input: {
  export: { approval_status: string; is_released: boolean };
  approvals: { first: boolean; second: boolean };
  run: { bankSubmissionStatus?: string };
}): VendorPaymentRunGovernanceRowInfo {
  const { export: exp, approvals: app, run } = input;
  const approvalCount = (app.first ? 1 : 0) + (app.second ? 1 : 0);
  const requiresDualApproval = true;

  let governanceStatus: VendorPaymentRunGovernanceRowInfo["governanceStatus"] = "none";
  let openApprovalStage: "first" | "second" | null = null;
  let blockerHint: string | null = null;

  if (exp.approval_status === "rejected") {
    governanceStatus = "none";
    blockerHint = "Export abgelehnt";
  } else if (exp.approval_status === "pending") {
    if (!app.first) {
      governanceStatus = "waiting_first_approval";
      openApprovalStage = "first";
      blockerHint = "1. Freigabe fehlt";
    } else if (!app.second) {
      governanceStatus = "waiting_second_approval";
      openApprovalStage = "second";
      blockerHint = "2. Freigabe fehlt";
    }
  } else if (exp.approval_status === "approved" && !exp.is_released) {
    governanceStatus = "approved_not_released";
    blockerHint = "Release ausstehend";
  } else if (exp.approval_status === "approved" && exp.is_released) {
    if (run.bankSubmissionStatus === "submitted_manually") {
      governanceStatus = "approved_released";
    } else {
      governanceStatus = "released_not_submitted";
      blockerHint = "Submission ausstehend";
    }
  }

  return {
    governanceStatus,
    openApprovalStage,
    approvalCount,
    requiresDualApproval,
    blockerHint,
  };
}

/** Ermittelt Governance-Status für Runs (ohne Actor-Kontext, für Reporting). */
export async function getGovernanceStatusForRuns(
  supabase: SupabaseClient,
  tenantId: string,
  runs: Array<{ id: string; bankAccountId: string; exportProfileCode: string | null; bankSubmissionStatus?: string }>
): Promise<Map<string, VendorPaymentRunGovernanceRowInfo>> {
  const runIds = runs.map((r) => r.id);
  const { data: exports } = await supabase
    .from("vendor_payment_run_exports")
    .select("id, run_id, approval_status, is_released")
    .eq("tenant_id", tenantId)
    .eq("export_artifact_type", "sepa_credit_transfer_pain_001_001_03_prepared")
    .in("run_id", runIds);

  const { data: approvals } = await supabase
    .from("vendor_payment_run_approvals")
    .select("run_id, export_id, approval_stage, decision")
    .eq("tenant_id", tenantId)
    .eq("approval_scope", "export_approval")
    .in("run_id", runIds);

  const approvalsByExport = new Map<string, { first: boolean; second: boolean }>();
  for (const a of approvals ?? []) {
    const key = `${a.run_id}:${a.export_id ?? ""}`;
    const prev = approvalsByExport.get(key) ?? { first: false, second: false };
    if (a.approval_stage === "first") prev.first = true;
    else if (a.approval_stage === "second") prev.second = true;
    approvalsByExport.set(key, prev);
  }

  const result = new Map<string, VendorPaymentRunGovernanceRowInfo>();
  for (const run of runs) {
    result.set(run.id, {
      governanceStatus: "none",
      openApprovalStage: null,
      approvalCount: 0,
      requiresDualApproval: true,
      blockerHint: null,
    });
  }

  for (const exp of exports ?? []) {
    const key = `${exp.run_id}:${exp.id}`;
    const app = approvalsByExport.get(key) ?? { first: false, second: false };
    const run = runs.find((r) => r.id === exp.run_id);
    if (!run) continue;

    result.set(
      exp.run_id,
      computeGovernanceStatusFromExportData({
        export: { approval_status: exp.approval_status, is_released: exp.is_released ?? false },
        approvals: app,
        run: { bankSubmissionStatus: run.bankSubmissionStatus },
      })
    );
  }

  return result;
}

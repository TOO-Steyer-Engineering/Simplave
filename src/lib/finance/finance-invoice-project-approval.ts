/**
 * FPIBAT1 — Projekt-Freigabe für kanonische Finance-Rechnungen (orthogonal zu invoice.status).
 * Rollenbasis: project_members.member_role (kein zentrales Vertreter-Modell; siehe Doku).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

/** Rollen mit Projektleitungs-/Freigabe-Nähe (repo-nah an Kalender-/Leader-Hilfen). */
export const FINANCE_INVOICE_PROJECT_APPROVAL_ELIGIBLE_MEMBER_ROLES = [
  "project_lead",
  "site_manager",
  "pl",
  "tpl",
  "bl",
] as const;

export type FinanceInvoiceProjectApprovalEligibleMemberRole =
  (typeof FINANCE_INVOICE_PROJECT_APPROVAL_ELIGIBLE_MEMBER_ROLES)[number];

export type FinanceInvoiceProjectApprovalState = "pending" | "approved" | "rejected";

const ELIGIBLE_SET = new Set<string>(FINANCE_INVOICE_PROJECT_APPROVAL_ELIGIBLE_MEMBER_ROLES);

export function isProjectApprovalEligibleMemberRole(role: string): role is FinanceInvoiceProjectApprovalEligibleMemberRole {
  return ELIGIBLE_SET.has(role);
}

export type FinanceInvoiceProjectApprovalRow = {
  id: string;
  tenant_id: string;
  invoice_id: string;
  project_id: string;
  approval_state: FinanceInvoiceProjectApprovalState;
  approval_role_basis: string;
  approved_by_user_id: string | null;
  approved_at: string | null;
  rejected_by_user_id: string | null;
  rejected_at: string | null;
  created_at: string;
  updated_at: string;
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function isApprovalState(v: unknown): v is FinanceInvoiceProjectApprovalState {
  return v === "pending" || v === "approved" || v === "rejected";
}

export function parseFinanceInvoiceProjectApprovalRow(row: unknown): FinanceInvoiceProjectApprovalRow | null {
  if (!isRecord(row)) return null;
  const id = row.id;
  const tenant_id = row.tenant_id;
  const invoice_id = row.invoice_id;
  const project_id = row.project_id;
  const approval_state = row.approval_state;
  const approval_role_basis = row.approval_role_basis;
  if (
    typeof id !== "string" ||
    typeof tenant_id !== "string" ||
    typeof invoice_id !== "string" ||
    typeof project_id !== "string" ||
    !isApprovalState(approval_state) ||
    typeof approval_role_basis !== "string"
  ) {
    return null;
  }
  const approved_by_user_id = row.approved_by_user_id;
  const rejected_by_user_id = row.rejected_by_user_id;
  const approved_at = row.approved_at;
  const rejected_at = row.rejected_at;
  const created_at = row.created_at;
  const updated_at = row.updated_at;
  if (
    (approved_by_user_id !== null && typeof approved_by_user_id !== "string") ||
    (rejected_by_user_id !== null && typeof rejected_by_user_id !== "string") ||
    (approved_at !== null && typeof approved_at !== "string") ||
    (rejected_at !== null && typeof rejected_at !== "string") ||
    typeof created_at !== "string" ||
    typeof updated_at !== "string"
  ) {
    return null;
  }
  return {
    id,
    tenant_id,
    invoice_id,
    project_id,
    approval_state,
    approval_role_basis,
    approved_by_user_id,
    approved_at,
    rejected_by_user_id,
    rejected_at,
    created_at,
    updated_at,
  };
}

/** Liefert hr_core_employees.id für auth user im Tenant, sonst null. */
export async function resolveHrEmployeeIdForUser(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string
): Promise<string | null> {
  const { data, error } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  const id = data?.id;
  return typeof id === "string" ? id : null;
}

/** True, wenn der Mitarbeiter für das Projekt eine freigabefähige Rolle hat. */
export async function userHasProjectApprovalEligibility(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string,
  employeeId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("project_members")
    .select("member_role")
    .eq("tenant_id", tenantId)
    .eq("project_id", projectId)
    .eq("employee_id", employeeId)
    .maybeSingle();
  if (error) throw error;
  const role = data?.member_role;
  return typeof role === "string" && isProjectApprovalEligibleMemberRole(role);
}

export const FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR = {
  required: "finance.invoice.projectApproval.required",
  rejected: "finance.invoice.projectApproval.rejected",
} as const;

export async function fetchFinanceInvoiceProjectApproval(
  supabase: SupabaseClient,
  invoiceId: string
): Promise<FinanceInvoiceProjectApprovalRow | null> {
  const { data, error } = await supabase
    .from("finance_invoice_project_approvals")
    .select(
      "id, tenant_id, invoice_id, project_id, approval_state, approval_role_basis, approved_by_user_id, approved_at, rejected_by_user_id, rejected_at, created_at, updated_at"
    )
    .eq("invoice_id", invoiceId)
    .maybeSingle();
  if (error) throw error;
  return parseFinanceInvoiceProjectApprovalRow(data);
}

export async function assertProjectBelongsToTenant(
  supabase: SupabaseClient,
  tenantId: string,
  projectId: string
): Promise<void> {
  const { data, error } = await supabase
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  if (error) throw error;
  if (!data?.id) {
    throw new Error("PROJECT_INVALID");
  }
}

/**
 * Prüft Send/Issue-Gate: bei gesetztem project_id muss approval_state === approved.
 */
export function assertProjectApprovalAllowsExternalBinding(
  projectId: string | null | undefined,
  approval: FinanceInvoiceProjectApprovalRow | null
): void {
  if (projectId == null || projectId === "") {
    return;
  }
  if (approval == null) {
    throw new Error(FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR.required);
  }
  if (approval.approval_state === "rejected") {
    throw new Error(FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR.rejected);
  }
  if (approval.approval_state !== "approved") {
    throw new Error(FINANCE_INVOICE_PROJECT_APPROVAL_GATE_ERROR.required);
  }
}

/**
 * Tenant-weite KPI-Hinweise für das Projects-Dashboard — kanonische Tabellen, keine zweite Forecast-Wahrheit.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ProjectsHubDashboardKpis = {
  /** Offene Meilensteine mit Fälligkeit vor heute (UTC-Datum). */
  overdueOpenMilestones: number;
  /** Ausstehende Rechnungs-Freigaben auf Projektachse (finance_invoice_project_approvals). */
  pendingInvoiceApprovals: number;
};

export async function loadProjectsHubDashboardKpis(
  supabase: SupabaseClient,
  tenantId: string
): Promise<ProjectsHubDashboardKpis> {
  const today = new Date().toISOString().slice(0, 10);
  const [mRes, aRes] = await Promise.all([
    supabase
      .from("project_milestones")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .is("completed_at", null)
      .not("due_date", "is", null)
      .lt("due_date", today),
    supabase
      .from("finance_invoice_project_approvals")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("approval_state", "pending"),
  ]);

  return {
    overdueOpenMilestones: mRes.error ? 0 : mRes.count ?? 0,
    pendingInvoiceApprovals: aRes.error ? 0 : aRes.count ?? 0,
  };
}

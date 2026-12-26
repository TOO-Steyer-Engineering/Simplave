/**
 * P2.10: SLA, Governance & Auto-Closure Job
 * Spec: p2_10_sla_escalation_governance_auto_closure_controls
 *
 * Serverseitige Ausführung für Due-Date-Berechnung, Governance-Eskalation.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getOrCreateSla, getSlaForResolutions } from "./sla-model";
import { evaluateSlaStatus, escalateGovernance } from "./governance-escalation";
import { getResolutionsForTenant } from "./resolution-workflow";
import { createLegalRuntimeNotifications, hasRecentLegalRuntimeNotification } from "./notifications";

export type SlaGovernanceJobResult = {
  tenantId: string;
  resolutionsChecked: number;
  slaUpdated: number;
  escalationsTriggered: number;
  errors: string[];
};

/** Führt SLA-/Governance-Auswertung für einen Tenant durch */
export async function runSlaGovernanceCheckForTenant(
  supabase: SupabaseClient,
  tenantId: string
): Promise<SlaGovernanceJobResult> {
  const result: SlaGovernanceJobResult = {
    tenantId,
    resolutionsChecked: 0,
    slaUpdated: 0,
    escalationsTriggered: 0,
    errors: [],
  };

  const resolutions = await getResolutionsForTenant(supabase, tenantId, { limit: 100 });
  const openResolutions = resolutions.filter(
    (r) => r.resolutionStatus === "open" || r.resolutionStatus === "in_review"
  );

  result.resolutionsChecked = openResolutions.length;
  const now = new Date();

  for (const res of openResolutions) {
    try {
      const resolutionRow = await supabase
        .schema("legal")
        .from("legal_compliance_resolutions")
        .select("created_at")
        .eq("id", res.id)
        .eq("tenant_id", tenantId)
        .single();

      const createdAt = (resolutionRow.data?.created_at as string) ?? res.createdAt;
      const sla = await getOrCreateSla(supabase, res.id, tenantId, createdAt);
      if (!sla) continue;

      const { updated, newStatus } = await evaluateSlaStatus(supabase, sla, now);
      if (updated) result.slaUpdated++;

      if (newStatus === "overdue") {
        const escalated = await escalateGovernance(supabase, sla.id, tenantId, 1);
        if (escalated) {
          result.escalationsTriggered++;
          const sourceType = "LEGAL_RUNTIME_GOVERNANCE_ESCALATED";
          if (!(await hasRecentLegalRuntimeNotification(supabase, tenantId, sourceType, 24))) {
            await createLegalRuntimeNotifications(
              supabase,
              tenantId,
              "health_warning",
              "Compliance-Fall überfällig",
              `Resolution ${res.id.slice(0, 8)}… ist überfällig und wurde eskaliert.`,
              "/settings/tenant/legal-runtime",
              "GOVERNANCE"
            );
          }
        }
      }
    } catch (e) {
      result.errors.push(String(e));
    }
  }

  return result;
}

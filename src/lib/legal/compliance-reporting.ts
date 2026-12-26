/**
 * P2.6: Compliance Reporting – tenant-bezogene Compliance-Sicht
 * Spec: p2_6_effectiveness_analytics_tenant_health_trends_compliance_reporting
 *
 * Compliance-Kernmetriken aus vorhandenen Runtime-/Acceptance-Daten.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type ComplianceReport = {
  eligibleUsers: number;
  acceptedUsers: number;
  pendingUsers: number;
  blockedUsers: number;
  activeRuntimeDocuments: number;
  /** Anteil akzeptierter Nutzer (0–1) */
  acceptanceCoverage: number;
  /** Kritische Compliance-Flags (z.B. fehlende Dokumente, fehlende Akzeptanz) */
  criticalComplianceFlags: string[];
};

/** Erzeugt eine tenant-bezogene Compliance-Übersicht */
export async function getComplianceReport(
  supabase: SupabaseClient,
  tenantId: string
): Promise<ComplianceReport> {
  const { getTenantLegalRuntimeOverview, getLegalRuntimeHealthDashboard } = await import(
    "./resolvers"
  );

  const [overview, health] = await Promise.all([
    getTenantLegalRuntimeOverview(supabase, tenantId),
    getLegalRuntimeHealthDashboard(supabase, tenantId),
  ]);

  const eligibleUsers = overview?.eligibleUsers ?? 0;
  const acceptedTerms = overview?.acceptedTermsUsers ?? 0;
  const acceptedPrivacy = overview?.acceptedPrivacyUsers ?? 0;
  const acceptedUsers = Math.min(acceptedTerms, acceptedPrivacy);
  const pendingUsers =
    (overview?.pendingTermsAcceptances ?? 0) + (overview?.pendingPrivacyAcceptances ?? 0);
  const blockedUsers = overview?.blockedUsers ?? 0;
  const activeDocumentCoverage = overview?.activeDocumentCoverage ?? 0;

  const acceptanceCoverage =
    eligibleUsers > 0 ? Math.min(acceptedTerms, acceptedPrivacy) / eligibleUsers : 0;

  const criticalComplianceFlags: string[] = [];
  const criticalHealth = health.filter((h) => h.severity === "critical");
  for (const h of criticalHealth) {
    criticalComplianceFlags.push(h.checkKey ?? h.message ?? "unknown");
  }
  if (activeDocumentCoverage === 0 && (overview?.releaseStatus ?? "") === "active") {
    criticalComplianceFlags.push("no_active_runtime_documents");
  }

  return {
    eligibleUsers,
    acceptedUsers,
    pendingUsers,
    blockedUsers,
    activeRuntimeDocuments: activeDocumentCoverage,
    acceptanceCoverage,
    criticalComplianceFlags,
  };
}

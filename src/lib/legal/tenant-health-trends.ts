/**
 * P2.6: Tenant Health Trends – zeitliche Trendauswertung
 * Spec: p2_6_effectiveness_analytics_tenant_health_trends_compliance_reporting
 *
 * Trends aus vorhandener Historie (acceptance_events, reminder_sent, runs).
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type TrendWindow = 7 | 30 | 90;

export type TenantHealthTrends = {
  windowDays: TrendWindow;
  acceptancesInWindow: number;
  remindersSentInWindow: number;
  runsInWindow: number;
  /** Aktuelle Adoption (Stichtag) – für Kontext */
  currentAdoptionRate: number;
  /** Aktuelle Pending-Zahl (Stichtag) */
  currentPending: number;
  /** Hinweis: unzureichende Historie */
  hasInsufficientHistory: boolean;
};

/** Berechnet Tenant-Health-Trends über ein Zeitfenster */
export async function getTenantHealthTrends(
  supabase: SupabaseClient,
  tenantId: string,
  windowDays: TrendWindow = 30
): Promise<TenantHealthTrends> {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString();

  const [acceptanceCount, reminderCount, runsCount, overview] = await Promise.all([
    supabase
      .schema("legal")
      .from("legal_acceptance_events")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .gte("accepted_at", since),
    supabase
      .schema("legal")
      .from("legal_runtime_reminder_sent")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .gte("sent_at", since),
    supabase
      .schema("legal")
      .from("legal_runtime_reminder_runs")
      .select("id", { count: "exact", head: true })
      .eq("tenant_id", tenantId)
      .eq("run_type", "reminder")
      .gte("run_at", since),
    getTenantLegalRuntimeOverviewInternal(supabase, tenantId),
  ]);

  const acceptancesInWindow = acceptanceCount.count ?? 0;
  const remindersSentInWindow = reminderCount.count ?? 0;
  const runsInWindow = runsCount.count ?? 0;

  const currentAdoptionRate = overview?.adoptionRate ?? 0;
  const currentPending = overview?.pending ?? 0;

  const hasInsufficientHistory =
    windowDays === 7 && runsInWindow < 1 && remindersSentInWindow < 2;

  return {
    windowDays,
    acceptancesInWindow,
    remindersSentInWindow,
    runsInWindow,
    currentAdoptionRate,
    currentPending,
    hasInsufficientHistory,
  };
}

async function getTenantLegalRuntimeOverviewInternal(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{ adoptionRate: number; pending: number } | null> {
  const { getTenantLegalRuntimeOverview } = await import("./resolvers");
  const overview = await getTenantLegalRuntimeOverview(supabase, tenantId);
  if (!overview) return null;
  const adoptionRate = Math.min(
    overview.adoptionRateTerms ?? 0,
    overview.adoptionRatePrivacy ?? 0
  );
  const pending =
    (overview.pendingTermsAcceptances ?? 0) + (overview.pendingPrivacyAcceptances ?? 0);
  return { adoptionRate, pending };
}

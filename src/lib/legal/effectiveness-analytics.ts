/**
 * P2.6: Effectiveness Analytics – Wirkungsmetriken für Reminder und Escalation
 * Spec: p2_6_effectiveness_analytics_tenant_health_trends_compliance_reporting
 *
 * Metriken als Folgebeobachtungen, keine harte Kausalität.
 */

import type { SupabaseClient } from "@supabase/supabase-js";

export type EffectivenessMetrics = {
  remindersSent: number;
  remindersFollowedByAcceptance: number;
  /** Beobachtete Akzeptanz nach Reminder (Korrelation, keine Kausalität) */
  acceptanceAfterReminderRate: number | null;
  escalationsTriggered: number;
  /** Aktuelle Pending-Zahl (Stichtag) */
  pendingUsers: number;
  /** Aktive Runtime-Dokumente */
  activeRuntimeDocuments: number;
  /** Hinweis: unvollständige Historie */
  hasInsufficientHistory: boolean;
};

/** Berechnet Effectiveness-Metriken für einen Tenant über ein Zeitfenster (Standard: 90 Tage) */
export async function getEffectivenessMetrics(
  supabase: SupabaseClient,
  tenantId: string,
  windowDays: 7 | 30 | 90 = 90
): Promise<EffectivenessMetrics> {
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000).toISOString();

  const [reminderSentRows, acceptanceRows, runs, overview, versionIds] = await Promise.all([
    supabase
      .schema("legal")
      .from("legal_runtime_reminder_sent")
      .select("user_id, legal_document_version_id, sent_at")
      .eq("tenant_id", tenantId)
      .gte("sent_at", since),
    supabase
      .schema("legal")
      .from("legal_acceptance_events")
      .select("user_id, legal_document_version_id, accepted_at")
      .eq("tenant_id", tenantId)
      .gte("accepted_at", since),
    supabase
      .schema("legal")
      .from("legal_runtime_reminder_runs")
      .select("id")
      .eq("tenant_id", tenantId)
      .eq("run_type", "reminder")
      .gte("run_at", since),
    getTenantLegalRuntimeOverviewInternal(supabase, tenantId),
    getActiveVersionIdsForTenant(supabase, tenantId),
  ]);

  const reminders = (reminderSentRows.data ?? []) as Array<{
    user_id: string;
    legal_document_version_id: string;
    sent_at: string;
  }>;
  const acceptances = (acceptanceRows.data ?? []) as Array<{
    user_id: string;
    legal_document_version_id: string;
    accepted_at: string;
  }>;

  const remindersSent = reminders.length;
  const acceptanceSet = new Set(
    acceptances.map((a) => `${a.user_id}:${a.legal_document_version_id}`)
  );

  let remindersFollowedByAcceptance = 0;
  for (const r of reminders) {
    const key = `${r.user_id}:${r.legal_document_version_id}`;
    if (acceptanceSet.has(key)) {
      const acc = acceptances.find(
        (a) => a.user_id === r.user_id && a.legal_document_version_id === r.legal_document_version_id
      );
      if (acc && new Date(acc.accepted_at) >= new Date(r.sent_at)) {
        remindersFollowedByAcceptance++;
      }
    }
  }

  const acceptanceAfterReminderRate =
    remindersSent > 0 ? remindersFollowedByAcceptance / remindersSent : null;

  const runsCount = runs.data?.length ?? 0;
  const escalationsTriggered = 0; // Escalation-Runs werden separat geloggt; hier vereinfacht

  const pendingUsers =
    (overview?.pendingTermsAcceptances ?? 0) + (overview?.pendingPrivacyAcceptances ?? 0);
  const activeRuntimeDocuments = versionIds.length;

  const hasInsufficientHistory = windowDays === 7 && runsCount < 2 && remindersSent < 3;

  return {
    remindersSent,
    remindersFollowedByAcceptance,
    acceptanceAfterReminderRate,
    escalationsTriggered,
    pendingUsers,
    activeRuntimeDocuments,
    hasInsufficientHistory,
  };
}

async function getTenantLegalRuntimeOverviewInternal(
  supabase: SupabaseClient,
  tenantId: string
): Promise<{
  pendingTermsAcceptances: number;
  pendingPrivacyAcceptances: number;
} | null> {
  const { getTenantLegalRuntimeOverview } = await import("./resolvers");
  const overview = await getTenantLegalRuntimeOverview(supabase, tenantId);
  return overview
    ? {
        pendingTermsAcceptances: overview.pendingTermsAcceptances ?? 0,
        pendingPrivacyAcceptances: overview.pendingPrivacyAcceptances ?? 0,
      }
    : null;
}

async function getActiveVersionIdsForTenant(
  supabase: SupabaseClient,
  tenantId: string
): Promise<string[]> {
  const { data: assignment } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_assignments")
    .select("jurisdiction_code")
    .eq("tenant_id", tenantId)
    .eq("release_status", "active")
    .limit(1)
    .maybeSingle();
  if (!assignment) return [];

  const { data: configs } = await supabase
    .schema("legal")
    .from("tenant_legal_acceptance_runtime")
    .select("active_version_id")
    .eq("tenant_id", tenantId)
    .eq("jurisdiction_code", assignment.jurisdiction_code)
    .not("active_version_id", "is", null);

  return (configs ?? [])
    .map((c) => c.active_version_id as string)
    .filter(Boolean);
}

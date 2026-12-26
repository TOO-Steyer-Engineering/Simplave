/**
 * P2.3: Legal Runtime Reminder Engine
 * Spec: p2_3_escalation_tenant_reminders_operational_follow_up
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getTenantLegalAdminUserIds } from "./notifications";
import { getActiveTenantJurisdiction, getTenantLegalAcceptanceBacklog } from "./resolvers";
import type { EffectiveLegalRuntimePolicy } from "./policy-resolution";

export type ReminderStage = "first" | "follow_up" | "final";

export type PendingReminderCase = {
  tenantId: string;
  jurisdictionCode: string;
  documentKind: string;
  versionId: string;
  userId: string;
  stage: ReminderStage;
};

/** Get users who have not accepted a given version (tenant-scoped) */
export async function getPendingUsersForVersion(
  supabase: SupabaseClient,
  tenantId: string,
  versionId: string
): Promise<string[]> {
  const { data: accepted } = await supabase
    .schema("legal")
    .from("legal_acceptance_events")
    .select("user_id")
    .eq("legal_document_version_id", versionId);
  const acceptedIds = new Set((accepted ?? []).map((a) => (a as { user_id: string }).user_id));

  const { data: profiles } = await supabase
    .from("profiles")
    .select("id")
    .eq("tenant_id", tenantId);
  const allIds = (profiles ?? []).map((p) => (p as { id: string }).id);
  return allIds.filter((id) => !acceptedIds.has(id));
}

/** Check if reminder was already sent for user/version/stage */
export async function wasReminderSent(
  supabase: SupabaseClient,
  tenantId: string,
  versionId: string,
  userId: string,
  stage: ReminderStage
): Promise<boolean> {
  const { data } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_sent")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("legal_document_version_id", versionId)
    .eq("user_id", userId)
    .eq("reminder_stage", stage)
    .limit(1);
  return (data?.length ?? 0) > 0;
}

/** Determine next reminder stage for a user (first -> follow_up -> final), respects policy stages */
export async function getNextReminderStage(
  supabase: SupabaseClient,
  tenantId: string,
  versionId: string,
  userId: string,
  policy?: EffectiveLegalRuntimePolicy | null
): Promise<ReminderStage | null> {
  const { data: sent } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_sent")
    .select("reminder_stage")
    .eq("tenant_id", tenantId)
    .eq("legal_document_version_id", versionId)
    .eq("user_id", userId)
    .order("sent_at", { ascending: true });
  const stages = (sent ?? []).map((s) => (s as { reminder_stage: string }).reminder_stage);
  if (stages.length === 0 && (policy?.reminderStageFirst ?? true)) return "first";
  if (!stages.includes("follow_up") && (policy?.reminderStageFollowUp ?? true)) return "follow_up";
  if (!stages.includes("final") && (policy?.reminderStageFinal ?? true)) return "final";
  return null;
}

/** Record that a reminder was sent (idempotent via unique constraint) */
export async function recordReminderSent(
  supabase: SupabaseClient,
  tenantId: string,
  versionId: string,
  userId: string,
  stage: ReminderStage
): Promise<void> {
  await supabase.schema("legal").from("legal_runtime_reminder_sent").insert({
    tenant_id: tenantId,
    legal_document_version_id: versionId,
    user_id: userId,
    reminder_stage: stage,
  });
}

/** Create user-facing reminder notification */
export async function createUserReminderNotification(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  documentKind: string,
  versionId: string,
  stage: ReminderStage,
  link: string
): Promise<boolean> {
  const docLabel = documentKind === "privacy_notice" ? "Datenschutzerklärung" : "AGB";
  const stageLabel = stage === "first" ? "Erinnerung" : stage === "follow_up" ? "Folge-Erinnerung" : "Letzte Erinnerung";
  const { error } = await supabase.from("hr_core_notifications").insert({
    tenant_id: tenantId,
    user_id: userId,
    category: stage === "final" ? "WARNING" : "ACTION",
    title: `Legal: ${stageLabel} – ${docLabel} akzeptieren`,
    body: `Bitte akzeptieren Sie die aktuelle Version der ${docLabel}.`,
    link,
    source_type: `LEGAL_RUNTIME_REMINDER_${stage.toUpperCase()}_${documentKind.toUpperCase()}`,
    source_id: versionId,
  });
  return !error;
}

/** Create tenant-admin operational reminder notification */
export async function createTenantAdminReminderNotification(
  supabase: SupabaseClient,
  tenantId: string,
  pendingCount: number,
  remindedCount: number,
  documentKind: string
): Promise<number> {
  const userIds = await getTenantLegalAdminUserIds(supabase, tenantId);
  if (userIds.length === 0) return 0;
  const docLabel = documentKind === "privacy_notice" ? "Datenschutz" : "AGB";
  const rows = userIds.map((userId) => ({
    tenant_id: tenantId,
    user_id: userId,
    category: "ACTION" as const,
    title: `Legal Runtime: Reminder ausgeführt – ${docLabel}`,
    body: `${remindedCount} Erinnerung(en) an ${pendingCount} ausstehende Nutzer gesendet.`,
    link: "/settings/tenant/legal-runtime",
    source_type: "LEGAL_RUNTIME_REMINDER_RUN_ADMIN",
    source_id: null as string | null,
  }));
  const { error } = await supabase.from("hr_core_notifications").insert(rows);
  return error ? 0 : rows.length;
}

export type ReminderRunStatus = "started" | "completed" | "failed" | "skipped";
export type ReminderRunTrigger = "manual" | "scheduled";

export type LogReminderRunOptions = {
  runTrigger?: ReminderRunTrigger;
  runStatus?: ReminderRunStatus;
  errorMessage?: string | null;
  outcomeMetadata?: Record<string, unknown> | null;
};

/** Log reminder run for traceability (P2.5: erweitert um run_status, run_trigger, error_message, outcome_metadata) */
export async function logReminderRun(
  supabase: SupabaseClient,
  tenantId: string,
  runType: "reminder" | "escalation_check",
  remindersCreated: number,
  jurisdictionCode: string | null,
  documentKind: string | null,
  triggeredBy: string | null,
  options?: LogReminderRunOptions
): Promise<void> {
  const insertRow: Record<string, unknown> = {
    tenant_id: tenantId,
    run_type: runType,
    reminders_created: remindersCreated,
    jurisdiction_code: jurisdictionCode,
    document_kind: documentKind,
    triggered_by: triggeredBy,
  };
  if (options?.runTrigger != null) insertRow.run_trigger = options.runTrigger;
  if (options?.runStatus != null) insertRow.run_status = options.runStatus;
  if (options?.errorMessage != null) insertRow.error_message = options.errorMessage;
  if (options?.outcomeMetadata != null) insertRow.outcome_metadata = options.outcomeMetadata;

  await supabase.schema("legal").from("legal_runtime_reminder_runs").insert(insertRow);
}

const RUNTIME_TERMS_LINK = "/settings/legal/runtime/terms";
const RUNTIME_PRIVACY_LINK = "/settings/legal/runtime/privacy";

/** Process reminder run for a tenant: send reminders to pending users, idempotent per stage (P2.4: policy-aware) */
export async function processReminderRun(
  supabase: SupabaseClient,
  tenantId: string,
  triggeredBy: string | null
): Promise<{ remindersCreated: number; documentKinds: string[] }> {
  const { getEffectiveTenantLegalRuntimePolicy } = await import("./policy-resolution");
  const policy = await getEffectiveTenantLegalRuntimePolicy(supabase, tenantId);
  if (!policy.reminderEnabled) return { remindersCreated: 0, documentKinds: [] };

  const jurisdiction = await getActiveTenantJurisdiction(supabase, tenantId);
  if (!jurisdiction) return { remindersCreated: 0, documentKinds: [] };

  const backlog = await getTenantLegalAcceptanceBacklog(supabase, tenantId, jurisdiction);

  let totalCreated = 0;
  const documentKinds: string[] = [];

  for (const item of backlog) {
    const versionId = item.activeVersionId;
    const documentKind = item.documentKind === "privacy" ? "privacy_notice" : item.documentKind;
    if (!versionId) continue;

    const pendingUsers = await getPendingUsersForVersion(supabase, tenantId, versionId);
    const link = documentKind === "privacy_notice" ? RUNTIME_PRIVACY_LINK : RUNTIME_TERMS_LINK;

    let createdThisDoc = 0;
    for (const userId of pendingUsers) {
      const nextStage = await getNextReminderStage(supabase, tenantId, versionId, userId, policy);
      if (!nextStage) continue;

      const ok = await createUserReminderNotification(
        supabase,
        tenantId,
        userId,
        documentKind,
        versionId,
        nextStage,
        link
      );
      if (ok) {
        await recordReminderSent(supabase, tenantId, versionId, userId, nextStage);
        createdThisDoc++;
      }
    }

    if (createdThisDoc > 0) {
      totalCreated += createdThisDoc;
      documentKinds.push(documentKind);
      await createTenantAdminReminderNotification(
        supabase,
        tenantId,
        pendingUsers.length,
        createdThisDoc,
        documentKind
      );
      await logReminderRun(
        supabase,
        tenantId,
        "reminder",
        createdThisDoc,
        jurisdiction,
        documentKind,
        triggeredBy,
        {
          runTrigger: triggeredBy ? "manual" : "scheduled",
          runStatus: "completed",
          outcomeMetadata: {
            reminders_created: createdThisDoc,
            document_kind: documentKind,
            jurisdiction_code: jurisdiction,
          },
        }
      );
    }
  }

  return { remindersCreated: totalCreated, documentKinds };
}

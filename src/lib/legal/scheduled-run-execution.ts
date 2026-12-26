/**
 * P2.5: Legal Runtime Scheduled Execution
 * Spec: P2.5 Scheduled Execution für Legal Runtime
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { getEffectiveTenantLegalRuntimePolicy } from "./policy-resolution";
import { processReminderRun, logReminderRun } from "./reminder-engine";

export type ScheduledRunResult = {
  tenantId: string;
  status: "completed" | "skipped" | "failed";
  remindersCreated: number;
  error?: string;
};

/** Lädt tenant_ids aus legal.tenant_legal_runtime_policy wo automation_enabled=true, automation_paused=false, reminder_enabled=true.
 *  Ohne Policy-Zeile: Tenant nicht in Liste (Default automation_enabled=false). */
export async function getTenantsForScheduledExecution(
  supabase: SupabaseClient
): Promise<string[]> {
  const { data } = await supabase
    .schema("legal")
    .from("tenant_legal_runtime_policy")
    .select("tenant_id")
    .eq("automation_enabled", true)
    .eq("automation_paused", false)
    .eq("reminder_enabled", true);

  return (data ?? []).map((r) => (r as { tenant_id: string }).tenant_id);
}

/** Führt einen geplanten Reminder-Run für einen Tenant aus.
 *  Prüft Policy (reminderEnabled, cooldown), ruft processReminderRun auf.
 *  Gibt { status, remindersCreated, error? } zurück. */
export async function executeScheduledReminderRunForTenant(
  supabase: SupabaseClient,
  tenantId: string
): Promise<ScheduledRunResult> {
  const policy = await getEffectiveTenantLegalRuntimePolicy(supabase, tenantId);

  if (!policy.reminderEnabled) {
    await logReminderRun(
      supabase,
      tenantId,
      "reminder",
      0,
      null,
      null,
      null,
      {
        runTrigger: "scheduled",
        runStatus: "skipped",
        errorMessage: "reminder_disabled",
      }
    );
    return {
      tenantId,
      status: "skipped",
      remindersCreated: 0,
      error: "reminder_disabled",
    };
  }

  /* P2.5 Idempotenz: Doppelstart/Parallelität vermeiden – kein Run in letzten 2 Minuten */
  const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
  const { data: veryRecent } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_runs")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("run_type", "reminder")
    .gte("run_at", twoMinutesAgo)
    .limit(1);
  if ((veryRecent?.length ?? 0) > 0) {
    await logReminderRun(
      supabase,
      tenantId,
      "reminder",
      0,
      null,
      null,
      null,
      {
        runTrigger: "scheduled",
        runStatus: "skipped",
        errorMessage: "run_concurrent_or_duplicate",
      }
    );
    return {
      tenantId,
      status: "skipped",
      remindersCreated: 0,
      error: "run_concurrent_or_duplicate",
    };
  }

  const cooldownMs = policy.reminderCooldownHours * 60 * 60 * 1000;
  const since = new Date(Date.now() - cooldownMs).toISOString();
  const { data: recent } = await supabase
    .schema("legal")
    .from("legal_runtime_reminder_runs")
    .select("id")
    .eq("tenant_id", tenantId)
    .eq("run_type", "reminder")
    .gte("run_at", since)
    .limit(1);

  if ((recent?.length ?? 0) > 0) {
    await logReminderRun(
      supabase,
      tenantId,
      "reminder",
      0,
      null,
      null,
      null,
      {
        runTrigger: "scheduled",
        runStatus: "skipped",
        errorMessage: "reminder_run_cooldown",
      }
    );
    return {
      tenantId,
      status: "skipped",
      remindersCreated: 0,
      error: "reminder_run_cooldown",
    };
  }

  try {
    const result = await processReminderRun(supabase, tenantId, null);
    if (result.remindersCreated === 0) {
      await logReminderRun(
        supabase,
        tenantId,
        "reminder",
        0,
        null,
        null,
        null,
        {
          runTrigger: "scheduled",
          runStatus: "completed",
          outcomeMetadata: { reminders_created: 0 },
        }
      );
    }
    return {
      tenantId,
      status: "completed",
      remindersCreated: result.remindersCreated,
    };
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    await logReminderRun(
      supabase,
      tenantId,
      "reminder",
      0,
      null,
      null,
      null,
      {
        runTrigger: "scheduled",
        runStatus: "failed",
        errorMessage,
      }
    );
    return {
      tenantId,
      status: "failed",
      remindersCreated: 0,
      error: errorMessage,
    };
  }
}

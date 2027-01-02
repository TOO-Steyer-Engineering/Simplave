"use server";

import { createClient } from "@/lib/database/server";
import { validTimeZone } from "@/lib/hr/tenant-timezone.server";
import { getSessionTenantId } from "@/lib/server/sessionTenant";

export type TimeReminderSettings = {
  available: boolean;
  enabled: boolean;
  remindAt: string;
  timeZone: string | null;
};

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

async function context() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const tenantId = await getSessionTenantId();
  if (!tenantId) return null;
  const { data: employee } = await supabase
    .from("hr_core_employees")
    .select("id")
    .eq("user_id", user.id)
    .eq("tenant_id", tenantId)
    .maybeSingle();
  return { supabase, userId: user.id, tenantId, hasEmployee: Boolean(employee) };
}

/** Eigene Einstellung der täglichen Arbeitszeit-Erinnerung in der aktiven Firma. */
export async function loadTimeReminderSettings(): Promise<TimeReminderSettings> {
  const ctx = await context();
  if (!ctx?.hasEmployee) return { available: false, enabled: false, remindAt: "17:00", timeZone: null };
  const { data } = await ctx.supabase
    .from("hr_time_entry_reminders")
    .select("enabled, remind_at, time_zone")
    .eq("user_id", ctx.userId)
    .eq("tenant_id", ctx.tenantId)
    .maybeSingle();
  const row = data as { enabled: boolean; remind_at: string; time_zone: string } | null;
  return {
    available: true,
    enabled: row?.enabled ?? false,
    remindAt: (row?.remind_at ?? "17:00").slice(0, 5),
    timeZone: row?.time_zone ?? null,
  };
}

export async function saveTimeReminderSettings(input: {
  enabled: boolean;
  remindAt: string;
  timeZone: string;
}): Promise<{ ok: true } | { ok: false }> {
  const ctx = await context();
  if (!ctx?.hasEmployee) return { ok: false };
  if (!TIME_RE.test(input.remindAt)) return { ok: false };
  const timeZone = validTimeZone(input.timeZone) ?? "Europe/Berlin";
  const { error } = await ctx.supabase.from("hr_time_entry_reminders").upsert(
    {
      user_id: ctx.userId,
      tenant_id: ctx.tenantId,
      enabled: input.enabled === true,
      remind_at: input.remindAt,
      time_zone: timeZone,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,tenant_id" },
  );
  return error ? { ok: false } : { ok: true };
}

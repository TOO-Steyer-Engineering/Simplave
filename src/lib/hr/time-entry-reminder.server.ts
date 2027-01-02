import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getServerTranslatorForLocale } from "@/i18n/server";
import { isMissingDatabaseConfigError } from "@/lib/database/config";
import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { Routes } from "@/lib/routes";

import { addDays, loadApprovedLeave, loadSchedules, targetForDay } from "./work-days.server";

/**
 * Tägliche Erinnerung an die Arbeitszeit: Wer sie eingeschaltet hat, bekommt ab der gewählten
 * Uhrzeit (eigene Zeitzone) eine Meldung mit Push, wenn heute ein Arbeitstag ist, kein Urlaub
 * genehmigt ist und noch keine Zeit eingetragen ist. Hat Claude heute schon nachgefragt
 * (last_claude_checkin_day), übernimmt Claude und Simplave bleibt still. Einmal je Tag
 * (die Meldung ist über source_id entdoppelt).
 */

const CHECK_INTERVAL_MS = 10 * 60_000;
/** Wie weit zurück weitere fehlende Tage in der Meldung mitgezählt werden. */
const LOOKBACK_DAYS = 14;

let timer: ReturnType<typeof setInterval> | null = null;
let running = false;

export type ReminderRow = {
  user_id: string;
  tenant_id: string;
  remind_at: string;
  time_zone: string;
  last_claude_checkin_day: string | null;
};

export function localDayAndMinutes(now: Date, timeZone: string): { day: string; minutes: number } {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
  const parts = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(now)
    .split(":")
    .map(Number);
  return { day, minutes: parts[0] * 60 + parts[1] };
}

function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** Ist die Erinnerung jetzt fällig? Reine Zeitprüfung, ohne Datenbank. */
export function reminderDue(row: ReminderRow, now: Date): { due: boolean; day: string } {
  let local: { day: string; minutes: number };
  try {
    local = localDayAndMinutes(now, row.time_zone || "Europe/Berlin");
  } catch {
    local = localDayAndMinutes(now, "Europe/Berlin");
  }
  if (local.minutes < minutesOf(row.remind_at)) return { due: false, day: local.day };
  if (row.last_claude_checkin_day === local.day) return { due: false, day: local.day };
  return { due: true, day: local.day };
}

async function bookedDays(service: SupabaseClient, employeeId: string, from: string, to: string): Promise<Set<string>> {
  const { data } = await service
    .from("hr_core_work_sessions")
    .select("work_date")
    .eq("employee_id", employeeId)
    .gte("work_date", from)
    .lte("work_date", to);
  return new Set(((data ?? []) as { work_date: string }[]).map((r) => r.work_date));
}

export async function runTimeEntryRemindersOnce(now = new Date()): Promise<number> {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    const service = await createServiceRoleClient();
    const { data: rows } = await service
      .from("hr_time_entry_reminders")
      .select("user_id, tenant_id, remind_at, time_zone, last_claude_checkin_day")
      .eq("enabled", true);
    const locales = new Map<string, string>();
    for (const row of (rows ?? []) as ReminderRow[]) {
      const { due, day } = reminderDue(row, now);
      if (!due) continue;

      const { data: employee } = await service
        .from("hr_core_employees")
        .select("id, is_active")
        .eq("user_id", row.user_id)
        .eq("tenant_id", row.tenant_id)
        .maybeSingle();
      const emp = employee as { id: string; is_active: boolean | null } | null;
      if (!emp || emp.is_active === false) continue;

      const from = addDays(day, -LOOKBACK_DAYS);
      const [schedules, leave, booked] = await Promise.all([
        loadSchedules(service, [emp.id]),
        loadApprovedLeave(service, [emp.id], from, day),
        bookedDays(service, emp.id, from, day),
      ]);
      const isWorkDay = (d: string) =>
        targetForDay(schedules.get(emp.id), d).hours > 0 && !leave.get(emp.id)?.has(d);
      if (!isWorkDay(day) || booked.has(day)) continue;

      let earlier = 0;
      for (let d = from; d < day; d = addDays(d, 1)) if (isWorkDay(d) && !booked.has(d)) earlier += 1;

      if (!locales.has(row.tenant_id)) {
        const { data: settings } = await service
          .from("tenant_settings")
          .select("default_locale")
          .eq("tenant_id", row.tenant_id)
          .maybeSingle();
        locales.set(row.tenant_id, (settings as { default_locale?: string | null } | null)?.default_locale || "de");
      }
      const { t } = await getServerTranslatorForLocale(locales.get(row.tenant_id) ?? "de");
      const body = earlier > 0 ? t("timeReminder.bodyWithEarlier", { count: earlier }) : t("timeReminder.body");
      sent += await createInAppNotifications(service, {
        tenantId: row.tenant_id,
        userIds: [row.user_id],
        category: "ACTION",
        title: t("timeReminder.title"),
        body,
        link: Routes.selfService.timetracking,
        sourceType: "time_entry_reminder",
        sourceId: `${row.tenant_id}:${day}`,
      });
    }
  } catch (error) {
    if (!isMissingDatabaseConfigError(error)) {
      console.warn("[time-reminder] Erinnerung fehlgeschlagen:", error instanceof Error ? error.message : error);
    }
  } finally {
    running = false;
  }
  return sent;
}

export function startTimeEntryReminderScheduler(): void {
  if (timer) return;
  // Kurz nach dem Start einmal prüfen, damit ein Neustart (Deploy) keine Erinnerung verschiebt.
  setTimeout(() => void runTimeEntryRemindersOnce(), 60_000).unref?.();
  timer = setInterval(() => {
    void runTimeEntryRemindersOnce();
  }, CHECK_INTERVAL_MS);
  timer.unref?.();
}

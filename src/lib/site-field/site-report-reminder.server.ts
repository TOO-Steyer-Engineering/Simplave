import "server-only";

import { getServerTranslatorForLocale } from "@/i18n/server";
import { isMissingDatabaseConfigError } from "@/lib/database/config";
import { createServiceRoleClient } from "@/lib/database/server";
import { createInAppNotifications } from "@/lib/notifications/create-in-app-notifications";
import { Routes } from "@/lib/routes";

/**
 * Erinnerung an den Tagesbericht (Baustelle Schritt 4): Ab 17:00 Ortszeit des Mandanten
 * bekommen Bauleitung und alle, die heute ins Tagebuch geschrieben haben, eine Meldung
 * mit Push, wenn für das Projekt noch kein Bericht versendet ist. Je Projekt und Tag einmal
 * (die Meldung ist über source_id entdoppelt).
 */

const CHECK_INTERVAL_MS = 10 * 60_000;
const REMIND_FROM_HOUR = 17;
const SITE_LEAD_ROLES = ["site_manager", "bl", "project_lead", "pl"];

let timer: ReturnType<typeof setInterval> | null = null;
let running = false;

export function localDayAndHour(now: Date, timeZone: string): { day: string; hour: number } {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(now));
  return { day, hour };
}

export async function runSiteReportRemindersOnce(now = new Date()): Promise<number> {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    const service = await createServiceRoleClient();
    const { data: tenants } = await service.from("tenant_settings").select("tenant_id, timezone, default_locale");
    for (const tenant of (tenants ?? []) as { tenant_id: string; timezone: string | null; default_locale: string | null }[]) {
      let local: { day: string; hour: number };
      try {
        local = localDayAndHour(now, tenant.timezone || "Europe/Berlin");
      } catch {
        local = localDayAndHour(now, "Europe/Berlin");
      }
      if (local.hour < REMIND_FROM_HOUR) continue;

      const { data: entries } = await service
        .from("project_site_log_entries")
        .select("project_id, created_by")
        .eq("tenant_id", tenant.tenant_id)
        .eq("log_date", local.day);
      if (!entries?.length) continue;
      const { data: sentRows } = await service
        .from("project_site_reports")
        .select("project_id")
        .eq("tenant_id", tenant.tenant_id)
        .eq("log_date", local.day)
        .not("sent_at", "is", null);
      const done = new Set(((sentRows ?? []) as { project_id: string }[]).map((r) => r.project_id));

      const byProject = new Map<string, Set<string>>();
      for (const row of entries as { project_id: string; created_by: string | null }[]) {
        if (done.has(row.project_id)) continue;
        const set = byProject.get(row.project_id) ?? new Set<string>();
        if (row.created_by) set.add(row.created_by);
        byProject.set(row.project_id, set);
      }
      if (byProject.size === 0) continue;

      const projectIds = [...byProject.keys()];
      const [{ data: projects }, { data: leads }] = await Promise.all([
        service.from("projects").select("id, name").in("id", projectIds),
        service
          .from("project_members")
          .select("project_id, member_role, hr_core_employees(user_id)")
          .in("project_id", projectIds)
          .in("member_role", SITE_LEAD_ROLES),
      ]);
      for (const lead of (leads ?? []) as Record<string, unknown>[]) {
        const emp = (Array.isArray(lead.hr_core_employees) ? lead.hr_core_employees[0] : lead.hr_core_employees) as
          | { user_id?: string | null }
          | null;
        if (emp?.user_id) byProject.get(String(lead.project_id))?.add(emp.user_id);
      }

      const { t } = await getServerTranslatorForLocale(tenant.default_locale || "de");
      const nameOf = new Map(((projects ?? []) as { id: string; name: string }[]).map((p) => [p.id, p.name]));
      for (const [projectId, users] of byProject) {
        if (users.size === 0) continue;
        const params = new URLSearchParams({ project: projectId, section: "reports" });
        sent += await createInAppNotifications(service, {
          tenantId: tenant.tenant_id,
          userIds: [...users],
          category: "ACTION",
          title: t("siteReport.reminder.title"),
          body: t("siteReport.reminder.body", { project: nameOf.get(projectId) ?? "" }),
          link: `${Routes.site}?${params.toString()}`,
          sourceType: "site_report_reminder",
          sourceId: `${projectId}:${local.day}`,
        });
      }
    }
  } catch (error) {
    if (!isMissingDatabaseConfigError(error)) {
      console.warn("[site-report] Erinnerung fehlgeschlagen:", error instanceof Error ? error.message : error);
    }
  } finally {
    running = false;
  }
  return sent;
}

export function startSiteReportReminderScheduler(): void {
  if (timer) return;
  timer = setInterval(() => {
    void runSiteReportRemindersOnce();
  }, CHECK_INTERVAL_MS);
  timer.unref?.();
}

# P2.5 Scheduled Execution – Legal Runtime Reminder

**Spec:** p2_5_scheduled_execution_delivery_channels_operational_reporting

## Übersicht

Geplante bzw. periodische Reminder-/Escalation-Runs werden über einen klaren Einstiegspunkt ausgeführt. Die technische Auslösung ist von der fachlichen Verarbeitung getrennt.

## Einstiegspunkt

**POST /api/legal/reminders/trigger**

- **Auth:** `Authorization: Bearer <CRON_SECRET>` (wenn `CRON_SECRET` gesetzt)
- **Ohne Secret:** Lokale Cron-Simulation (nur wenn `CRON_SECRET` nicht gesetzt)
- **Verarbeitung:** Lädt Tenants mit `automation_enabled=true`, `automation_paused=false`, `reminder_enabled=true` und führt pro Tenant `executeScheduledReminderRunForTenant` aus

## Ablauf

1. `getTenantsForScheduledExecution(supabase)` – Tenants mit aktivierter Automation
2. Pro Tenant: `executeScheduledReminderRunForTenant(supabase, tenantId)`
   - Policy prüfen (reminderEnabled)
   - Idempotenz: Kein Run in letzten 2 Minuten (Doppelstart-Schutz)
   - Cooldown prüfen (policy.reminderCooldownHours)
   - `processReminderRun(supabase, tenantId, null)` aufrufen
   - Bei Fehler: `run_status=failed`, `error_message` setzen

## Run-Status

| run_status | Bedeutung |
|------------|-----------|
| started | Run gestartet (Reserve) |
| completed | Erfolgreich abgeschlossen |
| failed | Technischer oder fachlicher Fehler |
| skipped | Übersprungen (reminder_disabled, cooldown, run_concurrent_or_duplicate) |

## Run-Trigger

| run_trigger | Bedeutung |
|-------------|-----------|
| manual | Manuell ausgelöst (UI) |
| scheduled | Geplant/Cron ausgelöst |

## Safeguards

- **Idempotenz:** Kein Run in letzten 2 Minuten pro Tenant
- **Cooldown:** policy.reminderCooldownHours (1–168 h)
- **Reminder-Idempotenz:** `legal_runtime_reminder_sent` verhindert doppelten Versand pro User/Version/Stufe

## Betrieb

- Vercel Cron, pg_cron oder externer Scheduler ruft `POST /api/legal/reminders/trigger` auf
- `CRON_SECRET` in Umgebungsvariablen setzen für Produktion

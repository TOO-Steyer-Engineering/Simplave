# P2.4 Automation Readiness – Legal Runtime Reminder

**Spec:** p2_4_policy_controls_tenant_configuration_automation_readiness

## Übersicht

Die Reminder-/Escalation-Engine ist für spätere periodische oder automatische Runs vorbereitet. Es besteht **keine Pflicht zur Vollautomatisierung** – die Grundlage ist technisch gelegt.

## Steuerungszustände

| Feld | Bedeutung |
|------|-----------|
| `automation_enabled` | Tenant erlaubt automatische Reminder-Runs (Cron/Job) |
| `automation_paused` | Automation temporär pausiert |

**Regel:** Ein automatischer Run soll nur ausgeführt werden, wenn:
- `reminder_enabled = true`
- `automation_enabled = true`
- `automation_paused = false`
- Cooldown (policy.reminderCooldownHours) seit letztem Run eingehalten

## Aufsetzen von Cron/Job

### Option A: Route analog zu hr-core-reminders

Eine Route `POST /api/legal/reminders/trigger` (oder ähnlich) kann:

1. Per Cron (z.B. Vercel Cron, pg_cron, externer Scheduler) aufgerufen werden
2. Mit Service-Role oder Cron-Secret authentifiziert werden
3. Alle Tenants mit `automation_enabled = true` und `automation_paused = false` laden
4. Pro Tenant: `getEffectiveTenantLegalRuntimePolicy` prüfen, Cooldown prüfen, `processReminderRun` aufrufen

### Option B: Stored Procedure (pg_cron)

Eine Supabase-Funktion `legal_process_automation_reminders()` kann:

- Tenants mit aktivierter Automation ermitteln
- Pro Tenant Cooldown und Policy prüfen
- `processReminderRun`-Logik (oder äquivalente DB-Logik) ausführen

### Bestehende Logik nutzen

- **`getEffectiveTenantLegalRuntimePolicy(supabase, tenantId)`** – liefert effektive Policy inkl. Defaults
- **`processReminderRun(supabase, tenantId, triggeredBy)`** – führt den Reminder-Run aus
- **`triggerReminderRunAction(tenantId)`** – prüft Policy, Cooldown, ruft processReminderRun auf (für manuelle UI-Auslösung)

Für Cron: Entweder `triggerReminderRunAction` pro Tenant (mit System-User) oder direkter Aufruf von `processReminderRun` nach Policy-/Cooldown-Prüfung.

## Spam-/Mehrfachlauf-Vermeidung

- **Cooldown:** `reminder_cooldown_hours` (1–168) pro Tenant
- **Idempotenz:** `legal_runtime_reminder_sent` verhindert doppelten Versand pro User/Version/Stufe
- **Policy-Check:** `reminder_enabled` und Automation-Status vor jedem Run prüfen

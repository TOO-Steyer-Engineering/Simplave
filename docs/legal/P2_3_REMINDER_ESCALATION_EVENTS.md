# P2.3 Legal Runtime Reminder & Escalation Events

**Spec:** p2_3_escalation_tenant_reminders_operational_follow_up

## Reminder-Run-Historie (legal.legal_runtime_reminder_runs)

| Feld | Bedeutung |
|------|-----------|
| tenant_id | Tenant |
| run_type | `reminder` \| `escalation_check` |
| run_at | Zeitpunkt des Laufs |
| reminders_created | Anzahl erstellter Erinnerungen |
| jurisdiction_code | Jurisdiction (optional) |
| document_kind | Dokumentart (optional) |
| triggered_by | User-ID bei manuellem Auslöser |

## Reminder-Versand-Marker (legal.legal_runtime_reminder_sent)

Idempotenter Marker pro User/Version/Stufe. Unique: (tenant_id, legal_document_version_id, user_id, reminder_stage).

| reminder_stage | Bedeutung |
|----------------|-----------|
| first | Erste Erinnerung |
| follow_up | Folge-Erinnerung |
| final | Letzte Erinnerung |

## User-Notifications (hr_core_notifications.source_type)

| Event | Auslöser | Empfänger |
|-------|----------|----------|
| `LEGAL_RUNTIME_REMINDER_FIRST_*` | Reminder-Run, Stufe first | Nutzer mit ausstehender Akzeptanz |
| `LEGAL_RUNTIME_REMINDER_FOLLOW_UP_*` | Reminder-Run, Stufe follow_up | Nutzer, die first bereits erhalten |
| `LEGAL_RUNTIME_REMINDER_FINAL_*` | Reminder-Run, Stufe final | Nutzer, die follow_up bereits erhalten |
| `LEGAL_RUNTIME_REMINDER_RUN_ADMIN` | Nach Reminder-Run mit erstellten Erinnerungen | Tenant-Admins (legal.admin) |

## Eskalations-Severity

| Severity | Bedingung |
|----------|-----------|
| healthy | Adoption ≥90%, keine Pending, keine Health-Warnings |
| watch | Adoption <90% oder Pending > 0 |
| action_needed | Adoption <75% und Pending > 0 |
| critical | Adoption <50% und Pending > 0, oder Health-Warnings > 0 |

## Admin-Aktionen

- `triggerReminderRunAction(tenantId)`: Manueller Reminder-Run. Cooldown: 1 Stunde pro Tenant.

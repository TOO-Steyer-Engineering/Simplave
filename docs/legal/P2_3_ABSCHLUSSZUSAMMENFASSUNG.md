# P2.3 – Escalation, Tenant Reminders & Operational Follow-up

**Abschlusszusammenfassung** | Spec: `p2_3_escalation_tenant_reminders_operational_follow_up.json`

---

## Umgesetzte Arbeitspakete

| ID | Titel | Status |
|----|-------|--------|
| P2.3-01 | Reminder Policy Foundations | ✅ |
| P2.3-02 | Reminder Engine | ✅ |
| P2.3-03 | Escalation Rules & Critical States | ✅ |
| P2.3-04 | Operational Follow-up UI | ✅ |
| P2.3-05 | Operational Run Traceability | ✅ |
| P2.3-06 | Admin Controls & Safeguards | ✅ |
| P2.3-07 | i18n, Tests, Build & Abschluss | ✅ |

---

## Dateiliste

### Neu
- `supabase/migrations/20260319170003_legal_runtime_reminders_escalation.sql`
- `src/lib/legal/reminder-engine.ts`
- `src/lib/legal/escalation.ts`
- `src/components/legal/LegalOperationalFollowUpCard.tsx`
- `src/lib/legal/__tests__/legal-p23-reminder-escalation.test.ts`
- `docs/legal/P2_3_REMINDER_ESCALATION_EVENTS.md`
- `docs/legal/P2_3_ABSCHLUSSZUSAMMENFASSUNG.md`

### Geändert
- `src/lib/legal/resolvers.ts` – `TenantRuntimeOverviewItem` um remindedUsersCount, escalationSeverity, lastReminderRun, lastEscalationActivity; `getTenantLegalReminderRuns`
- `src/lib/legal/actions.ts` – `triggerReminderRunAction`, `getTenantLegalReminderRunsAction`
- `src/app/(main)/settings/tenant/legal-runtime/page.tsx` – `LegalOperationalFollowUpCard` integriert
- `src/i18n/messages/*.ts` (8 Sprachen) – neue Keys

---

## Migrationen

- `20260319170003_legal_runtime_reminders_escalation.sql`:
  - `legal.legal_runtime_reminder_runs` – Run-Historie
  - `legal.legal_runtime_reminder_sent` – Idempotenter Versand-Marker (unique: tenant, version, user, stage)

---

## Reminder- und Escalation-Logik

- **Reminder-Stufen:** first → follow_up → final (pro User/Version nur einmal pro Stufe)
- **Reminder-Auslösung:** Manuell via `triggerReminderRunAction` (Cooldown 1h)
- **Eskalations-Severity:** healthy | watch | action_needed | critical (aus Adoption, Pending, Health-Warnings)
- **User-Notifications:** hr_core_notifications mit source_type LEGAL_RUNTIME_REMINDER_*

---

## Audit-/Run-Traceability

- `legal.legal_runtime_reminder_runs` – jeder Run wird geloggt
- `docs/legal/P2_3_REMINDER_ESCALATION_EVENTS.md` – Event-Dokumentation

---

## i18n-Keys

- operationalFollowUp, pendingUsers, remindedUsers, escalationStatus
- escalationHealthy, escalationWatch, escalationActionNeeded, escalationCritical
- lastReminderRun, triggerReminderRun, reminderRunCooldown, reminderRunError
- recentReminderRuns, remindersCreated

---

## Tests

- `legal-p23-reminder-escalation.test.ts` – Escalation, Reminder-Engine, Admin-Controls

---

## Build-Status

✅ Build erfolgreich | ✅ 88 Legal-Tests bestanden

---

## Offene Hinweise

1. **Periodische Reminder:** Aktuell nur manuelle Auslösung. Für Cron/Job-Integration: Route analog zu `hr-core-reminders/trigger` möglich.
2. **User-Reminder-Texte:** Aktuell deutsch; i18n für Notification-Body könnte über Locale-Resolution ergänzt werden.

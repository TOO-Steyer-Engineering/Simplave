# P2.4 – Policy Controls, Tenant Configuration & Automation Readiness

**Abschlusszusammenfassung** | Spec: `p2_4_policy_controls_tenant_configuration_automation_readiness.json`

---

## Umgesetzte Arbeitspakete

| ID | Titel | Status |
|----|-------|--------|
| P2.4-01 | Policy Data Model & Defaults | ✅ |
| P2.4-02 | Policy Resolution Layer | ✅ |
| P2.4-03 | Tenant Admin Policy Controls UI | ✅ |
| P2.4-04 | Admin Actions, Validation & Safeguards | ✅ |
| P2.4-05 | Automation Readiness Layer | ✅ |
| P2.4-06 | Policy Auditability & Change Trace | ✅ |
| P2.4-07 | Operational Status Integration | ✅ |
| P2.4-08 | i18n, Tests, Build & Abschluss | ✅ |

---

## Dateiliste

### Neu
- `supabase/migrations/20260319170004_legal_runtime_policy.sql`
- `src/lib/legal/policy-resolution.ts`
- `src/components/legal/LegalPolicyControlsCard.tsx`
- `src/lib/legal/__tests__/legal-p24-policy.test.ts`
- `docs/legal/P2_4_POLICY_EVENTS.md`
- `docs/legal/P2_4_AUTOMATION_READINESS.md`
- `docs/legal/P2_4_ABSCHLUSSZUSAMMENFASSUNG.md`

### Geändert
- `src/lib/legal/escalation.ts` – `computeEscalationSeverity` nutzt Policy-Schwellen
- `src/lib/legal/reminder-engine.ts` – `processReminderRun`/`getNextReminderStage` nutzen Policy
- `src/lib/legal/actions.ts` – `triggerReminderRunAction` (Cooldown aus Policy), `getEffectiveTenantLegalRuntimePolicyAction`, `updateTenantLegalRuntimePolicyAction`
- `src/lib/legal/resolvers.ts` – `TenantRuntimeOverviewItem` um `policyReminderEnabled`, `policyAutomationEnabled`, `policyAutomationPaused`, `policyIsDefault` erweitert
- `src/components/legal/LegalOperationalFollowUpCard.tsx` – `reminder_disabled`-Fehlerbehandlung
- `src/app/(main)/settings/tenant/legal-runtime/page.tsx` – `LegalPolicyControlsCard` integriert
- `src/i18n/messages/*.ts` (8 Sprachen) – Policy-Keys

---

## Migrationen

- `20260319170004_legal_runtime_policy.sql`:
  - `legal.tenant_legal_runtime_policy` – Reminder/Eskalation/Automation-Konfiguration pro Tenant
  - `legal.tenant_legal_runtime_policy_audit` – Change Trace für Policy-Änderungen

---

## Policy-Defaults und Override-Logik

| Feld | Default |
|------|---------|
| reminder_enabled | true |
| reminder_stage_first/follow_up/final | true |
| reminder_cooldown_hours | 1 (Range: 1–168) |
| escalation_threshold_critical | 0.5 |
| escalation_threshold_action_needed | 0.75 |
| escalation_threshold_watch | 0.9 |
| automation_enabled | false |
| automation_paused | false |

---

## Validation- und Safeguard-Logik

- Cooldown: 1–168 Stunden
- Eskalationsschwellen: 0–1, Reihenfolge critical < action_needed < watch
- Alle Policy-Actions mit `legal.admin`-Guard
- Audit-Einträge bei jeder Änderung

---

## Automation-Readiness

- `automation_enabled` / `automation_paused` im Datenmodell
- Dokumentation: `docs/legal/P2_4_AUTOMATION_READINESS.md` – Aufsetzen von Cron/Job
- Keine Pflicht zur Vollautomatisierung; technische Grundlage vorbereitet

---

## Audit-/Event-Dokumentation

- `docs/legal/P2_4_POLICY_EVENTS.md` – Policy-Audit, erfasste Events

---

## i18n-Keys

- policyControls, policyUsingDefaults, policySaved, policyControlsHelp
- reminderEnabled, reminderCooldownHours, automationEnabled, automationActive, automationInactive, automationPaused, automationResume, automationPause
- escalationThresholds, policyError.*

---

## Tests

- `legal-p24-policy.test.ts` – Policy Resolution, Update-Validation, triggerReminderRunAction (reminder_disabled)

---

## Build-Status

✅ Build erfolgreich

---

## Offene Hinweise

1. **Cron-Route:** Optional später Route analog `hr-core-reminders/trigger` für periodische Legal-Reminder-Runs.
2. **Cooldown/Thresholds bearbeiten:** Aktuell nur Anzeige; Edit-Felder können bei Bedarf ergänzt werden.

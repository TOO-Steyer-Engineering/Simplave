# P2.4 Legal Runtime Policy Events & Audit

**Spec:** p2_4_policy_controls_tenant_configuration_automation_readiness

## Policy-Audit (legal.tenant_legal_runtime_policy_audit)

| Feld | Bedeutung |
|------|-----------|
| tenant_id | Tenant |
| changed_at | Zeitpunkt der Änderung |
| changed_by | User-ID des Ändernden |
| field_changed | Geändertes Feld (z.B. reminder_enabled, reminder_cooldown_hours) |
| old_value | Vorheriger Wert (text) |
| new_value | Neuer Wert (text) |

## Policy-Felder (legal.tenant_legal_runtime_policy)

| Feld | Bedeutung | Default |
|------|-----------|---------|
| reminder_enabled | Reminder aktiv | true |
| reminder_stage_first/follow_up/final | Reminder-Stufen aktiv | true |
| reminder_cooldown_hours | Cooldown zwischen Runs (1–168 h) | 1 |
| escalation_threshold_critical/action_needed/watch | Eskalationsschwellen (0–1) | 0.5, 0.75, 0.9 |
| automation_enabled | Automatische Runs erlaubt | false |
| automation_paused | Automation pausiert | false |

## Erfasste Events

- **Policy-Update:** Bei jeder Änderung über `updateTenantLegalRuntimePolicyAction` wird pro geändertem Feld ein Audit-Eintrag erstellt.
- **Reminder-Run:** Weiterhin über `legal.legal_runtime_reminder_runs` (P2.3).

## Compliance & Debugging

- Änderungen sind über `tenant_legal_runtime_policy_audit` nachvollziehbar.
- `changed_by` verweist auf auth.users für Benutzerzuordnung.

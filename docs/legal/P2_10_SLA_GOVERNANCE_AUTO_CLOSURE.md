# P2.10 – SLA, Escalation Governance & Auto-Closure Controls

**Spec:** p2_10_sla_escalation_governance_auto_closure_controls

## Übersicht

Fristgesteuerte Bearbeitungsregeln, Governance-Eskalation für überfällige Fälle und kontrollierte Auto-Closure-Mechaniken.

## SLA & Due-Date Model

**Tabelle:** `legal.legal_compliance_sla`

| Feld | Bedeutung |
|------|-----------|
| resolution_id | Verknüpfte Resolution |
| tenant_id | Tenant |
| target_review_at | Ziel-Frist für Review (Standard: +7 Tage) |
| target_resolution_at | Ziel-Frist für Resolution (Standard: +14 Tage) |
| overdue_since | Zeitpunkt, ab dem überfällig |
| sla_status | on_track \| approaching_due \| overdue \| governance_escalated |
| governance_escalated_at | Zeitpunkt der Governance-Eskalation |
| governance_escalation_level | Eskalationsstufe |
| eligible_for_auto_closure | Berechtigt für Auto-Closure |
| auto_closed_at, auto_closure_reason | Auto-Closure-Metadaten |
| auto_closure_disabled_at | Deaktivierung durch Nutzer |

**Standard-Fristen:** Review 7 Tage, Resolution 14 Tage, approaching_due 2 Tage vor Fälligkeit.

## Overdue Detection & Governance Escalation

- **approaching_due:** Frist innerhalb von 2 Tagen
- **overdue:** Frist überschritten
- **governance_escalated:** Eskalation bei überfälligen Fällen (nur einmal pro SLA)
- Eskalation löst Benachrichtigung aus (createLegalRuntimeNotifications)

## Auto-Closure Policy & Safeguards

**Erlaubt:** confirmed, exception_granted (bei exception_granted: vollständige Metadaten erforderlich)

**Verboten:** open, in_review, rejected

**Safeguards:**
- Kein Auto-Closure bei aktiver Governance-Eskalation
- Kein Auto-Closure wenn auto_closure_disabled_at gesetzt
- Cooldown: Mindest-Inaktivität 7 Tage vor Auto-Closure

## Actions (guard: legal.admin)

- `runSlaGovernanceCheckAction(tenantId)` – SLA-/Governance-Check ausführen
- `getSlaForResolutionsAction(tenantId, resolutionIds)` – SLA-Daten für Resolutionen
- `disableAutoClosureAction(tenantId, resolutionId)` – Auto-Closure deaktivieren

## SLA/Governance Audit Trail

**Tabelle:** `legal.legal_compliance_sla_events`

Erfasst: sla_id, event_type, from_status, to_status, reason, tenant_id.

## UI

- **LegalSlaGovernanceCard** – Due Dates, Overdue, Governance-Status, SLA-Check-Button, Disable Auto-Closure
- Integriert in `settings/tenant/legal-runtime`

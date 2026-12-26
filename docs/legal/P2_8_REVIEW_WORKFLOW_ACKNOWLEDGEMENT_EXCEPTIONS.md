# P2.8 – Review Workflow, Acknowledgement Campaigns & Exception Handling

**Spec:** p2_8_review_workflow_acknowledgement_campaigns_exception_handling

## Übersicht

Administrative Bearbeitung von Compliance Evidence Snapshots, nachvollziehbare Follow-up-Kampagnen und dokumentierte Ausnahmebehandlung.

## Review Workflow

**Tabelle:** `legal.legal_snapshot_reviews`

| Feld | Bedeutung |
|------|-----------|
| snapshot_id | Verknüpfung zum Snapshot |
| tenant_id | Tenant |
| review_status | open \| reviewed \| confirmed \| escalated |
| reviewed_by | User-ID bei Statuswechsel |
| reviewed_at | Zeitpunkt der Review |
| review_note | Notiz |
| review_decision | Entscheidung |

**Statusübergänge:** open → reviewed, confirmed, escalated; reviewed → confirmed, escalated, open; etc.

**Audit Trail:** `legal.legal_snapshot_review_events` erfasst jeden Statuswechsel mit from_status, to_status, performed_by, performed_at, note.

## Exception Handling

**Tabelle:** `legal.legal_compliance_exceptions`

| Feld | Bedeutung |
|------|-----------|
| exception_type | documented_special_case \| business_exception \| temporary_operational_state |
| reason | Begründung (Pflicht) |
| decided_by | User-ID |
| decided_at | Zeitpunkt |
| expires_at | Optional: Ablauf |
| linked_snapshot_id | Optional: Verknüpfung zu Snapshot |

Exceptions bleiben semantisch von normaler Compliance-Lage getrennt.

## Acknowledgement Campaigns

**Tabelle:** `legal.legal_acknowledgement_campaigns`

| Feld | Bedeutung |
|------|-----------|
| status | pending \| acknowledged \| in_progress \| resolved |
| linked_snapshot_id | Optional |
| trigger_reason | Auslöser |
| created_by | User-ID |

Baut auf Reminder-/Notification-Patterns auf. Kein isoliertes Kampagnensystem.

## Actions (guard: legal.admin)

- `updateSnapshotReviewAction` – Review-Statusübergang
- `createComplianceExceptionAction` – Exception anlegen
- `getComplianceExceptionsAction` – Exceptions auflisten
- `createAcknowledgementCampaignAction` – Follow-up-Kampagne anlegen
- `getAcknowledgementCampaignsAction` – Kampagnen auflisten
- `updateAcknowledgementCampaignStatusAction` – Kampagnen-Status aktualisieren

## Explizit nachgezogene Tests

- **Effectiveness semantics:** acceptanceAfterReminderRate, remindersFollowedByAcceptance, hasInsufficientHistory
- **UI empty/partial-data states:** LegalAnalyticsComplianceCard, LegalAuditDeliveryCard, noSnapshots, partialData

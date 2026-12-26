# P2.7 – Compliance Evidence Snapshots & Audit Delivery

**Spec:** p2_7_exportable_compliance_evidence_snapshots_audit_delivery

## Übersicht

Compliance-Nachweise können als zeitpunktbezogene Snapshots gesichert und in auditgeeigneten Formaten exportiert werden.

## Snapshot-Modell

**Tabelle:** `legal.legal_compliance_evidence_snapshots`

| Feld | Bedeutung |
|------|-----------|
| tenant_id | Tenant |
| created_at | Erstellungszeitpunkt |
| created_by | User-ID (bei manueller Erstellung) |
| source_time_window_days | Zeitfenster (7, 30, 90) |
| generation_trigger | manual \| scheduled |
| snapshot_payload | JSON: Compliance, Effectiveness, Trends |
| metadata | createdBy, generationTrigger, limitations |

## Snapshot-Inhalt (snapshot_payload)

- **snapshotAt:** ISO-Zeitpunkt
- **sourceTimeWindowDays:** 7, 30 oder 90
- **compliance:** eligibleUsers, acceptedUsers, pendingUsers, blockedUsers, activeRuntimeDocuments, acceptanceCoverage, criticalComplianceFlags
- **effectiveness:** remindersSent, remindersFollowedByAcceptance, acceptanceAfterReminderRate, hasInsufficientHistory
- **trends:** acceptancesInWindow, remindersSentInWindow, currentAdoptionRate, currentPending, hasInsufficientHistory
- **auditNotes:** partial_data_or_insufficient_history, acceptance_after_reminder_is_correlation_not_causation

## Export-Format (JSON)

- `type`: "legal_compliance_evidence_snapshot"
- `tenantId`, `snapshotId`, `exportedAt`, `snapshotAt`, `sourceTimeWindowDays`
- `payload`: vollständiger Snapshot-Inhalt
- `metadata`: Audit-Metadaten

**Dateiname:** `legal-compliance-evidence-{tenantId-prefix}-{datum}.json`

## Audit-Semantik

- Effectiveness-Metriken: Korrelation, keine Kausalität
- insufficient_history / partial_data explizit in auditNotes
- criticalComplianceFlags bei fehlenden Dokumenten oder Health-Warnings

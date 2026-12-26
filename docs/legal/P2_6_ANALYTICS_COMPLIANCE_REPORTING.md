# P2.6 – Effectiveness Analytics, Tenant Health Trends & Compliance Reporting

**Spec:** p2_6_effectiveness_analytics_tenant_health_trends_compliance_reporting

## Übersicht

Wirkungsanalysen, tenant-bezogene Health-Trends und Compliance-Reports erweitern die operative Beobachtbarkeit um Effektivität und Compliance-Lage.

## Effectiveness Analytics

| Metrik | Bedeutung | Hinweis |
|--------|-----------|---------|
| remindersSent | Anzahl gesendeter Reminder im Zeitfenster | Aus legal_runtime_reminder_sent |
| remindersFollowedByAcceptance | Nutzer mit Reminder, die später akzeptiert haben | Beobachtung, keine Kausalität |
| acceptanceAfterReminderRate | Anteil remindersFollowedByAcceptance / remindersSent | Korrelation |
| pendingUsers | Aktuelle ausstehende Nutzer (Stichtag) | |
| activeRuntimeDocuments | Anzahl aktiver Runtime-Dokumente | 0, 1 oder 2 (Terms+Privacy) |
| hasInsufficientHistory | Hinweis bei unzureichender Historie | z.B. < 2 Runs und < 3 Reminder bei 7-Tage-Fenster |

**Zeitfenster:** 7, 30 oder 90 Tage (Standard: 90).

## Tenant Health Trends

| Metrik | Bedeutung |
|--------|-----------|
| acceptancesInWindow | Akzeptanzen im Zeitfenster |
| remindersSentInWindow | Reminder im Zeitfenster |
| runsInWindow | Reminder-Runs im Zeitfenster |
| currentAdoptionRate | Aktuelle Adoption (Stichtag) |
| currentPending | Aktuelle Pending-Zahl (Stichtag) |
| hasInsufficientHistory | Hinweis bei unzureichender Historie |

**Zeitfenster:** 7, 30 oder 90 Tage (Standard: 30).

## Compliance Reporting

| Metrik | Bedeutung |
|--------|-----------|
| eligibleUsers | Berechtigte Nutzer (Tenant) |
| acceptedUsers | Nutzer mit vollständiger Akzeptanz (konservativ) |
| pendingUsers | Ausstehende Akzeptanzen |
| blockedUsers | Blockierte Nutzer |
| activeRuntimeDocuments | Aktive Runtime-Dokumente |
| acceptanceCoverage | Anteil acceptedUsers / eligibleUsers (0–1) |
| criticalComplianceFlags | Kritische Hinweise (z.B. no_active_runtime_documents, active_privacy_present) |

## Reporting-Semantik

- **Korrelation vs. Kausalität:** acceptanceAfterReminderRate ist eine Folgebeobachtung; es wird keine harte Kausalität behauptet.
- **Insufficient History:** Bei kleinen Zeitfenstern oder wenig Daten wird hasInsufficientHistory gesetzt; die UI zeigt einen Hinweis.
- **Datenquellen:** Alle Metriken stammen aus vorhandenen Tabellen (legal_acceptance_events, legal_runtime_reminder_sent, legal_runtime_reminder_runs, tenant_legal_runtime_assignments, etc.).

## Implementierung

- `src/lib/legal/effectiveness-analytics.ts` – getEffectivenessMetrics
- `src/lib/legal/tenant-health-trends.ts` – getTenantHealthTrends
- `src/lib/legal/compliance-reporting.ts` – getComplianceReport
- `src/components/legal/LegalAnalyticsComplianceCard.tsx` – Admin-UI

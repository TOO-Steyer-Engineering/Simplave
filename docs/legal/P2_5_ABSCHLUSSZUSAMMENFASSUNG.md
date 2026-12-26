# P2.5 – Scheduled Execution, Delivery Channels & Operational Reporting

**Abschlusszusammenfassung** | Spec: `p2_5_scheduled_execution_delivery_channels_operational_reporting.json`

---

## Umgesetzte Arbeitspakete

| ID | Titel | Status |
|----|-------|--------|
| P2.5-01 | Scheduled Run Execution Layer | ✅ |
| P2.5-02 | Run Orchestration, Idempotency & Failure Handling | ✅ |
| P2.5-03 | Delivery Channel Model | ✅ |
| P2.5-04 | Operational Reporting Foundations | ✅ |
| P2.5-05 | Run Observability & Admin UI | ✅ |
| P2.5-06 | Operational Alerts & Error Visibility | ✅ |
| P2.5-07 | Scheduled Execution Documentation & Operations Guide | ✅ |
| P2.5-08 | i18n, Tests, Build & Abschluss | ✅ |

---

## Dateiliste

### Neu
- `supabase/migrations/20260319170005_legal_runtime_reminder_runs_p25_scheduled.sql`
- `src/lib/legal/scheduled-run-execution.ts`
- `src/lib/legal/delivery-channels.ts`
- `src/app/api/legal/reminders/trigger/route.ts`
- `src/components/legal/LegalRunObservabilityCard.tsx`
- `src/lib/legal/__tests__/legal-p25-scheduled-delivery-reporting.test.ts`
- `docs/legal/P2_5_SCHEDULED_EXECUTION.md`
- `docs/legal/P2_5_DELIVERY_CHANNELS.md`
- `docs/legal/P2_5_ABSCHLUSSZUSAMMENFASSUNG.md`

### Geändert
- `src/lib/legal/resolvers.ts` – `getTenantLegalReminderRuns` (run_status, run_trigger, error_message), `getLegalRunReportingMetrics`
- `src/lib/legal/actions.ts` – `getLegalRunReportingMetricsAction`
- `src/lib/legal/reminder-engine.ts` – `logReminderRun` mit run_status, run_trigger, outcome_metadata
- `src/app/(main)/settings/tenant/legal-runtime/page.tsx` – `LegalRunObservabilityCard`, `getLegalRunReportingMetricsAction`
- `src/i18n/messages/*.ts` (8 Sprachen) – Run-Observability-Keys

---

## Migrationen

- `20260319170005_legal_runtime_reminder_runs_p25_scheduled.sql`: run_status, run_trigger, error_message, outcome_metadata

---

## Scheduled-Execution-Einstiegspunkte

- **POST /api/legal/reminders/trigger** – Cron-Endpoint (CRON_SECRET)

---

## Run-Orchestrierung, Idempotenz und Failure-Handling

- Doppelstart-Schutz: Kein Run in letzten 2 Minuten
- Cooldown pro Tenant
- run_status: started | completed | failed | skipped
- run_trigger: manual | scheduled
- Fehler werden in error_message gespeichert

---

## Delivery-Channel-Modell

- in_app_user, in_app_admin, runtime_center
- Mapping in `delivery-channels.ts`

---

## Operational Reporting und Observability

- `getLegalRunReportingMetrics`: totalRuns, successfulRuns, failedRuns, skippedRuns, lastSuccessfulRun, lastFailedRun, totalRemindersSent, consecutiveFailures
- `LegalRunObservabilityCard`: KPIs, Run-Historie mit Status, Operational Alerts

---

## i18n-Keys

- runObservability, operationalAlerts, alertConsecutiveFailures, alertAutomationPaused
- totalRuns, lastSuccessfulRun, lastFailedRun, totalRemindersSent
- runStatusCompleted/Failed/Skipped/Started, runTriggerManual/Scheduled

---

## Tests

- `legal-p25-scheduled-delivery-reporting.test.ts`

---

## Build-Status

✅ Build erfolgreich

---

## Offene Hinweise

1. **Externe Kanäle:** runtime_center und spätere E-Mail/SMS-Integration vorbereitet, nicht implementiert.
2. **Run-Granularität:** Pro Dokument-Kind kann ein Log-Eintrag entstehen; Metriken zählen Einträge.

# Finance Steering A12a — Jobs, Cron, Queue & Delivery Operations

**Ziel:** Produktionsbetrieb für A11a-Outbox und Digest-Versand mit klaren Cron-Einstiegen, Claiming, Retries und Ops-Sicht.

## 1. Migration

- `20260502100000_finance_steering_a12a_delivery_jobs.sql` — Outbox-Metadaten (`next_retry_at`, `processing_started_at`, `is_terminal_failure`), Digest-Claims, `finance_steering_external_digest_send_log`, Job-Heartbeat-Tabelle, SECURITY DEFINER-RPCs.

## 2. Job- und Queue-Modell

| Job | Auslöser | Batch | Idempotenz / Locking |
|-----|----------|-------|----------------------|
| **Outbox** | Cron `POST /api/finance/steering/external-delivery/outbox` | Standard `limit=50` (Query-Param 1–200) | `finance_steering_a12a_claim_outbox_batch` mit `FOR UPDATE SKIP LOCKED`; `idempotency_key` UNIQUE bleibt maßgeblich; Zeilen mit `channel = email` (Resend) bzw. `push` (A12c, s. `FINANCE_STEERING_A12C_CHANNELS.md`) |
| **Digest** | Cron `POST /api/finance/steering/external-delivery/digest` | Standard `limit=50` | Claim über `claim_expires_at` + finales `send_log` + DELETE Ledger-Zeile in einer Transaktion (`finalize`) |
| **Stuck recovery** | Am Anfang jedes Outbox-Laufs | — | `finance_steering_a12a_recover_outbox_processing` (Standard 15 Min) |
| **Digest-Claim-Timeout** | Am Anfang jedes Digest-Laufs | — | `finance_steering_a12a_recover_digest_claims` |

**Manuell / synchron:** Steering-Ops-Seite (`finance.manage`, Service Role erforderlich) — kleine Batches für Outbox (global) bzw. Digest (nur aktueller Tenant).

## 3. Authentifizierung Cron

Wie Legal-Reminders: Header `Authorization: Bearer <CRON_SECRET>`. Wenn `CRON_SECRET` in der Umgebung **nicht** gesetzt ist, akzeptiert die Route jeden Aufruf (lokale Simulation).

## 4. Env-Abhängigkeiten

- `CRON_SECRET` — Produktion empfohlen.
- `ERP_FINANCE_STEERING_MAIL_FROM`, Resend — wie A11a; fehlt → E-Mail-Outbox `stubbed`, Digest wird übersprungen (Claim wird freigegeben).
- `ERP_FINANCE_STEERING_PUSH_ENABLED=true` — Voraussetzung, damit Push-Zeilen nicht sofort mit `push_provider_not_configured` enden (A12c); produktiver Versand folgt Provider-Anbindung.
- Supabase **Service Role** in der App-Laufzeit — für Worker und Diagnostics.

## 5. Retry, Failure, Recovery

- **Terminal (kein Auto-Retry):** u. a. `missing_profile_email`, `invalid_email`, `422`, `domain_not_verified`, `forbidden`, `401`, `403`, `invalid_api_key`, ungültige Payload.
- **Retryable:** u. a. `rate_limit`, `server_error`, `send_failed`, `unknown_error` — mit exponentiell gestaffeltem `next_retry_at`, max. 8 Versuche (`attempt_count`), danach terminal.
- **Stubbed:** keine automatische Wiederholung; Ops können „Requeue stubbed“ nutzen, sobald Mail-Konfiguration steht.
- **Profil-E-Mail fehlt:** terminal `failed`.

## 6. Digest-Regeln

- Dedupe über `finance_steering_external_digest_send_log` (PK tenant, user, `period_key`).
- Nutzerpräferenz muss zur `period_key`-Form passen (`digest_daily` vs. `digest_weekly`).
- Tenant-Governance: `tenant_settings.finance_steering_external_email_allowed`.
- Inhalte: bestehendes Ledger, Cap 50 Einträge (A11a), kein zweiter In-App-Kanon.

## 7. Ops-UI

Pfad: `/dashboard/settings/finance/steering-ops` — Zähler, Stichproben, Heartbeats, manuelle Aktionen (Outbox, Digest für Tenant, Requeue).

## 8. Verweise

- Runbook-Ergänzung: `FINANCE_STEERING_A11C_OPS_RUNBOOK.md` Abschnitt Worker/Cron.
- A11a-Fachspezifikation: `FINANCE_STEERING_A11A_EXTERNAL_DELIVERY.md`.
- A12b (Zuweisung/Routing, getrennt vom Delivery-Stack): `FINANCE_STEERING_A12B_ASSIGNMENT_ROUTING.md`.

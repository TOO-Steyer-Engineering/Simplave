# Finance Steering A12c — Erweiterte Kanäle (Push) & Delivery

**Status:** Implementierungsreferenz  
**Bezug:** `finance_steering_a12c_push_additional_channels_delivery_expansion.json`, A10/A11a/A12a-Stack  
**Nicht-Ziele:** Keine zweite Notification-Wahrheit, keine Marketing-Broadcasts, keine neue Alert-Semantik.

## 1. Kanalmodell

| Kanal   | Inhalt                         | Kind-Deckel (Governance)                          | Frequenz                          |
|---------|--------------------------------|---------------------------------------------------|-----------------------------------|
| In-app  | A10 Payload + Trust-Zeile      | alle Kinds                                        | bei Zustellung                    |
| E-Mail  | Gleicher Text wie In-app       | info, reminder, escalation, action_required       | off / immediate / digest_*        |
| Push    | Gleicher Titel/Text wie In-app | **nur** `escalation`, `action_required`           | off / **immediate** (kein Digest) |

Digest bleibt ausschließlich E-Mail über `finance_steering_external_digest_ledger` (A12a).

## 2. Preferences & Tenant-Governance

- Nutzer: `finance_steering_external_delivery_preferences` — `push_enabled`, `push_frequency` ∈ {`off`,`immediate`}.
- Tenant Kill-Switch: `tenant_settings.finance_steering_external_push_allowed` (default true). Wenn false, keine Push-Outbox-Enqueue.
- E-Mail-Kill-Switch unverändert: `finance_steering_external_email_allowed`.

## 3. Outbox & Worker (A12a erweitert)

- `finance_steering_external_delivery_outbox.channel` ∈ {`email`,`push`}.
- Status inkl. `skipped` (für zukünftige explizite Überspringe; aktuell primär Diagnostik/Schema).
- Idempotenz: getrennte Schlüssel pro Kanal, z. B. `…:email:immediate:…` bzw. `…:push:immediate:…`.
- Push-Worker:
  - Ohne `ERP_FINANCE_STEERING_PUSH_ENABLED=true` → `stubbed`, `last_error = push_provider_not_configured`.
  - Mit Flag, bis Provider angebunden → `stubbed`, `last_error = push_delivery_stub_a12c` (sichtbarer Platzhalter).

## 4. Kanalübergreifende Logik (Suppression / Dedupe)

- In-App-Guards (Dismiss, Cooldown, Workflow dismissed) entscheiden **vor** externer Spiegelung; es gibt keine parallele „zweite Wahrheit“.
- **Immediate extern:** Pro erfolgreicher In-App-Zustellung wird höchstens **ein** immediater externer Kanal gewählt: wenn Push regelkonform und erlaubt ist, **Push vor E-Mail**, sonst E-Mail immediate (falls erlaubt). So werden doppelte Dringlichkeitssignale über Kanäle vermieden.
- Digest-E-Mails sind unabhängig und nur über den E-Mail-Digest-Pfad.

## 5. Regional / Currency

Unverändert zum Finance-Steering-Vertrag: Anzeige- und Dokumentwährung über bestehende Regional-Formatter und Tenant-Defaults; kein stilles FX in Notification-Inhalten.

## 6. Ops & Diagnostik

- `/dashboard/settings/finance/steering-ops`: Zähler gesamt und **pro Kanal** (pending, processing, sent, stubbed, failed, skipped), Stichproben inkl. `channel`, Hinweise zu Tenant-Push und `ERP_FINANCE_STEERING_PUSH_ENABLED`; **A12d** ergänzt Release-Readiness für den E-Mail-Stack (`finance.steeringA12d.ops.*`).
- Runbook: `FINANCE_STEERING_A11C_OPS_RUNBOOK.md` (Abschnitte A12c/A12d).

## 7. Migration

- `20260503100000_finance_steering_a12c_channels.sql` — Push-Spalten, Outbox-`channel`/`status`, Tenant-Flag.

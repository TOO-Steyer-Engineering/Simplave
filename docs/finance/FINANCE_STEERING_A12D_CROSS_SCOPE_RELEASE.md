# Finance Steering A12d — Finale Cross-Scope-Integrität & Release-Einordnung

**Status:** Abschlussprüfung A9–A12c (keine neue Fachsemantik)  
**Bezug:** `finance_steering_a12d_final_hardening_go_live_readiness_production_closure.json`

## 1. Kette Alert → Notification → External → Workflow → Assignment → Diagnostics

| Schritt | Artefakt | Konsistenz / Schlüssel |
|---------|----------|-------------------------|
| A9 | Signale, Regeln, Watchlists | `rule_id`, Kontext aus Single-View/Overview |
| A10 | `hr_core_notifications`, Suppression | `ruleId`, `contextKey`, `context`, `kind`, Payload v1 |
| A11a | Preferences, Outbox, Digest-Ledger | Gleiche Schlüssel; E-Mail/Push nur nach In-App-Zustellung |
| A11b | Workflow-Items, Audit | `(rule_id, context_key)`, Statusmaschine |
| A12b | Reassign, Routing-Hinweise | Audit-Typ `reassign`, erweiterte Assignee-Regeln |
| A12a | Claim, Retry, Heartbeat, Cron-Routen | Outbox/Digest ohne zweite Wahrheit |
| A12c | `channel` email/push, Dedupe immediate | Push nur escalation/action_required; Stub sichtbar |
| A11c/A12d | Guards, Ops-Diagnostics | Service Role, dismissed-Workflow-Guard |

**Währung / Regional:** Anzeige und Texte nutzen unverändert `RegionalFormattersProvider` / Tenant-Default; keine neue FX-Semantik in diesem Block.

## 2. Restpunktklassifikation

### 2.1 Produktiv ausreichend geschlossen (Kern)

- In-App-Benachrichtigungen inkl. Eskalation an `finance.manage` mit Service Role.
- Workflow im Attention Strip (Acknowledge, Assign, Complete, Dismiss) mit Audit.
- Externe E-Mail/Push-Outbox mit Idempotenz, Retry, Stub/Fehler sichtbar in Diagnostics.
- Digest-Pfad mit Ledger und Send-Log (A12a).
- Ops-Seite `/dashboard/settings/finance/steering-ops` inkl. Kanalzählern und Release-Status (A12d).

### 2.2 Zwingend vor Go-Live mit vollem E-Mail-Außenkanal

- Remote-DB: alle Steering-Migrationen aus dem Runbook angewendet (`supabase db push`).
- `ERP_FINANCE_STEERING_MAIL_FROM` + gültige Resend-Konfiguration.
- Supabase **Service Role** in der App-Laufzeit (A10 an andere Nutzer, Enqueue, Diagnostics).
- Optional empfohlen Produktion: `CRON_SECRET` gesetzt und Cron für Outbox/Digest eingerichtet (`FINANCE_STEERING_A12A_OPERATIONS.md`).

### 2.3 Bewusst später / optional

- Produktiver **Push-Versand** (FCM/Web Push): derzeit Stub `push_delivery_stub_a12c` bzw. `push_provider_not_configured` — siehe `FINANCE_STEERING_A12C_CHANNELS.md`.
- Erweiterte Team-/Vertretungs-Routing-Modelle über A12b hinaus (Basic Spec §23.5).

## 3. Release-Status (Einordnung)

| Status | Bedeutung |
|--------|-----------|
| **go_live_ready** (UI) | Service Role + Diagnostics geladen; Tenant erlaubt externe E-Mail; Mail-From + Resend gültig — für sofortigen E-Mail-Kanal go-live-tauglich. |
| **conditional_ready** | Kern läuft, aber E-Mail-Stack unvollständig oder Tenant hat externe E-Mail abgeschaltet — In-App/Workflow nutzbar, externe Spiegelung eingeschränkt/stubbed. |
| **blocked** | Keine Service Role oder Diagnostics nicht ladbar — betriebliche Transparenz und mehrere Ops-Pfade fehlen. |

Vollständige Checklisten: `FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`.  
Handover: `FINANCE_STEERING_A12D_HANDOVER.md`.

## 4. Kleinere Inkonsistenzen (geschlossen in A12d)

- Release-Status und Outbox-Fehlerkatalog sind in Code/Doku abgestimmt (`finance-steering-a12d-release-readiness.ts`, Tests).
- Runbook und Basic Spec verweisen auf A12d-Dokumente und Go-Live-Checkliste.

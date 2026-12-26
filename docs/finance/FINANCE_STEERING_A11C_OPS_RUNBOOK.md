# Finance Steering A11c — Ops, Runbook & Release-Readiness (A9–A11b)

**Ziel:** Betriebsklarheit für den gesamten Steering-Strang ohne neue Fachsemantik.

## 1. Migrationen (Reihenfolge beachten)

Steering-relevante SQL-Dateien unter `supabase/migrations/` (Auszug):

- `20260410140000_finance_steering_saved_views.sql`
- `20260412100000_finance_steering_org_presets.sql`
- `20260415130000_finance_steering_a8_usage_governance.sql`
- `20260420120000_finance_steering_a9_watchlists.sql`
- `20260421120000_finance_steering_a10_notifications.sql`
- `20260422120000_finance_steering_a11a_external_delivery.sql`
- `20260422130000_finance_steering_a11b_workflow.sql`
- `20260502100000_finance_steering_a12a_delivery_jobs.sql`
- `20260503100000_finance_steering_a12c_channels.sql` (Push-Kanal, `push_frequency`, Outbox `channel`/`skipped`, Tenant Push-Governance)
- `20260502120000_finance_steering_a12b_workflow_audit_reassign.sql` (A12b Workflow-Audit / Reassign)

Deploy: `supabase db push` bzw. CI-Pipeline; bei Nachziehen älterer Dateien ggf. `--include-all` (siehe Projekt-Historie).

## 2. Umgebungsvariablen & Provider

| Variable / Thema | Bedeutung |
|------------------|-----------|
| `ERP_FINANCE_STEERING_MAIL_FROM` | Verifizierte Absenderadresse für A11a-E-Mail; fehlt → Outbox `stubbed` mit `missing_ERP_FINANCE_STEERING_MAIL_FROM` |
| Resend (App-Config) | `ResendMailProvider.validateConfig()` ungültig → Outbox `stubbed` `mail_provider_not_configured` |
| Service Role (Supabase) | Erforderlich für A10-Insert bei fremden Empfängern, Suppression-Updates beim Dismiss, A11a-Enqueue, Diagnostics-Outbox/Ledger |
| `NEXT_PUBLIC_*` / Tenant-URL | Nur für Link-Auflösung in Mails relevant, wenn absolute URLs gebaut werden |
| `ERP_FINANCE_STEERING_PUSH_ENABLED` | Muss `true` sein, damit der Push-Pfad nicht sofort mit `push_provider_not_configured` stubbt (A12c); bis Provider-Anbindung ggf. weiter `push_delivery_stub_a12c` |
| `CRON_SECRET` | Produktion empfohlen für Outbox-/Digest-Routen; lokal optional leer (A12a) |

### 2.1 Betriebsmodi (Überblick A12d)

| Modus | Bedingung | Bewertung |
|-------|-----------|-----------|
| **E-Mail produktiv** | Service Role + Mail-From + gültiges Resend + Tenant erlaubt externe E-Mail + Cron/Jobs | Go-Live-fähig für A11a-Sofortmail/Digest-Pipeline |
| **E-Mail stubbed** | Resend/Mail-From fehlt | Outbox `stubbed` — Diagnostics; In-App bleibt |
| **Push stubbed** | Flag fehlt oder Provider nicht angebunden | `push_provider_not_configured` / `push_delivery_stub_a12c` |
| **Nur In-App** | Nutzer/Tenant ohne externe Kanäle | Kern A9–A11b nutzbar |

Details und Checklisten: `FINANCE_STEERING_A12D_CROSS_SCOPE_RELEASE.md`, `FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`.

## 3. Tenant- und Nutzer-Kill-Switches

- **`tenant_settings.finance_steering_external_email_allowed = false`:** keine E-Mail-Enqueue (A11a); In-App (A10) bleibt unberührt.
- **`tenant_settings.finance_steering_external_push_allowed = false`:** keine Push-Outbox-Enqueue (A12c); In-App unberührt.
- **Nutzer:** `finance_steering_external_delivery_preferences.email_frequency = off` bzw. `email_enabled = false` — kein externer E-Mail-Versand; Push über `push_enabled` / `push_frequency`.
- **Profil-E-Mail fehlt:** Outbox wird nach Verarbeitung `failed` mit `missing_profile_email` (sichtbar in Diagnostics).

## 4. Typische Fehlerbilder

| Symptom | Wahrscheinliche Ursache |
|---------|-------------------------|
| Keine Eskalations-Mail an Manager | Tenant-Mail aus, Nutzer-Frequenz `off`, oder `info`-Severity bei `immediate` (nicht erlaubt) |
| Outbox `stubbed` | Resend/`ERP_FINANCE_STEERING_MAIL_FROM` fehlt oder ungültig |
| Outbox `failed` / `missing_profile_email` | Profil ohne E-Mail |
| Gleiche Meldung erscheint nicht erneut | Cooldown (A10) oder `dismiss_until` aktiv |
| Nach „Ausblenden“ keine neue In-App-Meldung | Erwartet: 7-Tage-Suppression + Workflow `dismissed` (A11c blockt zusätzlich bei dismissed-Workflow) |
| Diagnostics leer / Fehler | Keine Service Role in der Laufzeitumgebung |

## 5. Worker / Cron

- **Outbox (A12a/A12c):** `POST /api/finance/steering/external-delivery/outbox` mit `Authorization: Bearer <CRON_SECRET>` (optional ohne Secret lokal). Ruft `processFinanceSteeringExternalDeliveryOutbox` auf — verarbeitet **E-Mail- und Push-Zeilen** in derselben Queue; Recovery hängender `processing`-Zeilen (~15 Min), Claim per `SKIP LOCKED`, Retries für nicht-terminale `failed` mit Backoff.
- **Digest (A12a):** `POST /api/finance/steering/external-delivery/digest` — gleiche Auth; kontrollierter Versand aus dem Ledger mit `send_log`-Dedupe. Details: `docs/finance/FINANCE_STEERING_A12A_OPERATIONS.md`.
- **Manuell:** `/dashboard/settings/finance/steering-ops` (`finance.manage`, Service Role) — kompakte Ops-Aktionen und Heartbeat-Anzeige.

## 6. Diagnostics-UI

- Pfad: **`/dashboard/settings/finance/steering-ops`**
- Berechtigung: **`finance.manage`**
- Zeigt u. a. Workflow-Zähler, Outbox-Stichproben (inkl. Kanal), **pro-Kanal-Metriken (A12c)**, Digest-Ledger-Umfang, aktive Suppressions mit zukünftigem `dismiss_until`, Mail- und Push-Voraussetzungen.

## 7. A12c — Push & Mehrkanal (Kurz)

- Kanalvertrag und Dedupe-Regeln: `docs/finance/FINANCE_STEERING_A12C_CHANNELS.md`.
- Stubbed-Push-Zeilen können über dieselbe Ops-Aktion „Requeue stubbed“ wie E-Mails zurück auf `pending` gesetzt werden.

## 8. A12d — Go-Live & Abschluss

- Integrität A9–A12c: `docs/finance/FINANCE_STEERING_A12D_CROSS_SCOPE_RELEASE.md`
- Go-Live-Checkliste: `docs/finance/FINANCE_STEERING_A12D_GO_LIVE_CHECKLIST.md`
- Handover: `docs/finance/FINANCE_STEERING_A12D_HANDOVER.md`
- Basic Spec: Abschnitt 24 in `FINANCE_STEERING_BASIC_SPEC.md`

## 9. Verweise

- Cross-Scope-Audit: `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md`
- Basic Spec Abschnitt 23–24: `docs/finance/FINANCE_STEERING_BASIC_SPEC.md`
- A12a Operations: `docs/finance/FINANCE_STEERING_A12A_OPERATIONS.md`
- A12c Channels: `docs/finance/FINANCE_STEERING_A12C_CHANNELS.md`

# Finance Steering A11a — External Channels, Digest & Delivery Expansion

**Status:** Erster kontrollierter Scope (E-Mail-Queue + Präferenzen + Digest-Ledger)  
**Code:** `src/lib/finance/finance-steering-a11a-*.ts`, Anbindung in `finance-steering-notification-delivery.ts`  
**UI:** `/settings/app/notifications` (Finance-Rolle)  
**Persistenz:** `finance_steering_external_delivery_preferences`, `finance_steering_external_delivery_outbox`, `finance_steering_external_digest_ledger`, `tenant_settings.finance_steering_external_email_allowed`

## 1. Kanal- und Delivery-Vertrag (A11a-01)

| Kanal      | Status v1 | Zulässige Notification-Arten (Ceiling) | Severity / Kind-Logik |
|------------|-----------|----------------------------------------|------------------------|
| **In-app** | produktiv (A10) | alle aus A9-Signalen abgeleiteten Kinds | unverändert A10 |
| **E-Mail** | opt-in + Queue/Stub | `info`, `reminder`, `escalation`, `action_required` | siehe Frequenzregeln unten |
| **Push**   | nicht implementiert | — | immer gesperrt im Modell |

**Governance:** Mandanten können externe Finance-Steering-E-Mails global abschalten (`tenant_settings.finance_steering_external_email_allowed = false`).

**Ausfall / Fallback:** Fehlendes `ERP_FINANCE_STEERING_MAIL_FROM`, nicht konfigurierter Resend-Key oder deaktivierte Tenant-Mail → Outbox-Status `stubbed` oder `failed` (kein stiller Versand).

## 2. Opt-in, Präferenzen und Frequenz (A11a-02)

- Nutzer mit Finance-Berechtigung können unter **Einstellungen → App → Mitteilungen** E-Mail aktivieren und eine Frequenz wählen: `off`, `immediate`, `digest_daily`, `digest_weekly`.
- **Push** bleibt `false` (Platzhalter).
- **Niemals sofort per E-Mail:** reine **info**-Kinds bei Frequenz `immediate` (nur Digest-Modi).
- Externe Zustellung setzt **dieselbe** In-App-Zustellung voraus (kein separater Trigger); Cooldown/Suppression aus A10 bleiben maßgeblich für das Ereignis.

## 3. Digest-Modell (A11a-03)

- Tages- und Wochen-Schlüssel (UTC): `financeSteeringDigestPeriodKeyDaily` / `Weekly`.
- Einträge im **Digest-Ledger** pro `(tenant, user, period_key)` mit Dedupe über `ruleId` + `contextKey`, Cap 50 Einträge.
- Digest-**Versand** (zusammengefasste E-Mail) ist in v1 nicht angebunden — Ledger ist queue-fähig und testbar; kein zweites Alert-Modell.

## 4. Erster externer Kanal: E-Mail (A11a-04)

- Nach erfolgreicher In-App-Delivery: bei `immediate` → Zeile in `finance_steering_external_delivery_outbox` (`pending`).
- Worker-Hook: `processFinanceSteeringExternalDeliveryOutbox` (Service Role) — Resend, Retry-Zähler, Status `sent` / `failed` / `stubbed`.
- **Umgebungsvariable:** `ERP_FINANCE_STEERING_MAIL_FROM` (verifizierte Absenderadresse).

## 5. Trust, Währung, i18n

- Texte nur aus bereits aufgelösten A9/A10-Strings; keine neuen KPI- oder FX-Berechnungen.
- Regionale Anzeige bleibt in der Anwendung; E-Mail spiegelt dieselben erklärenden Inhalte wider (kein stilles FX, keine falsche Einheitssumme).

## A11c — Ops und Diagnostics

- Runbook (Env, Service Role, typische Fehler): `docs/finance/FINANCE_STEERING_A11C_OPS_RUNBOOK.md`
- Cross-Scope-Konsistenz mit A10/A11b: `docs/finance/FINANCE_STEERING_A11C_CROSS_SCOPE.md`
- Kurzdiagnose für `finance.manage`: `/dashboard/settings/finance/steering-ops`

## Bewusst offen

- Geplanter Job/Cron für Outbox und Digest-Versand.
- Push-Kanal nach Opt-in-Vertrag.
- Tenant-UI für `finance_steering_external_email_allowed`.

# Document Mail Execution Rules (D35)

**Version:** 2026-03-08

## Boundary

| Layer | Zuständigkeit | Source of Truth |
|-------|---------------|-----------------|
| Delivery Context | Preparation, Validation | `document-delivery.ts` |
| Mail Handoff | Readiness, Payload-Building | `document-mail-handoff.ts` |
| Mail Execution | Queuing, Sending, Retries, Status | `mail-execution.ts` (D35) |

## State Machine

```
draft_ready → queued → sending → sent
                 ↓         ↓
              cancelled   failed → retryable → queued (retry)
                                 → permanent_failure
```

## Execution Status

| Status | Bedeutung | Terminal |
|--------|-----------|----------|
| `draft_ready` | Handoff bereit, nicht queued | Nein |
| `queued` | In Warteschlange | Nein |
| `sending` | Wird gerade versendet | Nein |
| `sent` | Erfolgreich zugestellt | Ja |
| `failed` | Fehlgeschlagen | Nein |
| `retryable` | Transient Fehler, Retry möglich | Nein |
| `cancelled` | Versand abgebrochen | Ja |
| `permanent_failure` | Permanenter Fehler | Ja |

## Retry-Regeln

- Max 3 Versuche
- Nur bei transient Fehlern (Netzwerk, Timeout, Rate Limit)
- Permanente Fehler (ungültige Adresse, Auth-Fehler) → kein Retry
- Resend nur aus `failed` oder `permanent_failure` durch berechtigte Aktion

## Provider-Adapter

Abstraktion über ein `MailProvider`-Interface. Aktuell nur konzeptionell vorbereitet:
- `mailto` (Client-Redirect, bestehender Flow)
- `smtp` (zukünftig: Nodemailer)
- `api` (zukünftig: Resend, SendGrid, etc.)

## BCC/Reply-To/Logging

- BCC: `mail_settings.logging_bcc` (primär), Fallback `tenant_settings.invoice_email_logging_bcc`
- Reply-To: `mail_identities.default_reply_to_address`
- Logging: Execution-Events in `finance_plus.outbound_messages`

## Integration mit bestehenden Modulen

- `finance_plus.outbound_messages`: Tracking-Tabelle für Execution-Status
- `finance_invoice_email_logs`: Legacy-Logging für mailto (bleibt bestehen)
- `mail_settings` / `mail_identities`: Konfigurationsquelle
- `finance_plus.email_templates`: E-Mail-Body/Subject-Templates (zukünftig renderbar)

## Nicht-Ziele D35

- Kein SMTP-Client oder Provider-SDK implementieren
- Kein Background-Worker/Queue implementieren
- Kein OAuth-Flow für Provider
- Nur Execution-Modell und Status-Tracking, kein tatsächlicher Versand

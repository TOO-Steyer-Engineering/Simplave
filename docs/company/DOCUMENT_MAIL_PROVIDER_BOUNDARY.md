# Document Mail Provider Boundary (D49)

**Version:** 2026-03-09

## Architektur

```
DocumentMailHandoff (D28) → MailExecution Decision (D35) → Provider Adapter (D49) → MailExecutionOutcome
```

## Provider-Adapter-Interface

Jeder Provider implementiert `MailProviderAdapter`:
- `send(request)`: Provider-spezifischer Versand
- `validateConfig()`: Config-Validierung

## Provider-Neutrale Felder (kanonisch)

| Feld | Source |
|------|--------|
| recipientEmail | MailExecutionRecord |
| senderName | MailExecutionRecord |
| replyTo | MailExecutionRecord |
| bcc | MailExecutionRecord |
| subject | MailExecutionRecord |
| status | MailExecutionStatus (kanonisch) |
| attemptCount | MailExecutionRecord |
| lastErrorCode | Kanonischer Fehlercode |

## Provider-Interne Felder (adapter-intern)

| Feld | Beschreibung |
|------|-------------|
| providerMessageId | Provider-spezifische Message-ID |
| rawResponse | Rohe Provider-Antwort (nur für Debug/Logging) |
| providerErrorCode | Original-Fehlercode vom Provider |

## Fehlerklassifikation

### Transient (Retry möglich)

| Provider-Code | Kanonisch | Aktion |
|--------------|-----------|--------|
| rate_limit / 429 | RATE_LIMITED | Auto-Retry |
| timeout / 504 | TIMEOUT | Auto-Retry |
| connection_error | NETWORK_ERROR | Auto-Retry |
| 502 / 503 | TEMPORARY_UNAVAILABLE | Auto-Retry |

### Permanent (kein Auto-Retry)

| Provider-Code | Kanonisch | Aktion |
|--------------|-----------|--------|
| invalid_email / bounce | INVALID_RECIPIENT | Empfänger korrigieren |
| authentication_error / 401 / 403 | AUTH_ERROR | Config prüfen |
| domain_not_verified | CONFIG_ERROR | Domain verifizieren |
| spam_complaint / unsubscribed | RECIPIENT_REJECTED | Manuell prüfen |

## Verfügbare Provider

| Provider | Status | Datei |
|----------|--------|-------|
| `mock` | ✅ Implementiert | `mail-provider-adapter.ts` |
| `smtp` | Vorbereitet (Interface) | Zukünftig |
| `resend` | Vorbereitet (Interface) | Zukünftig |
| `sendgrid` | Vorbereitet (Interface) | Zukünftig |
| `ses` | Vorbereitet (Interface) | Zukünftig |

## Mail-Settings-Respektierung

- `mail_settings.mode`: Wenn "disabled" → kein Versand
- `mail_identities.is_default`: Aktive Identity für From-Adresse
- Bestehende BCC/Reply-To-Regeln aus `mail_settings` werden übernommen

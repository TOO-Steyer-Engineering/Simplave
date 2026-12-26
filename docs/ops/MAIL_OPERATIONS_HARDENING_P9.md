# Mail Operations Hardening (P9)

**Version:** 2026-03-10

## Retry und Backoff

| Parameter | Wert |
|----------|------|
| Max Retry Attempts | 3 |
| Base Backoff | 5 Sekunden |
| Backoff-Formel | `5000 * 2^attemptCount` (exponentiell) |
| Max Backoff | 5 Minuten (300.000ms) |

### Backoff-Tabelle

| Attempt | Backoff |
|---------|---------|
| 0 | 5s |
| 1 | 10s |
| 2 | 20s |
| 3+ | Max erreicht (kein weiterer Retry) |

## Provider-spezifische Failure Modes (Resend)

### Rate Limiting

| Aspekt | Detail |
|--------|--------|
| Resend Free Tier | 100 E-Mails/Tag, 1 E-Mail/Sek |
| Resend Pro | 50.000 E-Mails/Monat |
| Erkennung | HTTP 429, canonical: RATE_LIMITED |
| Verhalten | Auto-Retry mit Backoff |
| Support-Aktion | Plan-Upgrade bei häufigem Auftreten |

### Quota-Überschreitung

| Symptom | Kanonisch | Aktion |
|---------|----------|--------|
| Tages-/Monatslimit erreicht | RATE_LIMITED persistierend | Warten oder Plan-Upgrade |
| Burst-Limit (1/Sek) | RATE_LIMITED transient | Backoff löst das automatisch |

### Domain-Probleme

| Symptom | Kanonisch | Aktion |
|---------|----------|--------|
| Domain nicht verifiziert | CONFIG_ERROR | Resend Dashboard → Domain verifizieren |
| SPF/DKIM fehlt | CONFIG_ERROR | DNS-Einträge korrigieren |
| Von-Adresse ungültig | CONFIG_ERROR | Mail-Settings → From-Adresse korrigieren |

### API-Key-Probleme

| Symptom | Kanonisch | Aktion |
|---------|----------|--------|
| Key fehlt | AUTH_ERROR | RESEND_API_KEY in .env setzen |
| Key ungültig | AUTH_ERROR | Neuen Key im Resend Dashboard generieren |
| Key eingeschränkt | AUTH_ERROR | Key-Permissions prüfen |

## Monitoring-Signale für Support

| Signal | Wo sichtbar | Bedeutung |
|--------|------------|-----------|
| `status: retryable` mit steigendem `attemptCount` | Mail Execution Summary | Transiente Fehler, Auto-Retry aktiv |
| `status: permanent_failure` | Mail Execution Summary | Dauerhafter Fehler, manuell prüfen |
| `errorCode: RATE_LIMITED` persistent | Timeline / Outbound | Quota-Problem |
| `errorCode: AUTH_ERROR` | Timeline / Outbound | Config-Problem, Engineering |
| `errorCode: CONFIG_ERROR` | Timeline / Outbound | Domain/From-Adresse-Problem |

## Fallback-Strategie

1. **Primär**: Resend (`MAIL_PROVIDER=resend`)
2. **Entwicklung**: Mock (`MAIL_PROVIDER=mock` oder nicht gesetzt)
3. **Zweiter Provider**: Interface bereit, kein zweiter Provider implementiert. Bei Bedarf neuen Adapter erstellen.

## Keine Migration erforderlich

P9 erweitert nur bestehende Libraries und Dokumentation.

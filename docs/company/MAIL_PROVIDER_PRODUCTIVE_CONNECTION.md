# Mail Provider Productive Connection (P1)

**Version:** 2026-03-10

## Gewählter Provider: Resend

Resend wurde als produktiver Referenz-Provider gewählt:
- TypeScript-native SDK (`resend` npm-Paket)
- Einfache API, passt ideal zu Next.js/Supabase-Stack
- HTTP-basiert, kein SMTP-Server erforderlich

## Architektur

```
MailExecution (D35) → MailProviderRegistry (P1) → ResendMailProvider (P1)
                                                    ↓
                                              Resend API (emails.send)
                                                    ↓
                                            MailProviderResponse
                                                    ↓
                                        providerResponseToOutcome (D49)
                                                    ↓
                                          MailExecutionOutcome (kanonisch)
```

## Konfiguration

### Environment-Variablen

| Variable | Beschreibung | Pflicht |
|----------|-------------|---------|
| `MAIL_PROVIDER` | Aktiver Provider: `resend`, `mock` | Optional (Default: `mock`) |
| `RESEND_API_KEY` | Resend API Key (`re_...`) | Pflicht wenn MAIL_PROVIDER=resend |

### Provider-Auswahl

| `MAIL_PROVIDER` | `NODE_ENV` | Ergebnis |
|-----------------|-----------|----------|
| `resend` | beliebig | Resend-Provider (RESEND_API_KEY erforderlich) |
| `mock` | beliebig | Mock-Provider (kein realer Versand) |
| nicht gesetzt | beliebig | Mock-Provider |
| unbekannt | production | Error |
| unbekannt | development | Fallback zu Mock |

## Fehlerklassifikation (Resend-spezifisch)

### Transient (Auto-Retry)

| Resend-Fehler | Kanonisch | HTTP-Code |
|--------------|-----------|-----------|
| rate_limit_exceeded | RATE_LIMITED | 429 |
| internal_server_error | TEMPORARY_UNAVAILABLE | 500 |
| timeout | TIMEOUT | 504 |

### Permanent (kein Auto-Retry)

| Resend-Fehler | Kanonisch | HTTP-Code |
|--------------|-----------|-----------|
| missing_api_key | AUTH_ERROR | 401 |
| invalid_api_key | AUTH_ERROR | 401 |
| restricted_api_key | AUTH_ERROR | 403 |
| invalid_from_address | CONFIG_ERROR | 422 |
| invalid_to_address | INVALID_RECIPIENT | 422 |
| validation_error | INVALID_REQUEST | 422 |

## Sicherheitsgrenzen

- API Key nur über Env-Var, nie in UI oder Actions hartcodiert
- Provider-spezifische `rawResponse` nur intern für Debug/Logging
- Custom Header `X-ERP-Document-Type`, `X-ERP-Document-ID`, `X-ERP-Execution-ID` für Tracing
- Kein Retry bei AUTH_ERROR oder CONFIG_ERROR

## Fallback-Strategie

1. `MAIL_PROVIDER` nicht gesetzt → Mock (sicher für Entwicklung)
2. `RESEND_API_KEY` fehlt bei Provider "resend" → `validateConfig()` schlägt fehl → Send wird blockiert
3. In Production: unbekannter Provider → Error (kein stiller Fallback)

## Dateien

| Datei | Beschreibung |
|-------|-------------|
| `src/lib/mail/resend-provider.ts` | Resend-Adapter mit Error-Mapping |
| `src/lib/mail/mail-provider-registry.ts` | Provider-Factory und Status |
| `src/lib/mail/mail-provider-adapter.ts` | Interface und kanonisches Error-Mapping (D49) |
| `src/lib/mail/resend-provider.test.ts` | Tests für Resend-Error-Mapping |

## Support-Erweiterung

### Neue Failure Modes für Support

| Failure | Diagnose | Aktion |
|---------|---------|--------|
| RESEND_API_KEY fehlt | `getProviderStatus().issues` | Env-Var setzen, Deployment neu starten |
| Domain nicht verifiziert | CONFIG_ERROR in Execution | Resend Dashboard → Domain verifizieren |
| Rate Limit | RATE_LIMITED, Auto-Retry | Warten, bei Persistenz Resend-Plan prüfen |
| Invalid From | CONFIG_ERROR | From-Adresse in Mail-Settings korrigieren |

## Keine Migration erforderlich

P1 erfordert keine Datenbankänderungen. Die bestehende Mail-Execution-Struktur deckt alle benötigten Felder ab.

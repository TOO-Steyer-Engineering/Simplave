# Document Communication Timeline Rules (D38)

**Version:** 2026-03-08

## Grundprinzip

Communication-Events werden in die bestehende `DocumentAuditTimeline` integriert – **keine separate Timeline**.

## Event-Quellen

| Event | Quelle | Auslöser |
|-------|--------|----------|
| `mail_prepared` | Handoff (D28) | `buildDocumentMailHandoff()` liefert `ready` |
| `mail_queued` | Execution (D35) | Status-Übergang `draft_ready → queued` |
| `mail_send_attempted` | Execution (D35) | Versand-Versuch |
| `mail_sent` | Execution (D35) | Erfolgreicher Versand |
| `mail_failed` | Execution (D35) | Versand fehlgeschlagen |
| `mail_retried` | Execution (D35) | Retry nach transientem Fehler |
| `mail_cancelled` | Execution (D35) | Manueller Abbruch |

## User-Facing Labels

Events werden mit verständlichen Labels angezeigt, nicht mit technischem Provider-Jargon.
Provider-Details (Message-IDs, Error-Codes) erscheinen als `detail`-String im Timeline-Event und sind sekundär sichtbar.

## Integration

- `buildTimelineEvents()` akzeptiert optional `communicationEvents: CommunicationEvent[]`
- Bestehende Aufrufe in Invoice- und Offer-Detail bleiben kompatibel (optionaler Parameter)
- Communication-Events werden chronologisch in die Timeline einsortiert

## Boundary

- Timeline zeigt Status-Events, keine Provider-Logs
- Vollständige Provider-Logs bleiben in `finance_plus.outbound_messages` / `email_delivery_events_plus`

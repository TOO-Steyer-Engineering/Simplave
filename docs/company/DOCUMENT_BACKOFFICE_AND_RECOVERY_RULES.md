# Document Backoffice and Recovery Rules (D40)

**Version:** 2026-03-08

## Unterstützte Batch-Operationen

| Operation | Scope | Berechtigung | Auditierbar |
|-----------|-------|-------------|-------------|
| Retry failed sends | Alle `failed`/`retryable` Mails | `finance.write` | Ja |
| Regenerate PDF previews | Dokumente mit aktiver Vorlage | `finance.write` | Ja |
| Backfill revision metadata | Legacy-Dokumente ohne Revision | `finance.manage` | Ja |
| Repair inconsistent statuses | Dokumente mit widersprüchlichem Status | `finance.manage` | Ja |
| Rebuild execution metadata | Outbound messages mit fehlenden Feldern | `finance.manage` | Ja |

## Sicherheitsregeln

1. **Keine stummen Änderungen:** Jede Batch-Operation muss Scope, betroffene Dokumente und Ergebnis dokumentieren
2. **Snapshot-Integrität:** Recovery darf keine historischen Snapshots mutieren
3. **Versioning-Integrität:** Revisions-Nummern werden nicht rückwirkend geändert, nur fehlende aufgefüllt
4. **Permission-Pflicht:** Destructive Operationen erfordern `finance.manage`
5. **Bestätigungspflicht:** Batch-Operationen mit Status-Änderung erfordern explizite Bestätigung
6. **Eligibility-Check:** Vor Ausführung wird geprüft, welche Dokumente betroffen sind

## Operator-Sichtbarkeit

Jede Batch-Operation liefert:
- `totalEligible`: Anzahl betroffener Dokumente
- `totalProcessed`: Anzahl erfolgreich verarbeiteter
- `totalSkipped`: Anzahl übersprungener (z.B. bereits aktuell)
- `totalFailed`: Anzahl fehlgeschlagener
- `errors`: Liste von Fehlern mit Dokument-Referenz

## Audit-Trail

Batch-Operationen, die kanonischen State ändern (Status, Revision, Execution), erzeugen Timeline-Events.
Read-only-Operationen (Diagnostics, Eligibility-Check) erzeugen keine Events.

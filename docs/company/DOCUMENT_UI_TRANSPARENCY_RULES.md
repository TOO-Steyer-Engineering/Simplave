# Document UI Transparency Rules (D19)

**Version:** 2026-03-08

## Sichtbare Informationen pro Dokumenttyp

| Feld | Quote | Invoice | Credit Note | Sichtbar für |
|------|-------|---------|-------------|-------------|
| Dokumenttyp | Ja | Ja | Ja | Alle |
| Status | Ja | Ja | Ja | Alle |
| Rechtsträger (Name) | Ja | Ja | Ja | Alle |
| Rechtsträger-Quelle | Ja | Ja | Ja | Alle |
| Template (Name) | Wenn vorhanden | Wenn vorhanden | Wenn vorhanden | Alle |
| Template-Quelle | Wenn vorhanden | Wenn vorhanden | Wenn vorhanden | Admin |
| Snapshot vorhanden | Ab sent | Ab sent | Ab sent | Alle |
| Snapshot aktiv | Ab sent | Ab sent | Ab sent | Admin |
| Provenance-Summary | Ja | Ja | Ja | Admin |
| Warnings | Ja | Ja | Ja | Alle |

## Edit-Sperren

| Status | In-Place Edit | Begründung |
|--------|---------------|------------|
| draft | Erlaubt | Entwurf, noch nicht verbindlich |
| sent | Gesperrt | Rechtsrelevant, Snapshot persistiert |
| finalized | Gesperrt | Verbindlich |
| paid | Gesperrt | Abgeschlossen |
| void | Gesperrt | Storniert |

## Statusfolgen-Hinweise

- Vor Versand: Hinweis, dass Snapshot geschrieben wird
- Nach finalem Status: Hinweis, dass Felder gesperrt sind
- Legacy ohne Snapshot: Warning-Badge

## Komponenten

### DocumentMetaSummary
- Zeigt: Typ, Status, Rechtsträger, Template, Snapshot, Warnings
- Props: `documentType`, `status`, `legalEntityName`, `legalEntitySource`, `templateName`, `templateSource`, `snapshotPresent`, `warnings`

### DocumentStatusConsequences
- Zeigt: Was bei Statuswechsel passiert (Snapshot, Edit-Lock)
- Props: `currentStatus`, `targetStatus`, `documentType`

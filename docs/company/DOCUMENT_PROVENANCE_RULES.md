# Document Provenance Rules (D17)

**Version:** 2026-03-08

## Pflichtfelder

| Feld | Beschreibung | Gespeichert vs. ableitbar |
|------|-------------|--------------------------|
| documentType | quote / invoice / credit_note | Ableitbar |
| documentId | UUID des Dokuments | Ableitbar |
| lifecycleStage | draft / sent / finalized / paid / ... | Ableitbar |
| resolvedLegalEntityId | Aufgelöste Legal Entity ID | Gespeichert (im Snapshot/Dokument) |
| legalEntitySource | explicit / project / primary / none | Ableitbar zur Laufzeit |
| resolvedTemplateId | Aufgelöstes Template | Ableitbar zur Laufzeit |
| templateSource | explicit / legal_entity_specific / tenant_default | Ableitbar |
| snapshotPresent | Ob ein Snapshot persistiert ist | Gespeichert |
| snapshotSource | persisted / live_fallback / legacy_live_fallback | Ableitbar |
| renderMode | snapshot / live | Ableitbar |
| overrideSummary | Welche Overrides aktiv sind | Ableitbar |
| warningSummary | Aktive Warnings | Ableitbar |

## Quellenarten

- **persisted**: Snapshot ist im Dokument gespeichert
- **live_fallback**: Kein Snapshot, aktueller Live-Kontext wird genutzt
- **legacy_live_fallback**: Altdokument ohne Snapshot, Legacy-Warning aktiv

## Anzeige

- Provenance ist primär intern/admin-orientiert.
- Keine Überfrachtung der Endnutzer-UI.
- Zusammenfassung statt Roh-JSON.

## Integration

- `buildDocumentProvenance` nutzt `getDocumentRenderContext` aus D16.
- Provenance wird nicht separat persistiert, sondern zur Laufzeit aufgebaut.
- Der persistierte `company_snapshot` enthält bereits die wichtigsten Daten.

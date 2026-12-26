# Document Delivery Boundary Rules (D25)

**Version:** 2026-03-08

## Trennung: Delivery Context vs. Delivery Execution

### Delivery Context (D21/D25 – heute implementiert)
- Modelliert, welches Artefakt zum Versand bereitsteht
- Validiert Vollständigkeit: Snapshot, Template, Legal Entity, Revision
- Erzeugt Warnings bei fehlenden Voraussetzungen
- Liefert Summary für UI-Anzeige
- Keine tatsächliche Versandaktion

### Delivery Execution (zukünftig – NICHT Teil von D25)
- Tatsächlicher E-Mail-Versand
- SMTP-Konfiguration
- Mail-Logging / Zustellnachweise
- Reply-To / CC-Regeln
- Anhang-Persistierung (Storage)

## Bereits vorbereitete Felder

| Feld | Status | Quelle |
|------|--------|--------|
| documentType | ✅ | document-delivery.ts |
| documentId | ✅ | document-delivery.ts |
| revisionNumber | ✅ | document-versioning.ts |
| snapshotPresent | ✅ | snapshot.ts |
| templateId / templateName | ✅ | resolve-template.ts |
| legalEntityId / legalEntityName | ✅ | legal-entity-assignment.ts |
| deliveryChannel | ✅ | document-delivery.ts |
| deliveredAt | ✅ | document-delivery.ts |
| warnings | ✅ | document-delivery.ts |

## Felder für spätere Mail-Integration

| Feld | Status | Lieferant |
|------|--------|-----------|
| recipientEmail | ❌ Noch nicht | Zukünftiges Mail-Modul |
| smtpConfig | ❌ Noch nicht | Tenant-Settings |
| mailTemplate | ❌ Noch nicht | Mail-Template-Engine |
| deliveryReceipt | ❌ Noch nicht | Mail-Provider |
| replyTo | ❌ Noch nicht | Tenant-Settings |

## Readiness-Prüfung (UI)

Ein Dokument ist **delivery-ready** wenn:
1. Status erlaubt Versand (draft/request → sent)
2. Positionen vorhanden
3. Rechtsträger zugeordnet (empfohlen, nicht zwingend)
4. Snapshot wird bei Versand erstellt

Fehlende Voraussetzungen werden als Warnings angezeigt, blockieren den Versand aber nicht.

## Andockpunkte für spätere Integration

- `DocumentDeliveryContext` enthält alle Basisdaten
- `deliveryChannel` kann um "email" erweitert werden
- `validateDocumentDeliveryContext` kann um Empfänger-Prüfung erweitert werden
- UI-Readiness-Komponente kann Mail-spezifische Felder hinzufügen

# Document Delivery Rules (D21)

**Version:** 2026-03-08

## Grundregel

Versand finaler Dokumente darf nicht lose von Snapshot-, Template-, Versions- und Rechtsträger-Logik entkoppelt sein. Für jedes versendete Dokument muss nachvollziehbar sein, welches konkrete Artefakt versendet wurde.

## Versandberechtigung

| Dokumenttyp | Versand erlaubt ab Status | Voraussetzungen |
|-------------|--------------------------|-----------------|
| Quote | draft (als sent markieren) | Positionen vorhanden |
| Invoice | draft (als sent markieren) | Positionen, Snapshot wird erstellt |
| Credit Note | draft (als sent markieren) | Positionen, Snapshot wird erstellt |

## Delivery-Kontext

Jeder Versandvorgang erzeugt einen `DocumentDeliveryContext` mit:

- `documentType` – Typ des Dokuments
- `documentId` – ID des versendeten Dokuments
- `revisionNumber` – Revisionsnummer zum Versandzeitpunkt
- `snapshotPresent` – ob Snapshot zum Versandzeitpunkt vorhanden war
- `templateId` – verwendetes Template
- `legalEntityId` – zugeordneter Rechtsträger
- `deliveryChannel` – Versandkanal (z.B. "manual_download", "email")
- `deliveredAt` – Zeitpunkt des Versands
- `warnings` – Warnungen zum Versandzeitpunkt

## Versandkanäle (aktuell)

- `manual_download` – Nutzer lädt PDF herunter
- `email` (zukünftig) – E-Mail-Versand

## Abgrenzung

Echtzeitige E-Mail-Integration, SMTP-Konfiguration und Mail-Logging sind NICHT Teil von D21. Diese Phase stellt sicher, dass der Delivery-Kontext dokumentlogisch korrekt und vollständig ist. Spätere Mail-Integrationen können darauf aufbauen.

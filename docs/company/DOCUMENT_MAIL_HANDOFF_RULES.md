# Document Mail Handoff Rules (D28)

**Version:** 2026-03-08

## Boundary-Trennung

| Zuständigkeit | System | Source of Truth |
|---------------|--------|-----------------|
| Delivery-Context, Validation, Summary | `src/lib/company/document-delivery.ts` | Document Strand (D21/D25) |
| Mail-Execution, Provider, SMTP, Retry | Bestehender Mail-Bereich (`mail_settings`, `email_*`) | Mail Strand |

## Handoff-Vertrag

`DocumentMailHandoffPayload` wird aus dem `DocumentDeliveryContext` abgeleitet und enthält die für den Mail-Bereich nötigen Felder:

- documentType, documentId, revisionNumber
- recipientEmail (aus Kundendaten)
- senderName, replyTo (aus `mail_settings` / `mail_identities`)
- subject (generiert aus Dokumenttyp + Nummer)
- snapshotPresent, templateId, legalEntityId
- attachmentReference (PDF-Export-URL)
- warnings

## Handoff-Status

| Status | Bedeutung |
|--------|-----------|
| `not_ready` | Voraussetzungen nicht erfüllt (z.B. kein Empfänger) |
| `ready` | Alle Voraussetzungen erfüllt |
| `handed_off` | An Mail-Bereich übergeben |
| `execution_pending` | Mail-Bereich verarbeitet |

## Blocker für Handoff-Readiness

- Kein Empfänger (Kunde hat keine E-Mail)
- Status erlaubt keinen Versand (draft)
- Kein Snapshot vorhanden (bei snapshot-pflichtigen Status)
- Mail-Modus ist `disabled` (in `mail_settings`)
- Keine aktive Mail-Identität

## Andockpunkt

Bestehende Tabelle `finance_invoice_email_logs` wird weiterhin für Invoice-Logging genutzt.
Bestehende `finance_plus.outbound_messages` kann für strukturierten Outbound erweitert werden.
Keine neue Mail-Tabelle oder Versandpipeline wird in D28 eingeführt.

## Core/Plus-Unterscheidung

- **Core:** `mailto:`-Redirect bleibt der primäre Versandweg. Handoff zeigt den Readiness-Status.
- **Plus:** Bei `finance_plus` + Provider-Konfiguration kann der Handoff an serverseitigen Versand übergeben werden (zukünftig).

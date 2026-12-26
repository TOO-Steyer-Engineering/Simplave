# Attachment and External Document Expansion (P38)

**Version:** 2026-03-10

## Zusammenfassung

Attachments und externe Dokumente sind über mehrere Module hinweg konsistent sichtbar und nutzbar gemacht.

## Implementierte Erweiterungen

| Baustein | Status | Datei/Ort |
|----------|--------|-----------|
| DocumentAttachmentList | ✅ (P24) | `DocumentAttachmentList.tsx` |
| Attachment-Modell | ✅ (P19) | `document-attachment.ts` |
| Project Upload-Route | ✅ (P35) | `[projectId]/docs/upload/route.ts` |
| **Attachment-Anzeige in Dunning Detail** | ✅ P38 | Detail-Seite |
| **Attachment-Anzeige in Delivery Note Detail** | ✅ P38 | Detail-Seite |
| **Attachment-Anzeige in Proforma Invoice Detail** | ✅ P38 | Detail-Seite |
| **i18n noAttachments (8 Sprachen)** | ✅ P38 | common.noAttachments |

## Attachment-Sichtbarkeit pro Modul

| Modul | Upload-Route | Attachment-Liste | Storage-Bucket |
|-------|:------------:|:----------------:|:----------:|
| Finance (Invoice, Offer) | Via Outbound | – | finance-documents |
| Finance (Dunning) | – | ✅ P38 | finance-documents |
| Finance (Delivery Note) | – | ✅ P38 | finance-documents |
| Finance (Proforma Invoice) | – | ✅ P38 | finance-documents |
| Projects | ✅ P35 | ✅ (Register) | project-documents |
| HR | ✅ (bestehend) | ✅ (Employee Detail) | employee-documents |

## Kontextregeln

| Kontext | Erlaubte Quellen |
|---------|-----------------|
| Finance-Dokument | system_generated, user_upload |
| Projekt-Dokument | user_upload, system_generated, external_reference |
| HR-Dokument | user_upload, external_reference |

## Keine Migration erforderlich

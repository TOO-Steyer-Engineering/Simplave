# File, Attachment and External Document Strategy (P19)

**Version:** 2026-03-10

## Inventurergebnis

| Bestandsbereich | Status |
|----------------|--------|
| `core.files` | ✅ Zentrales Dateimodell vorhanden |
| HR Employee Documents | ✅ Upload + `employee-documents` Bucket |
| HR Qualifications | ✅ Upload + `qualification-documents` Bucket |
| Finance Mail Attachments | ✅ `outbound_message_attachments` → `core.files` |
| Company Branding | ✅ Logo + Letterhead → `company_branding` Bucket |
| Project Documents | ✅ (P13) DB-Tabelle, kein Upload-Flow |

## Strategie

### Drei Dokumentquellen

| Quelle | Beschreibung | Beispiel |
|--------|-------------|---------|
| `system_generated` | Über Template-Pipeline generiert | Invoice PDF, Contract |
| `user_upload` | Manuell hochgeladen | Scan, externes Dokument |
| `external_reference` | Link zu externem Dokument | URL zu DMS |

### Kontextzuordnung

| Modul | Entity Type | Bucket |
|-------|------------|--------|
| Finance | invoice, offer, order, credit_note, dunning, delivery_note | finance-documents |
| HR | employee_document | employee-documents |
| HR | qualification | qualification-documents |
| Projects | project_document | project-documents |

### Validierung

| Regel | Wert |
|-------|------|
| Max. Dateigröße | 10 MB |
| Erlaubte MIME-Types | PDF, DOC, DOCX, JPEG, PNG, CSV, XLSX |

## Library

**Datei:** `src/lib/company/document-attachment.ts`

| Funktion | Beschreibung |
|---------|-------------|
| `isSystemGenerated` | Klassifikation |
| `isUserUpload` | Klassifikation |
| `isExternalReference` | Klassifikation |
| `getAttachmentStorageBucket` | Bucket-Auflösung nach Kontext |
| `validateAttachmentContext` | Kontextvalidierung |
| `validateUploadFile` | MIME-Type + Größe validieren |

## Beziehung zu core.files

```
DocumentAttachment
  └── fileId → core.files.id (für Uploads und Systemdokumente)
  └── externalUrl (für externe Referenzen)
```

Alle Uploads nutzen `core.files` als zentrale Referenz. External References haben kein `fileId`.

## Tests

- 10 Tests in `document-attachment.test.ts`
- Quellen-Klassifikation, Bucket-Auflösung, Kontext- und Upload-Validierung

## Keine Migration erforderlich

P19 nutzt bestehende Storage-Infrastruktur (`core.files`, Supabase Buckets).
